/**
 * CHAT ORDER LIFECYCLE NOTIFIER (SERVER-VERIFIED & IDEMPOTENT)
 * ------------------------------------------------------------
 * Chủ động bắn tin nhắn Bé Bot AI vào đúng cuộc hội thoại của khách ở 6 mốc quan trọng:
 *   1. PAID              — Đối soát thanh toán thành công (PayOS Webhook / Live API / Admin)
 *   2. EXPIRED_CANCELLED — Quá hạn 5 phút chưa thanh toán -> tự hủy & hoàn kho
 *   3. PREPARING         — Admin bắt đầu đóng gói (hoặc báo hàng Pre-Order đã về kho)
 *   4. TRACKING_ASSIGNED — Admin gắn mã vận đơn SPX Express (kèm link tra cứu + tiền COD)
 *   5. DELIVERED         — Giao hàng thành công (nhắc điểm thưởng / hạng VIP)
 *   6. ADMIN_CANCELLED   — Admin hủy đơn (gửi kèm lý do hủy + Zalo hỗ trợ hoàn tiền nếu đã thanh toán)
 *
 * Bảo mật & Toàn vẹn:
 * - Chỉ chạy phía Backend, đọc lại trạng thái thật từ PostgreSQL trước khi ghi tin.
 * - Dùng `pg_advisory_xact_lock` theo (orderCode, eventType, subKey) chống gửi trùng song song.
 * - Khách vãng lai chỉ khớp đúng phiên có `[PAYOS_CARD:ORDER_CODE|`; hội viên đã đăng nhập
 *   được phép rơi về phiên chat chính của chính `user_id` đó (nếu đã từng mở chat).
 */
const db = require('../config/db');

function formatVnd(n) {
  return `${Math.round(Number(n) || 0).toLocaleString('vi-VN')}đ`;
}

async function findChatConversationIdForOrder(q, orderCode, orderUserId = null) {
  const cleanCode = String(orderCode || '').trim().toUpperCase();
  if (!cleanCode) return null;
  try {
    // Ưu tiên 1: Khớp chính xác cuộc hội thoại có thẻ [PAYOS_CARD:CODE|...] (chính xác tuyệt đối cho cả vãng lai & hội viên)
    const byCard = await q(`
      SELECT conversation_id
      FROM chat_messages
      WHERE sender_type = 'bot'
        AND message LIKE @pat
      ORDER BY id DESC
      LIMIT 1
    `, { pat: `%[PAYOS_CARD:${cleanCode}|%` });
    const cardCid = Number(byCard.recordset?.[0]?.conversation_id || 0);
    if (Number.isInteger(cardCid) && cardCid > 0) return cardCid;

    // Ưu tiên 2: Nếu đơn thuộc tài khoản hội viên đã đăng nhập (userId > 0) và hội viên đó đã có phiên chat -> gửi vào phiên chat của chính họ
    const uid = Number(orderUserId || 0);
    if (Number.isInteger(uid) && uid > 0) {
      const byUser = await q(`
        SELECT id
        FROM chat_conversations
        WHERE user_id = @uid::int
        ORDER BY updated_at DESC, id DESC
        LIMIT 1
      `, { uid });
      const userCid = Number(byUser.recordset?.[0]?.id || 0);
      if (Number.isInteger(userCid) && userCid > 0) return userCid;
    }
    return null;
  } catch (_) {
    return null;
  }
}

const SUPPORTED_EVENTS = new Set([
  'PAID',
  'EXPIRED_CANCELLED',
  'PREPARING',
  'TRACKING_ASSIGNED',
  'DELIVERED',
  'ADMIN_CANCELLED'
]);

async function notifyOrderPaymentEvent(order, {
  eventType = 'PAID',
  paidAmount = null,
  isAutoPayos = true,
  trackingCode = null,
  trackingCarrier = 'SPX Express',
  cancelReason = null,
  isPreOrderArrived = false
} = {}) {
  if (!order) return { posted: false, reason: 'missing_order' };
  const code = String(order.orderCode || order.code || order.OrderCode || '').trim().toUpperCase();
  if (!code || !/^MGT-[A-Z0-9\-]{4,}$/i.test(code)) {
    return { posted: false, reason: 'invalid_order_code' };
  }
  const type = String(eventType || '').toUpperCase();
  if (!SUPPORTED_EVENTS.has(type)) {
    return { posted: false, reason: 'unsupported_event' };
  }

  const cleanTracking = String(trackingCode || order.trackingCode || '').trim().toUpperCase();
  if (type === 'TRACKING_ASSIGNED' && cleanTracking.length < 4) {
    return { posted: false, reason: 'invalid_tracking_code' };
  }

  try {
    return await db.withTransaction(async (q) => {
      const lockSuffix = type === 'TRACKING_ASSIGNED' ? `:${cleanTracking}` : '';
      await q(`SELECT pg_advisory_xact_lock(hashtext(@lockKey))`, {
        lockKey: `chat_order_evt:${code}:${type}${lockSuffix}`
      });

      // Đọc lại trạng thái THẬT mới nhất từ PostgreSQL trước khi phát tin
      const liveOrdRes = await q(`
        SELECT OrderId, UserId, Status, PaymentStatus, PaymentMethod, ShippingMethod,
               TrackingCode, TrackingCarrier, CancelReason, Total, Subtotal, ShippingFee, DepositAmount
        FROM Orders
        WHERE UPPER(OrderCode) = @code
        LIMIT 1
      `, { code });
      const liveOrd = liveOrdRes.recordset?.[0];
      if (!liveOrd) return { posted: false, reason: 'order_not_found' };

      const liveUid = Number(liveOrd.UserId ?? liveOrd.userid ?? order.userId ?? 0) || null;
      const convId = await findChatConversationIdForOrder(q, code, liveUid);
      if (!convId) {
        return { posted: false, reason: 'not_chat_order' };
      }

      const liveStatus = String(liveOrd.Status ?? liveOrd.status ?? '').toUpperCase();
      const livePayStatus = String(liveOrd.PaymentStatus ?? liveOrd.paymentstatus ?? '').toUpperCase();
      const liveTracking = String(liveOrd.TrackingCode ?? liveOrd.trackingcode ?? '').trim().toUpperCase();
      const shipMethod = String(order.shippingMethod || liveOrd.ShippingMethod || liveOrd.shippingmethod || 'SPX').toUpperCase();

      // Xác thực điều kiện trạng thái DB thật cho từng loại sự kiện
      if (type === 'PAID' && !['PAID', 'PARTIALLY_PAID'].includes(livePayStatus)) {
        return { posted: false, reason: 'not_paid_in_db' };
      }
      if (type === 'EXPIRED_CANCELLED' && (liveStatus !== 'CANCELLED' || ['PAID', 'PARTIALLY_PAID'].includes(livePayStatus))) {
        return { posted: false, reason: 'not_cancelled_unpaid_in_db' };
      }
      if (type === 'PREPARING' && liveStatus !== 'PREPARING') {
        return { posted: false, reason: 'not_preparing_in_db' };
      }
      if (type === 'TRACKING_ASSIGNED' && (!liveTracking || liveTracking !== cleanTracking)) {
        return { posted: false, reason: 'tracking_mismatch_in_db' };
      }
      if (type === 'DELIVERED' && !['DELIVERED', 'COMPLETED'].includes(liveStatus)) {
        return { posted: false, reason: 'not_delivered_in_db' };
      }
      if (type === 'ADMIN_CANCELLED' && liveStatus !== 'CANCELLED') {
        return { posted: false, reason: 'not_cancelled_in_db' };
      }

      // Kiểm tra idempotency trong chat_messages (chống gửi trùng lặp)
      const markerMap = {
        PAID: '%đối soát thành công%',
        EXPIRED_CANCELLED: '%quá hạn **5 phút**%',
        PREPARING: '%đang tiến hành đóng gói%',
        TRACKING_ASSIGNED: `%${cleanTracking}%`,
        DELIVERED: '%đã được giao thành công%',
        ADMIN_CANCELLED: '%đã được hủy%'
      };
      const existingRes = await q(`
        SELECT id
        FROM chat_messages
        WHERE conversation_id = @cid
          AND sender_type = 'bot'
          AND message LIKE @codePat
          AND message ILIKE @markerPat
        LIMIT 1
      `, {
        cid: convId,
        codePat: `%#${code}%`,
        markerPat: markerMap[type]
      });
      if (existingRes.recordset && existingRes.recordset.length > 0) {
        return { posted: false, reason: 'already_notified', conversationId: convId, messageId: existingRes.recordset[0].id };
      }

      const items = Array.isArray(order.items) ? order.items : [];
      const skuTags = items
        .map(it => String(it.sku || it.productSku || '').trim().toUpperCase())
        .filter(Boolean)
        .map(s => `[${s}]`);
      const skuLine = skuTags.length ? skuTags.join(', ') : 'mẫu xe đã chọn';
      const remainCod = Math.max(0, Math.round(Number(order.payableOnDelivery ?? 0)));

      let messageText = '';
      if (type === 'PAID') {
        const isPartial = livePayStatus === 'PARTIALLY_PAID';
        const verifiedPaid = Number(paidAmount) > 0
          ? Math.round(Number(paidAmount))
          : Math.round(Number(isPartial
              ? (order.depositAmount || liveOrd.DepositAmount || liveOrd.depositamount || 0)
              : (order.productPayable || order.paidToShopAmount || liveOrd.Subtotal || liveOrd.subtotal || 0)));
        const sourceLabel = isAutoPayos ? 'qua **PayOS VietQR**' : 'từ **Admin Showroom**';
        const payKindLabel = isPartial ? 'tiền cọc 30%' : 'thanh toán Full 100%';

        messageText = [
          `✅ Dạ em đã **đối soát thành công** ${payKindLabel} **${formatVnd(verifiedPaid)}** cho đơn **#${code}** ${sourceLabel} rồi ạ!`,
          `- **Trạng thái đơn:** Đã duyệt (**CONFIRMED**) & giữ hàng chắc chắn cho ${skuLine}.`,
          remainCod > 0
            ? `- **Còn lại khi nhận xe (${shipMethod === 'PICKUP' ? 'Showroom' : 'COD + Ship SPX'}):** **${formatVnd(remainCod)}**.`
            : `- **Thanh toán tiền hàng:** Đã hoàn tất 100%${shipMethod === 'PICKUP' ? ' (nhận tại Showroom 0đ ship)' : ''}.`,
          `📦 Em đã gửi thông báo cho **Admin Thịnh & Nam** tiến hành kiểm tra, đóng gói chống sốc 3 lớp${shipMethod === 'PICKUP' ? ' và chuẩn bị sẵn xe tại Showroom Biên Hòa' : ' và lên mã vận đơn **SPX Express**'} — có mã vận đơn là em nhắn báo ngay cho anh/chị nhé!`
        ].join('\n');
      } else if (type === 'EXPIRED_CANCELLED') {
        messageText = [
          `❌ Đơn hàng **#${code}** đã quá hạn **5 phút** chưa ghi nhận thanh toán nên hệ thống đã **tự động hủy & hoàn lại tồn kho** rồi ạ.`,
          `- Nếu anh/chị vừa chuyển khoản sát phút cuối hoặc cần hỗ trợ đối soát, vui lòng liên hệ Zalo **0981.903.400** kèm ảnh biên lai.`,
          `- Nếu vẫn muốn đặt ${skuLine}, anh/chị chỉ cần nhắn **"Đặt lại đơn #${code}"** hoặc tên xe để em lên đơn mới ngay nhé!`
        ].join('\n');
      } else if (type === 'PREPARING') {
        messageText = isPreOrderArrived
          ? [
              `🚢 Tin vui! Lô xe Pre-Order của đơn **#${code}** (${skuLine}) đã cập bến kho Biên Hòa và shop **đang tiến hành đóng gói** chống sốc 3 lớp cho anh/chị rồi ạ!`,
              `- Ngay khi bàn giao cho **${shipMethod === 'PICKUP' ? 'quầy Showroom Biên Hòa' : 'SPX Express'}**, em sẽ nhắn báo ngay nhé!`
            ].join('\n')
          : [
              `📦 Cập nhật đơn **#${code}**: Admin **đang tiến hành đóng gói** chống sốc 3 lớp cẩn thận cho ${skuLine} rồi ạ!`,
              shipMethod === 'PICKUP'
                ? `- Anh/chị có thể ghé **Showroom Biên Hòa (38/2 Võ Thị Sáu)** đúng lịch hẹn để nhận xe nhé!`
                : `- Ngay khi lên mã vận đơn **SPX Express**, em sẽ tự động gửi mã theo dõi vào đây cho anh/chị ạ!`
            ].join('\n');
      } else if (type === 'TRACKING_ASSIGNED') {
        const carrierName = String(trackingCarrier || liveOrd.TrackingCarrier || liveOrd.trackingcarrier || 'SPX Express').trim();
        const spxUrl = `https://spx.vn/detail/${encodeURIComponent(cleanTracking)}`;
        messageText = [
          `🚚 Tin vui! Đơn hàng **#${code}** (${skuLine}) đã có mã vận đơn **${carrierName}** rồi ạ:`,
          `- **Mã vận đơn:** \`${cleanTracking}\``,
          `- **Theo dõi hành trình:** [Tra cứu trực tiếp trên ${carrierName}](${spxUrl})`,
          remainCod > 0
            ? `- **Thanh toán khi nhận xe (COD + Ship):** **${formatVnd(remainCod)}** — anh/chị để ý điện thoại giúp em khi bưu tá gọi giao nhé!`
            : `- **Thanh toán:** Tiền hàng đã hoàn tất 100% — anh/chị chỉ cần để ý điện thoại nhận xe từ bưu tá nhé!`
        ].join('\n');
      } else if (type === 'DELIVERED') {
        messageText = [
          `🎉 Đơn hàng **#${code}** (${skuLine}) **đã được giao thành công** rồi ạ! Cảm ơn anh/chị đã tin tưởng ủng hộ **MINI GT STORE BIÊN HÒA** 🏎️`,
          liveUid
            ? `- Điểm thưởng tích lũy & doanh số nâng hạng **VIP** đã được cập nhật tự động vào tài khoản của anh/chị.`
            : `- Lần sau anh/chị nhớ đăng nhập tài khoản trước khi đặt để được tích điểm đổi quà & mở khóa ưu đãi **VIP** nhé!`,
          `- Nếu kiểm tra hộp/xe có bất kỳ vấn đề gì, cứ nhắn ngay tại đây hoặc Zalo **0981.903.400** để Admin hỗ trợ liền ạ!`
        ].join('\n');
      } else if (type === 'ADMIN_CANCELLED') {
        const reasonTxt = String(cancelReason || liveOrd.CancelReason || liveOrd.cancelreason || 'Theo yêu cầu / điều chỉnh vận hành').trim();
        const wasPaid = ['PAID', 'PARTIALLY_PAID', 'REFUND_PENDING'].includes(livePayStatus);
        messageText = [
          `⚠️ Thông báo: Đơn hàng **#${code}** (${skuLine}) **đã được hủy**.`,
          `- **Lý do:** ${reasonTxt}`,
          wasPaid
            ? `- Vì đơn đã có khoản thanh toán/đặt cọc trước đó, anh/chị vui lòng nhắn trực tiếp **Zalo Admin 0981.903.400** kèm mã đơn **#${code}** để được hỗ trợ hoàn tiền nhanh nhất nhé!`
            : `- Nếu anh/chị muốn chọn mẫu khác hoặc đặt lại đơn mới, cứ nhắn em hỗ trợ ngay ạ!`
        ].join('\n');
      }

      const insRes = await q(`
        INSERT INTO chat_messages (conversation_id, sender_type, sender_name, message, is_escalation)
        VALUES (@cid, 'bot', 'Bé Bot AI Săn Xe', @msg, FALSE)
        RETURNING id
      `, { cid: convId, msg: messageText });

      await q(`
        UPDATE chat_conversations
        SET updated_at = NOW(),
            unread_customer = COALESCE(unread_customer, 0) + 1
        WHERE id = @cid
      `, { cid: convId });

      return {
        posted: true,
        conversationId: convId,
        messageId: insRes.recordset?.[0]?.id || null
      };
    });
  } catch (err) {
    console.warn(`[CHAT ORDER NOTIFY ${type} ${code}]:`, err.message);
    return { posted: false, reason: 'error', error: err.message };
  }
}

module.exports = {
  notifyOrderPaymentEvent,
  findChatConversationIdForOrder
};
