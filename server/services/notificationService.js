/**
 * NOTIFICATION SERVICE — ĐỒNG BỘ THÔNG BÁO ĐA THIẾT BỊ (KHÁCH HÀNG & ADMIN)
 * - Lazy Idempotent Schema Init (tương thích Local Node + Vercel Serverless)
 * - Lưu trữ tập trung trên PostgreSQL bảng `notifications`
 */
const db = require('../config/db');

let notificationSchemaPromise = null;

async function ensureNotificationSchema() {
  if (!db.shouldRunRuntimeDdl()) return;
  if (!notificationSchemaPromise) {
    notificationSchemaPromise = (async () => {
      try {
        await db.query(`
          CREATE TABLE IF NOT EXISTS notifications (
            id SERIAL PRIMARY KEY,
            audience VARCHAR(20) NOT NULL DEFAULT 'customer',
            user_id INTEGER NULL,
            order_id INTEGER NULL,
            order_code VARCHAR(50) NULL,
            event_type VARCHAR(50) NOT NULL,
            title VARCHAR(255) NOT NULL,
            message TEXT NOT NULL,
            title_en VARCHAR(255) NULL,
            message_en TEXT NULL,
            metadata JSONB NULL DEFAULT '{}'::jsonb,
            is_read BOOLEAN NOT NULL DEFAULT FALSE,
            read_at TIMESTAMP NULL,
            created_at TIMESTAMP NOT NULL DEFAULT NOW()
          )
        `);
        await db.query(`
          CREATE INDEX IF NOT EXISTS idx_notif_customer_unread
            ON notifications (audience, user_id, is_read, created_at DESC)
        `);
        await db.query(`
          CREATE INDEX IF NOT EXISTS idx_notif_admin_feed
            ON notifications (audience, is_read, created_at DESC)
        `);
        await db.query(`
          CREATE INDEX IF NOT EXISTS idx_notif_order_id
            ON notifications (order_id)
        `);
      } catch (err) {
        notificationSchemaPromise = null;
        throw err;
      }
    })();
  }
  return notificationSchemaPromise;
}

function formatVND(amount) {
  return new Intl.NumberFormat('vi-VN').format(Math.round(Number(amount) || 0)) + 'đ';
}

function mapNotificationRow(r) {
  if (!r) return null;
  let meta = r.metadata;
  if (typeof meta === 'string') {
    try { meta = JSON.parse(meta); } catch (_) { meta = {}; }
  }
  if (!meta || typeof meta !== 'object') meta = {};

  return {
    id: Number(r.id),
    audience: r.audience || 'customer',
    userId: r.user_id != null ? Number(r.user_id) : null,
    orderId: r.order_id != null ? Number(r.order_id) : null,
    orderCode: r.order_code || null,
    eventType: r.event_type || 'STATUS_CHANGED',
    title: r.title || '',
    message: r.message || '',
    titleEn: r.title_en || r.title || '',
    messageEn: r.message_en || r.message || '',
    metadata: meta,
    isRead: Boolean(r.is_read),
    readAt: r.read_at || null,
    createdAt: r.created_at || null
  };
}

async function createNotification({
  audience = 'customer',
  userId = null,
  orderId = null,
  orderCode = null,
  eventType = 'STATUS_CHANGED',
  title = '',
  message = '',
  titleEn = null,
  messageEn = null,
  metadata = {}
} = {}, qFn = null) {
  await ensureNotificationSchema();
  const runQuery = typeof qFn === 'function' ? qFn : db.query;

  const cleanAudience = audience === 'admin' ? 'admin' : 'customer';
  const uid = cleanAudience === 'admin' ? null : (Number(userId) > 0 ? Number(userId) : null);
  if (cleanAudience === 'customer' && !uid) {
    return null;
  }

  const oid = Number(orderId) > 0 ? Number(orderId) : null;
  const code = orderCode ? String(orderCode).trim().toUpperCase().slice(0, 50) : null;
  const ev = String(eventType || 'STATUS_CHANGED').trim().toUpperCase().slice(0, 50);

  const metaObj = (metadata && typeof metadata === 'object') ? { ...metadata } : {};
  const subSig = String(metaObj.toStatus || metaObj.paymentStatus || metaObj.trackingCode || '').trim().toUpperCase();
  const dedupeKey = [cleanAudience, uid || 0, code || oid || '', ev, subSig].join(':');
  metaObj.dedupeKey = dedupeKey;

  if (oid || code) {
    if (ev === 'ORDER_ITEMS_UPDATED') {
      const existingUpdate = await runQuery(`
        SELECT *
        FROM notifications
        WHERE audience = @audience
          AND (${cleanAudience === 'customer' ? 'user_id = @uid' : 'user_id IS NULL'})
          AND is_read = FALSE
          AND event_type = 'ORDER_ITEMS_UPDATED'
          AND (
            (@oid::int IS NOT NULL AND order_id = @oid::int)
            OR (@code::text IS NOT NULL AND UPPER(order_code) = @code::text)
          )
        ORDER BY id DESC
        LIMIT 1
      `, { audience: cleanAudience, uid, oid, code });

      if (existingUpdate.recordset && existingUpdate.recordset.length > 0) {
        const existingId = Number(existingUpdate.recordset[0].id);
        const updRes = await runQuery(`
          UPDATE notifications
          SET title = @title,
              message = @message,
              title_en = @titleEn,
              message_en = @messageEn,
              metadata = CAST(@meta AS JSONB),
              created_at = NOW()
          WHERE id = @id
          RETURNING *
        `, {
          id: existingId,
          title: String(title || '').slice(0, 255),
          message: String(message || ''),
          titleEn: titleEn ? String(titleEn).slice(0, 255) : null,
          messageEn: messageEn ? String(messageEn) : null,
          meta: JSON.stringify(metaObj)
        });
        return updRes.recordset?.[0] ? mapNotificationRow(updRes.recordset[0]) : mapNotificationRow(existingUpdate.recordset[0]);
      }
    } else if (ev === 'CUSTOMER_TRANSFER_REPORTED') {
      const recentTransfer = await runQuery(`
        SELECT *
        FROM notifications
        WHERE audience = 'admin'
          AND is_read = FALSE
          AND event_type = 'CUSTOMER_TRANSFER_REPORTED'
          AND (
            (@oid::int IS NOT NULL AND order_id = @oid::int)
            OR (@code::text IS NOT NULL AND UPPER(order_code) = @code::text)
          )
          AND created_at >= NOW() - INTERVAL '120 seconds'
        ORDER BY id DESC
        LIMIT 1
      `, { oid, code });

      if (recentTransfer.recordset && recentTransfer.recordset.length > 0) {
        return mapNotificationRow(recentTransfer.recordset[0]);
      }
    } else {
      const alwaysOnce = ev === 'ORDER_CREATED' || ev === 'CUSTOMER_CANCELLED';
      const dupRes = await runQuery(`
        SELECT *
        FROM notifications
        WHERE audience = @audience
          AND (${cleanAudience === 'customer' ? 'user_id = @uid' : 'user_id IS NULL'})
          AND event_type = @ev
          AND (
            (@oid::int IS NOT NULL AND order_id = @oid::int)
            OR (@code::text IS NOT NULL AND UPPER(order_code) = @code::text)
          )
          AND COALESCE(metadata->>'dedupeKey', '') = @dedupeKey
          ${alwaysOnce ? '' : "AND created_at >= NOW() - INTERVAL '24 hours'"}
        ORDER BY id DESC
        LIMIT 1
      `, { audience: cleanAudience, uid, ev, oid, code, dedupeKey });

      if (dupRes.recordset && dupRes.recordset.length > 0) {
        return mapNotificationRow(dupRes.recordset[0]);
      }
    }
  }

  const res = await runQuery(`
    INSERT INTO notifications
      (audience, user_id, order_id, order_code, event_type, title, message, title_en, message_en, metadata, is_read, created_at)
    VALUES
      (@audience, @uid, @oid, @code, @ev, @title, @message, @titleEn, @messageEn, CAST(@meta AS JSONB), FALSE, NOW())
    RETURNING *
  `, {
    audience: cleanAudience,
    uid,
    oid,
    code,
    ev,
    title: String(title || '').slice(0, 255),
    message: String(message || ''),
    titleEn: titleEn ? String(titleEn).slice(0, 255) : null,
    messageEn: messageEn ? String(messageEn) : null,
    meta: JSON.stringify(metaObj)
  });

  return res.recordset?.[0] ? mapNotificationRow(res.recordset[0]) : null;
}

async function getUnreadCountsForCustomerOrders(userId) {
  const uid = Number(userId);
  if (!Number.isInteger(uid) || uid <= 0) {
    return { totalUnreadNotifications: 0, unreadOrderIds: [], unreadByOrderId: {}, unreadByOrderCode: {} };
  }
  await ensureNotificationSchema();

  const res = await db.query(`
    SELECT order_id, order_code, COUNT(*)::int AS cnt
    FROM notifications
    WHERE audience = 'customer'
      AND user_id = @uid
      AND is_read = FALSE
    GROUP BY order_id, order_code
  `, { uid });

  let totalUnreadNotifications = 0;
  const unreadOrderIdsSet = new Set();
  const unreadByOrderId = {};
  const unreadByOrderCode = {};

  for (const row of (res.recordset || [])) {
    const cnt = Number(row.cnt || 0);
    totalUnreadNotifications += cnt;
    if (row.order_id != null) {
      const oid = Number(row.order_id);
      unreadOrderIdsSet.add(oid);
      unreadByOrderId[oid] = (unreadByOrderId[oid] || 0) + cnt;
    }
    if (row.order_code) {
      const code = String(row.order_code).toUpperCase();
      unreadByOrderCode[code] = (unreadByOrderCode[code] || 0) + cnt;
    }
  }

  return {
    totalUnreadNotifications,
    unreadOrderIds: Array.from(unreadOrderIdsSet),
    unreadByOrderId,
    unreadByOrderCode
  };
}

async function getCustomerNotifications(userId, { limit = 30, unreadOnly = false } = {}) {
  const uid = Number(userId);
  if (!Number.isInteger(uid) || uid <= 0) {
    return { unreadCount: 0, unreadOrderIds: [], unreadByOrderCode: {}, notifications: [] };
  }
  await ensureNotificationSchema();

  const lim = Math.min(100, Math.max(1, parseInt(limit, 10) || 30));
  const onlyUnread = unreadOnly === true || String(unreadOnly).toLowerCase() === 'true' || String(unreadOnly) === '1';

  const [listRes, summary] = await Promise.all([
    db.query(`
      SELECT *
      FROM notifications
      WHERE audience = 'customer'
        AND user_id = @uid
        ${onlyUnread ? 'AND is_read = FALSE' : ''}
      ORDER BY is_read ASC, id DESC
      LIMIT @lim
    `, { uid, lim }),
    getUnreadCountsForCustomerOrders(uid)
  ]);

  return {
    unreadCount: summary.totalUnreadNotifications,
    unreadOrderIds: summary.unreadOrderIds,
    unreadByOrderCode: summary.unreadByOrderCode,
    notifications: (listRes.recordset || []).map(mapNotificationRow)
  };
}

async function markCustomerNotificationsRead(userId, { notificationIds = null, orderId = null, orderCode = null, all = false } = {}) {
  const uid = Number(userId);
  if (!Number.isInteger(uid) || uid <= 0) {
    return { unreadCount: 0, unreadOrderIds: [], unreadByOrderCode: {} };
  }
  await ensureNotificationSchema();

  const ids = Array.isArray(notificationIds)
    ? notificationIds.map(x => parseInt(x, 10)).filter(x => Number.isInteger(x) && x > 0)
    : [];
  const oid = Number(orderId) > 0 ? Number(orderId) : null;
  const code = orderCode ? String(orderCode).trim().toUpperCase() : null;

  if (all === true) {
    await db.query(`
      UPDATE notifications
      SET is_read = TRUE, read_at = NOW()
      WHERE audience = 'customer' AND user_id = @uid AND is_read = FALSE
    `, { uid });
  } else if (ids.length > 0) {
    await db.query(`
      UPDATE notifications
      SET is_read = TRUE, read_at = NOW()
      WHERE audience = 'customer'
        AND user_id = @uid
        AND is_read = FALSE
        AND id = ANY(@ids::int[])
    `, { uid, ids });
  } else if (oid || code) {
    await db.query(`
      UPDATE notifications
      SET is_read = TRUE, read_at = NOW()
      WHERE audience = 'customer'
        AND user_id = @uid
        AND is_read = FALSE
        AND (
          (@oid::int IS NOT NULL AND order_id = @oid::int)
          OR (@code::text IS NOT NULL AND UPPER(order_code) = @code::text)
        )
    `, { uid, oid, code });
  }

  const summary = await getUnreadCountsForCustomerOrders(uid);
  return {
    unreadCount: summary.totalUnreadNotifications,
    unreadOrderIds: summary.unreadOrderIds,
    unreadByOrderCode: summary.unreadByOrderCode
  };
}

async function getAdminNotifications({ limit = 40, sinceId = 0 } = {}) {
  await ensureNotificationSchema();
  const lim = Math.min(100, Math.max(1, parseInt(limit, 10) || 40));
  const since = Math.max(0, parseInt(sinceId, 10) || 0);

  const [listRes, statsRes, readIdsRes] = await Promise.all([
    db.query(`
      SELECT *
      FROM notifications
      WHERE audience = 'admin'
        ${since > 0 ? 'AND id > @since' : ''}
      ORDER BY id DESC
      LIMIT @lim
    `, since > 0 ? { since, lim } : { lim }),
    db.query(`
      SELECT
        COUNT(*) FILTER (WHERE is_read = FALSE)::int AS unread_count,
        COALESCE(MAX(id), 0)::int AS latest_id,
        COUNT(*)::int AS total_count
      FROM notifications
      WHERE audience = 'admin'
    `),
    db.query(`
      SELECT id
      FROM notifications
      WHERE audience = 'admin' AND is_read = TRUE
      ORDER BY id DESC
      LIMIT 200
    `)
  ]);

  const st = statsRes.recordset?.[0] || {};
  return {
    unreadCount: Number(st.unread_count || 0),
    latestId: Number(st.latest_id || 0),
    totalCount: Number(st.total_count || 0),
    readIds: (readIdsRes.recordset || []).map(r => Number(r.id)),
    notifications: (listRes.recordset || []).map(mapNotificationRow)
  };
}

async function markAdminNotificationsRead({ notificationIds = null, all = false } = {}) {
  await ensureNotificationSchema();
  const ids = Array.isArray(notificationIds)
    ? notificationIds.map(x => parseInt(x, 10)).filter(x => Number.isInteger(x) && x > 0)
    : [];

  if (all === true || ids.length === 0) {
    await db.query(`
      UPDATE notifications
      SET is_read = TRUE, read_at = NOW()
      WHERE audience = 'admin' AND is_read = FALSE
    `);
  } else {
    await db.query(`
      UPDATE notifications
      SET is_read = TRUE, read_at = NOW()
      WHERE audience = 'admin'
        AND is_read = FALSE
        AND id = ANY(@ids::int[])
    `, { ids });
  }

  return getAdminNotifications({ limit: 40 });
}

async function clearAdminNotifications() {
  await ensureNotificationSchema();
  await db.query(`DELETE FROM notifications WHERE audience = 'admin'`);
  return {
    unreadCount: 0,
    latestId: 0,
    totalCount: 0,
    readIds: [],
    notifications: []
  };
}

// =====================================================================
// CÁC HÀM PHÁT THÔNG BÁO SỰ KIỆN ĐƠN HÀNG (BILINGUAL VI / EN)
// =====================================================================

const STATUS_LABEL_VI = {
  PENDING: 'Chờ xác nhận',
  CONFIRMED: 'Đã xác nhận',
  PREPARING: 'Đang đóng gói',
  SHIPPING: 'Đang giao hàng',
  DELIVERED: 'Đã giao thành công',
  CANCELLED: 'Đã hủy'
};

const STATUS_LABEL_EN = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  PREPARING: 'Preparing',
  SHIPPING: 'Shipping',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled'
};

async function notifyOrderCreated(order) {
  if (!order) return;
  const orderId = Number(order.orderId || order.id || 0) || null;
  const orderCode = order.orderCode || order.code || '';
  const userId = Number(order.userId || 0) || null;
  const customerName = order.fullName || order.customer?.fullName || 'Khách hàng';
  const total = Number(order.total || 0);
  const paymentMethod = order.paymentMethod || 'VIETQR_PAYOS';
  const totalStr = formatVND(total);
  const isPickup = String(order.shippingMethod || '').toUpperCase() === 'PICKUP';
  const rawPickupDate = order.pickupDate || order.pickup_date || '';
  const pickupDateMatch = String(rawPickupDate).match(/^(\d{4})-(\d{2})-(\d{2})/);
  const pickupTag = isPickup
    ? ` • Nhận tại Showroom Biên Hòa${pickupDateMatch ? ` (Hẹn ${pickupDateMatch[3]}/${pickupDateMatch[2]}/${pickupDateMatch[1]})` : ''}`
    : '';

  if (userId) {
    await createNotification({
      audience: 'customer',
      userId,
      orderId,
      orderCode,
      eventType: 'ORDER_CREATED',
      title: `Đặt đơn #${orderCode} thành công`,
      message: `Tổng thanh toán ${totalStr}${pickupTag} • Đã tiếp nhận & giữ suất.`,
      titleEn: `Order #${orderCode} Placed`,
      messageEn: `Total ${totalStr} • Order reserved.`,
      metadata: { total, paymentMethod, status: order.status || 'PENDING', shippingMethod: order.shippingMethod || 'SPX' }
    });
  }

  await createNotification({
    audience: 'admin',
    orderId,
    orderCode,
    eventType: 'ORDER_CREATED',
    title: isPickup ? `Đơn Showroom mới #${orderCode}` : `Đơn hàng mới #${orderCode}`,
    message: `${customerName} • ${totalStr} (${paymentMethod})${pickupTag}.`,
    titleEn: isPickup ? `New Showroom Order #${orderCode}` : `New Order #${orderCode}`,
    messageEn: `${customerName} • ${totalStr} (${paymentMethod})${pickupTag}.`,
    metadata: { total, customerName, paymentMethod, phone: order.phone || '', shippingMethod: order.shippingMethod || 'SPX', pickupDate: rawPickupDate || null }
  });
}

async function notifyOrderStatusChanged(order, { fromStatus, toStatus, trackingCode = null, trackingCarrier = null, isAdminActor = false, isPreOrderArrived = false } = {}) {
  if (!order) return;
  const orderId = Number(order.orderId || order.id || 0) || null;
  const orderCode = order.orderCode || order.code || '';
  const userId = Number(order.userId || 0) || null;
  const customerName = order.fullName || order.customer?.fullName || 'Khách hàng';
  const target = String(toStatus || order.status || '').toUpperCase();

  let eventType = 'STATUS_CHANGED';
  if (isPreOrderArrived) eventType = 'PREORDER_ARRIVED';
  else if (trackingCode) eventType = 'TRACKING_UPDATED';

  const stVi = STATUS_LABEL_VI[target] || target;
  const stEn = STATUS_LABEL_EN[target] || target;

  if (userId) {
    let title = `Đơn #${orderCode}: ${stVi}`;
    let titleEn = `Order #${orderCode}: ${stEn}`;
    let message = `Trạng thái mới: ${stVi}. Nhấn để ẩn thông báo.`;
    let messageEn = `New status: ${stEn}. Click to dismiss.`;

    if (isPreOrderArrived) {
      title = `Hàng Pre-Order #${orderCode} đã về kho`;
      titleEn = `Pre-Order #${orderCode} Arrived`;
      message = `Lô xe đã cập bến kho Biên Hòa và chuẩn bị đóng gói.`;
      messageEn = `Pre-order items arrived at warehouse and are being prepared.`;
    } else if (trackingCode) {
      title = `Đơn #${orderCode} đã có mã vận đơn`;
      titleEn = `Tracking Added #${orderCode}`;
      message = `${trackingCarrier || 'SPX Express'}: ${trackingCode} • ${stVi}.`;
      messageEn = `${trackingCarrier || 'SPX Express'}: ${trackingCode} • ${stEn}.`;
    } else if (target === 'CANCELLED') {
      title = `Đơn #${orderCode} đã hủy`;
      titleEn = `Order #${orderCode} Cancelled`;
      message = order.cancelReason
        ? `Lý do: ${order.cancelReason}.`
        : `Đơn hàng đã hủy và hoàn tồn kho.`;
      messageEn = order.cancelReason
        ? `Reason: ${order.cancelReason}.`
        : `Order cancelled and stock restored.`;
    }

    await createNotification({
      audience: 'customer',
      userId,
      orderId,
      orderCode,
      eventType,
      title,
      message,
      titleEn,
      messageEn,
      metadata: { fromStatus, toStatus: target, trackingCode, trackingCarrier }
    });
  }

  if (!isAdminActor && target === 'CANCELLED') {
    await createNotification({
      audience: 'admin',
      orderId,
      orderCode,
      eventType: 'CUSTOMER_CANCELLED',
      title: `Khách đã hủy đơn #${orderCode}`,
      message: `${customerName} đã chủ động hủy đơn #${orderCode}${order.cancelReason ? `: ${order.cancelReason}` : '.'}`,
      titleEn: `Customer Cancelled #${orderCode}`,
      messageEn: `${customerName} cancelled order #${orderCode}${order.cancelReason ? `: ${order.cancelReason}` : '.'}`,
      metadata: { total: Number(order.total || 0), customerName, paymentMethod: order.paymentMethod || '' }
    });
  }
}

async function notifyPaymentUpdated(order, { paymentStatus, isAutoWebhook = false } = {}) {
  if (!order) return;
  const orderId = Number(order.orderId || order.id || 0) || null;
  const orderCode = order.orderCode || order.code || '';
  const userId = Number(order.userId || 0) || null;
  const customerName = order.fullName || order.customer?.fullName || 'Khách hàng';
  const pst = String(paymentStatus || order.paymentStatus || '').toUpperCase();

  const payLabelVi = pst === 'PAID'
    ? 'Đã thanh toán 100%'
    : (pst === 'PARTIALLY_PAID' ? 'Đã nhận cọc' : (pst === 'REFUNDED' ? 'Đã hoàn tiền' : pst));
  const payLabelEn = pst === 'PAID'
    ? 'Paid in full'
    : (pst === 'PARTIALLY_PAID' ? 'Deposit received' : (pst === 'REFUNDED' ? 'Refunded' : pst));

  if (userId) {
    await createNotification({
      audience: 'customer',
      userId,
      orderId,
      orderCode,
      eventType: 'PAYMENT_UPDATED',
      title: `Thanh toán #${orderCode}: ${payLabelVi}`,
      message: `Xác nhận ${payLabelVi.toLowerCase()} cho đơn hàng.`,
      titleEn: `Payment #${orderCode}: ${payLabelEn}`,
      messageEn: `Payment status updated: ${payLabelEn}.`,
      metadata: { paymentStatus: pst, total: Number(order.total || 0) }
    });
  }

  if (isAutoWebhook && (pst === 'PAID' || pst === 'PARTIALLY_PAID')) {
    const isPickup = String(order.shippingMethod || '').toUpperCase() === 'PICKUP';
    const rawPickupDate = order.pickupDate || order.pickup_date || '';
    const pickupMatch = String(rawPickupDate).match(/^(\d{4})-(\d{2})-(\d{2})/);
    const pickupSuffix = isPickup
      ? ` — Nhận tại Showroom Biên Hòa${pickupMatch ? ` (Hẹn ${pickupMatch[3]}/${pickupMatch[2]}/${pickupMatch[1]})` : ''}, vui lòng sắp xếp xe giữ cho khách!`
      : '';
    await createNotification({
      audience: 'admin',
      orderId,
      orderCode,
      eventType: 'PAYMENT_UPDATED',
      title: isPickup ? `Khách đã thanh toán đơn Showroom #${orderCode}` : `PayOS đã thanh toán đơn #${orderCode}`,
      message: `${customerName} vừa thanh toán tự động qua PayOS (${payLabelVi}) cho đơn #${orderCode}${pickupSuffix}`,
      titleEn: `PayOS Payment Settled #${orderCode}`,
      messageEn: `${customerName} settled PayOS payment (${payLabelEn}) for order #${orderCode}.`,
      metadata: { total: Number(order.total || 0), customerName, paymentMethod: order.paymentMethod || 'VIETQR_PAYOS', paymentStatus: pst, shippingMethod: order.shippingMethod || 'SPX' }
    });
  }
}

async function notifyTransferReported(order) {
  if (!order) return;
  const orderId = Number(order.orderId || order.id || 0) || null;
  const orderCode = order.orderCode || order.code || '';
  const customerName = order.fullName || order.customer?.fullName || 'Khách hàng';
  const totalStr = formatVND(order.total || 0);

  await createNotification({
    audience: 'admin',
    orderId,
    orderCode,
    eventType: 'CUSTOMER_TRANSFER_REPORTED',
    title: `Khách báo đã CK đơn #${orderCode}`,
    message: `${customerName} vừa bấm xác nhận đã chuyển khoản cho đơn #${orderCode} (${totalStr}). Vui lòng kiểm tra MB Bank.`,
    titleEn: `Transfer Reported #${orderCode}`,
    messageEn: `${customerName} reported a bank transfer for order #${orderCode} (${totalStr}).`,
    metadata: { total: Number(order.total || 0), customerName, paymentMethod: order.paymentMethod || '' }
  });
}

async function notifyOrderItemsUpdated(order, { oldTotal = 0, newTotal = 0, editedByAdmin = false } = {}) {
  if (!order) return;
  const orderId = Number(order.orderId || order.id || 0) || null;
  const orderCode = order.orderCode || order.code || '';
  const userId = Number(order.userId || 0) || null;
  const customerName = order.fullName || order.customer?.fullName || 'Khách hàng';
  const newStr = formatVND(newTotal);

  if (editedByAdmin) {
    if (userId) {
      await createNotification({
        audience: 'customer',
        userId,
        orderId,
        orderCode,
        eventType: 'ORDER_ITEMS_UPDATED',
        title: `Đơn #${orderCode} đã cập nhật số lượng`,
        message: `Admin đã điều chỉnh số lượng sản phẩm trên đơn #${orderCode}. Tổng mới: ${newStr}.`,
        titleEn: `Order #${orderCode} Items Updated`,
        messageEn: `Admin updated item quantities on order #${orderCode}. New total: ${newStr}.`,
        metadata: { oldTotal, newTotal }
      });
    }
  } else {
    await createNotification({
      audience: 'admin',
      orderId,
      orderCode,
      eventType: 'ORDER_ITEMS_UPDATED',
      title: `Khách cập nhật SL đơn #${orderCode}`,
      message: `${customerName} đã điều chỉnh số lượng sản phẩm trên đơn #${orderCode}. Tổng mới: ${newStr}.`,
      titleEn: `Order #${orderCode} Quantities Updated`,
      messageEn: `${customerName} updated item quantities on order #${orderCode}. New total: ${newStr}.`,
      metadata: { oldTotal, newTotal, customerName, total: newTotal, paymentMethod: order.paymentMethod || '' }
    });
  }
}

module.exports = {
  ensureNotificationSchema,
  createNotification,
  getUnreadCountsForCustomerOrders,
  getCustomerNotifications,
  markCustomerNotificationsRead,
  getAdminNotifications,
  markAdminNotificationsRead,
  clearAdminNotifications,
  notifyOrderCreated,
  notifyOrderStatusChanged,
  notifyPaymentUpdated,
  notifyTransferReported,
  notifyOrderItemsUpdated
};
