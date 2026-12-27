/**
 * CHAT ORDER PAYMENT LIFECYCLE NOTIFIER (SERVER-VERIFIED & IDEMPOTENT)
 * --------------------------------------------------------------------
 * Chỉ chạy phía Backend sau khi thanh toán PayOS đã xác thực chữ ký/API thật
 * hoặc sau khi hệ thống tự động hủy đơn quá hạn 5 phút.
 * - Dùng PostgreSQL advisory lock (`pg_advisory_xact_lock`) chống gửi trùng tin
 *   khi Webhook PayOS & polling `/check-status/:code` kích hoạt đồng thời.
 * - Không cần migration DB mới: tự định vị đúng cuộc hội thoại chat chứa `[PAYOS_CARD:ORDER_CODE|...]`.
 */
const db = require('../config/db');

function formatVnd(n) {
  return `${Math.round(Number(n) || 0).toLocaleString('vi-VN')}đ`;
}

async function findChatConversationIdForOrder(q, orderCode) {
  const cleanCode = String(orderCode || '').trim().toUpperCase();
  if (!cleanCode) return null;
  try {
    const res = await q(`
      SELECT conversation_id
      FROM chat_messages
      WHERE sender_type = 'bot'
        AND message LIKE @pat
      ORDER BY id DESC
      LIMIT 1
    `, { pat: `%[PAYOS_CARD:${cleanCode}|%` });
    const cid = Number(res.recordset?.[0]?.conversation_id || 0);
    return Number.isInteger(cid) && cid > 0 ? cid : null;
  } catch (_) {
    return null;
  }
}

async function notifyOrderPaymentEvent(order, {
  eventType = 'PAID',
  paidAmount = null,
  isAutoPayos = true
} = {}) {
  if (!order) return { posted: false, reason: 'missing_order' };
  const code = String(order.orderCode || order.code || order.OrderCode || '').trim().toUpperCase();
  if (!code || !/^MGT-[A-Z0-9\-]{4,}$/i.test(code)) {
    return { posted: false, reason: 'invalid_order_code' };
  }
  const type = String(eventType || '').toUpperCase();
  if (!['PAID', 'EXPIRED_CANCELLED'].includes(type)) {
    return { posted: false, reason: 'unsupported_event' };
  }

  try {
    return await db.withTransaction(async (q) => {
      // Khóa giao dịch theo (orderCode, eventType) -> tuyệt đối không chèn trùng tin khi Webhook & check-status chạy song song
      await q(`SELECT pg_advisory_xact_lock(hashtext(@lockKey))`, {
        lockKey: `chat_order_evt:${code}:${type}`
      });

      const convId = await findChatConversationIdForOrder(q, code);
      if (!convId) {
        return { posted: false, reason: 'not_chat_order' };
      }

      // Kiểm tra trạng thái thật mới nhất trong DB để không bao giờ nhắn sai (VD báo hủy đơn đã thanh toán!)
      const liveOrdRes = await q(`
        SELECT OrderId, Status, PaymentStatus, PaymentMethod, ShippingMethod, Total, Subtotal, ShippingFee, DepositAmount
        FROM Orders
        WHERE UPPER(OrderCode) = @code
        LIMIT 1
      `, { code });
      const liveOrd = liveOrdRes.recordset?.[0];
      if (!liveOrd) return { posted: false, reason: 'order_not_found' };

      const liveStatus = String(liveOrd.Status ?? liveOrd.status ?? '').toUpperCase();
      const livePayStatus = String(liveOrd.PaymentStatus ?? liveOrd.paymentstatus ?? '').toUpperCase();

      if (type === 'PAID' && !['PAID', 'PARTIALLY_PAID'].includes(livePayStatus)) {
        return { posted: false, reason: 'not_paid_in_db' };
      }
      if (type === 'EXPIRED_CANCELLED' && (liveStatus !== 'CANCELLED' || ['PAID', 'PARTIALLY_PAID'].includes(livePayStatus))) {
        return { posted: false, reason: 'not_cancelled_unpaid_in_db' };
      }

      // Chốt idempotency trong chat_messages
      const markerPattern = type === 'PAID' ? '%đối soát thành công%' : '%quá hạn **5 phút**%';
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
        markerPat: markerPattern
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

      let messageText = '';
      if (type === 'PAID') {
        const isPartial = livePayStatus === 'PARTIALLY_PAID';
        const verifiedPaid = Number(paidAmount) > 0
          ? Math.round(Number(paidAmount))
          : Math.round(Number(isPartial
              ? (order.depositAmount || liveOrd.DepositAmount || liveOrd.depositamount || 0)
              : (order.productPayable || order.paidToShopAmount || liveOrd.Subtotal || liveOrd.subtotal || 0)));
        const remainCod = Math.max(0, Math.round(Number(order.payableOnDelivery ?? 0)));
        const shipMethod = String(order.shippingMethod || liveOrd.ShippingMethod || liveOrd.shippingmethod || 'SPX').toUpperCase();
        const sourceLabel = isAutoPayos ? 'qua **PayOS VietQR**' : 'từ **Admin Showroom**';
        const payKindLabel = isPartial ? 'tiền cọc 30%' : 'thanh toán Full 100%';

        messageText = [
          `✅ Dạ em đã **đối soát thành công** ${payKindLabel} **${formatVnd(verifiedPaid)}** cho đơn **#${code}** ${sourceLabel} rồi ạ!`,
          `- **Trạng thái đơn:** Đã duyệt (**CONFIRMED**) & giữ hàng chắc chắn cho ${skuLine}.`,
          remainCod > 0
            ? `- **Còn lại khi nhận xe (${shipMethod === 'PICKUP' ? 'Showroom' : 'COD + Ship SPX'}):** **${formatVnd(remainCod)}**.`
            : `- **Thanh toán tiền hàng:** Đã hoàn tất 100%${shipMethod === 'PICKUP' ? ' (nhận tại Showroom 0đ ship)' : ''}.`,
          `📦 Em đã gửi thông báo cho **Admin Thịnh & Nam** tiến hành kiểm tra, đóng gói chống sốc 3 lớp${shipMethod === 'PICKUP' ? ' và chuẩn bị sẵn xe tại Showroom Biên Hòa' : ' và lên mã vận đơn **SPX Express**'} cho anh/chị nhé!`
        ].join('\n');
      } else {
        messageText = [
          `❌ Đơn hàng **#${code}** đã quá hạn **5 phút** chưa ghi nhận thanh toán nên hệ thống đã **tự động hủy & hoàn lại tồn kho** rồi ạ.`,
          `- Nếu anh/chị vừa chuyển khoản sát phút cuối hoặc cần hỗ trợ đối soát, vui lòng liên hệ Zalo **0981.903.400** kèm ảnh biên lai.`,
          `- Nếu vẫn muốn đặt ${skuLine}, anh/chị chỉ cần nhắn **"Đặt lại đơn #${code}"** hoặc tên xe để em lên đơn mới ngay nhé!`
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
