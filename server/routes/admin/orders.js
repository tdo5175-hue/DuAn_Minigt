/**
 * ADMIN ORDERS & SPX FULFILLMENT ROUTES
 */
const express = require('express');
const router = express.Router();
const db = require('../../config/db');
const auditService = require('../../services/auditService');
const aiChatService = require('../../services/aiChatService');
const { ok, created, badRequest, notFound, conflict, forbidden } = require('../../utils/http');
const v = require('../../utils/validators');
const orderService = require('../../services/orderService');
const productService = require('../../services/productService');
const notificationService = require('../../services/notificationService');
const mailService = require('../../services/mailService');
const { isSuperAdmin, requireSuperAdmin } = require('../../middleware/auth');
const { stripMonetaryFieldsFromOrder } = require('./helpers');

// =====================================================================
// 3. QUẢN LÝ ĐƠN HÀNG (ADMIN ORDERS)
// =====================================================================

// XUẤT CSV ĐƠN HÀNG (CHỈ SUPER ADMIN — ĐĂNG KÝ TRƯỚC GET /orders/:id)
router.get('/orders/export', requireSuperAdmin, async (req, res, next) => {
  try {
    const { status, paymentStatus, paymentMethod, addressType, search, spxStatus, preStage, sortBy, dateRange } = req.query;
    const result = await orderService.listOrders({
      status,
      paymentStatus,
      paymentMethod,
      addressType,
      spxStatus,
      preStage,
      sortBy,
      dateRange,
      q: search,
      page: 1,
      pageSize: 5000,
      skipAutoCancel: true
    });

    const items = result.items || [];
    const csvCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const headers = [
      'Mã đơn', 'Khách hàng', 'SĐT', 'Email', 'Địa chỉ',
      'Tạm tính', 'Phí ship', 'Tổng tiền', 'Đã cọc',
      'Phương thức', 'Thanh toán', 'Trạng thái', 'Mã vận đơn SPX', 'Ngày đặt'
    ];
    const rows = items.map(o => [
      csvCell(o.code || o.orderCode || o.id),
      csvCell(o.customer?.fullName || o.fullName || ''),
      csvCell(o.customer?.phone || o.phone || ''),
      csvCell(o.customer?.email || o.email || ''),
      csvCell(o.customer?.address || o.address || ''),
      Number(o.subtotal ?? 0),
      Number(o.shippingFee ?? 0),
      Number(o.total ?? 0),
      Number(o.depositAmount ?? 0),
      csvCell(o.paymentMethod || ''),
      csvCell(o.paymentStatus || ''),
      csvCell(o.status || ''),
      csvCell(o.trackingCode || ''),
      csvCell(o.createdAt ? new Date(o.createdAt).toISOString() : '')
    ]);

    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'EXPORT_ORDERS',
      targetType: 'order_export',
      targetId: `count:${items.length}`,
      summary: `Xuất CSV danh sách đơn hàng (${items.length} đơn)`
    });

    const csv = '\uFEFF' + [headers.map(csvCell).join(','), ...rows.map(r => r.join(','))].join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="MINIGT_Orders_${new Date().toISOString().slice(0, 10)}.csv"`);
    return res.status(200).send(csv);
  } catch (error) {
    next(error);
  }
});

router.get('/orders', async (req, res, next) => {
  try {
    const { status, paymentStatus, paymentMethod, addressType, search, spxStatus, slaFilter, userId, preStage, sortBy, dateRange, page = 1, limit = 50 } = req.query;

    await orderService.autoCancelExpiredUnpaidOrders().catch(() => {});

    const [result, countsRes, sla] = await Promise.all([
      orderService.listOrders({
        status,
        paymentStatus,
        paymentMethod,
        addressType,
        spxStatus,
        slaFilter,
        preStage,
        sortBy,
        dateRange,
        userId: userId ? parseInt(userId, 10) : undefined,
        q: search,
        page: parseInt(page, 10) || 1,
        pageSize: parseInt(limit, 10) || 50,
        skipAutoCancel: true
      }),
      db.query(`
        SELECT 
          COUNT(*) AS "totalAll",
          COALESCE(SUM(CASE WHEN Status = 'PENDING' THEN 1 ELSE 0 END), 0) AS "countPending",
          COALESCE(SUM(CASE WHEN Status = 'CONFIRMED' THEN 1 ELSE 0 END), 0) AS "countConfirmed",
          COALESCE(SUM(CASE WHEN Status = 'PREPARING' THEN 1 ELSE 0 END), 0) AS "countPreparing",
          COALESCE(SUM(CASE WHEN Status = 'SHIPPING' THEN 1 ELSE 0 END), 0) AS "countShipping",
          COALESCE(SUM(CASE WHEN Status = 'DELIVERED' THEN 1 ELSE 0 END), 0) AS "countDelivered",
          COALESCE(SUM(CASE WHEN Status = 'CANCELLED' THEN 1 ELSE 0 END), 0) AS "countCancelled",
          COALESCE(SUM(CASE WHEN HasPreOrder = TRUE THEN 1 ELSE 0 END), 0) AS "countPreOrder",
          COALESCE(SUM(CASE WHEN HasPreOrder = TRUE AND (PaymentStatus = 'UNPAID' OR PaymentStatus IS NULL) AND Status <> 'CANCELLED' THEN 1 ELSE 0 END), 0) AS "preNeedDeposit",
          COALESCE(SUM(CASE WHEN HasPreOrder = TRUE AND PaymentStatus IN ('PARTIALLY_PAID', 'PAID') AND Status IN ('PENDING', 'CONFIRMED') AND (PreOrderNotified = FALSE OR PreOrderNotified IS NULL) THEN 1 ELSE 0 END), 0) AS "preWaitingGoods",
          COALESCE(SUM(CASE WHEN HasPreOrder = TRUE AND ((PreOrderNotified = TRUE) OR (Status = 'PREPARING')) AND Status NOT IN ('SHIPPING', 'DELIVERED', 'CANCELLED') THEN 1 ELSE 0 END), 0) AS "preGoodsArrived",
          COALESCE(SUM(CASE WHEN HasPreOrder = TRUE AND Status IN ('SHIPPING', 'DELIVERED', 'COMPLETED') THEN 1 ELSE 0 END), 0) AS "preShipped"
        FROM Orders
      `),
      orderService.getOrdersSlaSummary()
    ]);
    const c = countsRes.recordset[0] || {};

    return ok(res, result.items, 'Lấy danh sách đơn hàng thành công', {
      counts: {
        all: Number(c.totalAll ?? c.totalall ?? 0),
        today: Number(sla?.todayTotal || 0),
        pending: Number(c.countPending ?? c.countpending ?? 0),
        confirmed: Number(c.countConfirmed ?? c.countconfirmed ?? 0),
        preparing: Number(c.countPreparing ?? c.countpreparing ?? 0),
        shipping: Number(c.countShipping ?? c.countshipping ?? 0),
        delivered: Number(c.countDelivered ?? c.countdelivered ?? 0),
        cancelled: Number(c.countCancelled ?? c.countcancelled ?? 0),
        preOrder: Number(c.countPreOrder ?? c.countpreorder ?? 0),
        preStages: {
          all: Number(c.countPreOrder ?? c.countpreorder ?? 0),
          needDeposit: Number(c.preNeedDeposit ?? c.preneeddeposit ?? 0),
          waitingGoods: Number(c.preWaitingGoods ?? c.prewaitinggoods ?? 0),
          goodsArrived: Number(c.preGoodsArrived ?? c.pregoodsarrived ?? 0),
          shipped: Number(c.preShipped ?? c.preshipped ?? 0)
        }
      },
      sla,
      pagination: {
        page: result.page,
        limit: result.pageSize,
        total: result.total,
        totalPages: result.totalPages
      }
    });
  } catch (error) {
    next(error);
  }
});

router.get('/orders/:id', async (req, res, next) => {
  try {
    const order = await orderService.getOrderByCodeOrId(req.params.id);
    if (!order) throw notFound('Không tìm thấy đơn hàng');
    return ok(res, order, 'Chi tiết đơn hàng');
  } catch (error) {
    next(error);
  }
});

router.patch('/orders/:id/items', async (req, res, next) => {
  return res.status(403).json({
    success: false,
    message: 'Admin không được tự ý tăng/giảm số lượng sản phẩm của khách hàng để đảm bảo đồng bộ dữ liệu đơn hàng.'
  });
});

router.put('/orders/:id/status', async (req, res, next) => {
  try {
    const orderId = req.params.id;
    const { status, note, trackingCode, carrier, cancelReason } = req.body;

    const existing = await orderService.getOrderByCodeOrId(orderId);
    if (!existing) throw notFound('Không tìm thấy đơn hàng');
    if (existing.status === 'DELIVERED' || existing.status === 'COMPLETED') {
      throw conflict('Đơn hàng đã giao thành công và hoàn tất, không thể chỉnh sửa hoặc thay đổi trạng thái!');
    }

    const isPreOrder = Boolean(existing.hasPreOrder || existing.HasPreOrder);
    const isGoodsArrived = Boolean(existing.preOrderNotified || existing.PreOrderNotified);
    const target = String(status || '').toUpperCase();

    if (isPreOrder && !isGoodsArrived) {
      if (['SHIPPING', 'DELIVERED'].includes(target)) {
        throw badRequest('Sản phẩm Pre-order chưa về kho (đang chờ hãng gửi về), không thể gán mã vận đơn hoặc giao hàng! Vui lòng bấm "Báo Hàng Về" sau khi xe cập bến kho Biên Hòa.');
      }
      if (trackingCode && String(trackingCode).trim()) {
        throw badRequest('Sản phẩm Pre-order chưa về kho, không thể gán mã vận đơn SPX! Vui lòng bấm "Báo Hàng Về" trước.');
      }
    }

    const updated = await orderService.transitionOrderStatus(orderId, status, {
      note, trackingCode, trackingCarrier: carrier, cancelReason,
      actorId: req.user ? req.user.userId : null,
      isAdmin: true
    });

    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'UPDATE_ORDER_STATUS',
      targetType: 'order',
      targetId: String(updated?.code || orderId),
      summary: `Cập nhật trạng thái đơn #${updated?.code || orderId}: ${existing.status} -> ${updated.status}`
    });

    return ok(res, updated, `Đã cập nhật trạng thái đơn hàng sang "${updated.status}"`);
  } catch (error) {
    next(error);
  }
});

router.put(['/orders/:id/confirm-payment', '/orders/:id/payment'], async (req, res, next) => {
  try {
    const orderId = req.params.id;
    const { kind = 'full' } = req.body;
    const targetStatus = kind === 'deposit' ? 'PARTIALLY_PAID' : 'PAID';

    const updated = await orderService.updatePaymentStatus(orderId, targetStatus, {
      actorId: req.user ? req.user.userId : null,
      note: kind === 'deposit' ? 'Admin xác nhận đã nhận cọc' : 'Admin xác nhận đã nhận đủ tiền 100%'
    });

    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'CONFIRM_PAYMENT',
      targetType: 'order',
      targetId: String(updated?.code || orderId),
      summary: `Xác nhận thanh toán (${targetStatus}) cho đơn #${updated?.code || orderId}`
    });

    return ok(res, updated, `Đã xác nhận thanh toán thành công cho đơn #${updated.code}`);
  } catch (error) {
    next(error);
  }
});

router.put('/orders/:id/tracking', async (req, res, next) => {
  try {
    const orderId = req.params.id;
    const { trackingCode, carrier = 'SPX Express', autoShip } = req.body;

    const o = await orderService.getOrderByCodeOrId(orderId);
    if (!o) throw notFound('Không tìm thấy đơn hàng');

    if (o.status === 'DELIVERED' || o.status === 'COMPLETED') {
      throw conflict('Đơn hàng đã giao thành công và hoàn tất, không thể chỉnh sửa mã vận đơn!');
    }
    if (o.status === 'CANCELLED') {
      throw badRequest('Đơn hàng đã hủy, không thể gắn mã vận đơn!');
    }

    // KHÓA CHẶN TUYỆT ĐỐI ĐƠN PRE-ORDER KHI ĐANG CHỜ HÃNG SẢN XUẤT:
    const isPreOrder = Boolean(o.hasPreOrder || o.HasPreOrder);
    const isGoodsArrived = Boolean(o.preOrderNotified || o.PreOrderNotified);
    if (isPreOrder && !isGoodsArrived) {
      throw badRequest('Sản phẩm Pre-order chưa về kho (đang chờ hãng gửi về), không thể gán mã vận đơn hoặc giao hàng! Vui lòng bấm "Báo Hàng Về" sau khi lô xe cập bến kho Biên Hòa.');
    }

    const pMethod = String(o.paymentMethod || '').toUpperCase();
    const pStatus = String(o.paymentStatus || 'UNPAID').toUpperCase();
    if (['VIETQR_PAYOS', 'PAYOS', 'BANK_TRANSFER', 'DEPOSIT'].includes(pMethod) && pStatus === 'UNPAID') {
      throw badRequest('Đơn hàng Chuyển khoản / Đặt cọc chưa nhận được tiền thanh toán! Vui lòng kiểm tra và xác nhận nhận tiền trước khi gán mã vận đơn SPX.');
    }

    const cleanTracking = String(trackingCode || '').trim().toUpperCase();
    if (!cleanTracking || cleanTracking.length < 4) {
      throw badRequest('Vui lòng nhập mã vận đơn SPX hợp lệ (tối thiểu 4 ký tự).');
    }

    const oid = o.orderId || o.id;
    const nextStatus = (autoShip || o.status === 'PENDING' || o.status === 'CONFIRMED' || o.status === 'PREPARING')
      ? (autoShip ? 'SHIPPING' : (o.status === 'PENDING' ? 'CONFIRMED' : o.status))
      : o.status;

    await db.query(`
      UPDATE Orders
      SET TrackingCode = @tCode, TrackingCarrier = @tCarrier, Status = @st, UpdatedAt = NOW()
      WHERE OrderId = @oid
    `, {
      oid,
      tCode: cleanTracking,
      tCarrier: carrier || 'SPX Express',
      st: nextStatus
    });

    await db.query(`
      INSERT INTO OrderStatusHistory (OrderId, FromStatus, ToStatus, Note, ChangedBy)
      VALUES (@oid, @from, @to, @note, @by)
    `, {
      oid,
      from: o.status,
      to: nextStatus,
      note: `Gắn mã vận đơn SPX: ${trackingCode}`,
      by: req.user ? req.user.userId : null
    });

    const prevTracking = String(o.trackingCode || '').trim().toUpperCase();
    const updated = await orderService.getOrderByCodeOrId(oid);
    if (updated && (o.status !== nextStatus || prevTracking !== cleanTracking)) {
      await notificationService.notifyOrderStatusChanged(updated, {
        fromStatus: o.status,
        toStatus: nextStatus,
        trackingCode: cleanTracking,
        trackingCarrier: carrier || 'SPX Express',
        isAdminActor: true
      }).catch(() => {});

      if (prevTracking !== cleanTracking) {
        const chatOrderNotifyService = require('../../services/chatOrderNotifyService');
        await chatOrderNotifyService.notifyOrderPaymentEvent(updated, {
          eventType: 'TRACKING_ASSIGNED',
          trackingCode: cleanTracking,
          trackingCarrier: carrier || 'SPX Express'
        }).catch(() => {});
      }
    }
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'UPDATE_TRACKING',
      targetType: 'order',
      targetId: String(updated?.code || oid),
      summary: `Gắn mã vận đơn ${carrier || 'SPX Express'}: ${cleanTracking} cho đơn #${updated?.code || oid} (${o.status} -> ${nextStatus})`
    });
    return ok(res, updated, `Đã duyệt đơn & lưu mã vận đơn ${updated.trackingCarrier}: ${updated.trackingCode}`);
  } catch (error) {
    next(error);
  }
});

router.put('/orders/:id/address-type', async (req, res, next) => {
  try {
    const orderId = req.params.id;
    const { addressType } = req.body;
    const o = await orderService.getOrderByCodeOrId(orderId);
    if (!o) throw notFound('Không tìm thấy đơn hàng');

    if (o.status === 'DELIVERED' || o.status === 'COMPLETED') {
      throw conflict('Đơn hàng đã giao thành công và hoàn tất, không thể thay đổi loại địa chỉ!');
    }

    const isOld = String(addressType || '').trim().toLowerCase() === 'old';
    const targetType = isOld ? 'old' : 'new';
    const oid = o.orderId || o.id;
    await db.query(`UPDATE Orders SET address_type = @t, UpdatedAt = NOW() WHERE OrderId = @oid`, { oid, t: targetType });
    const updated = await orderService.getOrderByCodeOrId(oid);
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'UPDATE_ORDER_ADDRESS_TYPE',
      targetType: 'order',
      targetId: String(updated?.code || oid),
      summary: `Đổi loại địa chỉ đơn #${updated?.code || oid} sang "${targetType}"`
    });
    return ok(res, updated, `Đã chuyển đổi sang ${isOld ? 'Địa chỉ CŨ' : 'Địa chỉ MỚI'} thành công!`);
  } catch (err) { next(err); }
});

router.put('/orders/:id/preorder-arrived', async (req, res, next) => {
  try {
    const orderId = req.params.id;
    const o = await orderService.getOrderByCodeOrId(orderId);
    if (!o) throw notFound('Không tìm thấy đơn hàng');

    const oid = o.orderId || o.id;

    // 1. Cập nhật Order: Đánh dấu hàng đã về kho
    await db.query(`
      UPDATE Orders
      SET PreOrderNotified = TRUE, UpdatedAt = NOW()
      WHERE OrderId = @oid
    `, { oid });

    // 2. Chuyển trạng thái đơn sang PREPARING (Hàng đã về kho, đang đóng gói giao SPX Express)
    await orderService.transitionOrderStatus(oid, 'PREPARING', {
      note: 'Lô hàng Pre-Order đã về tới kho Biên Hòa. Đã chuyển sản phẩm sang hàng có sẵn và đang chuẩn bị đóng gói giao cho SPX Express.',
      actorId: req.user ? req.user.userId : null,
      isAdmin: true
    });

    // 3. Tự động chuyển đổi các sản phẩm trong đơn từ "pre_order" sang "in_stock" (hàng thường có sẵn)
    const itemsRes = await db.query('SELECT ProductId FROM OrderItems WHERE OrderId = @oid', { oid });
    const productIds = (itemsRes.recordset || []).map(it => it.ProductId || it.productid).filter(Boolean);
    for (const pid of productIds) {
      await db.query(`
        UPDATE Products
        SET Status = 'in_stock', UpdatedAt = NOW()
        WHERE ProductId = @pid AND Status = 'pre_order'
      `, { pid });
    }

    aiChatService.invalidateStoreCache();
    const updated = await orderService.getOrderByCodeOrId(oid);
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'PREORDER_ARRIVED',
      targetType: 'order',
      targetId: String(updated?.code || oid),
      summary: `Báo hàng Pre-Order đã về kho cho đơn #${updated?.code || oid} (${productIds.length} sản phẩm)`
    });
    return ok(res, { order: updated, updatedProductIds: productIds }, `Đã xác nhận: Lô hàng cho đơn #${updated.code} đã về kho và các sản phẩm đã được chuyển thành Hàng có sẵn!`);
  } catch (error) {
    next(error);
  }
});

router.put('/products/:id/convert-to-instock', async (req, res, next) => {
  try {
    const productId = req.params.id;
    const p = await productService.getProductByIdOrSlug(productId);
    if (!p) throw notFound('Không tìm thấy mô hình xe');

    const prodName = p.Name || p.name || `Xe #${productId}`;

    // Chuyển trạng thái sản phẩm sang in_stock (hàng có sẵn tại kho)
    await db.query(`
      UPDATE Products
      SET Status = 'in_stock', UpdatedAt = NOW()
      WHERE ProductId = @id
    `, { id: productId });

    // Tự động thông báo tới các đơn đặt cọc xe chứa sản phẩm này
    const affectedOrders = await db.query(`
      SELECT DISTINCT o.OrderId, o.OrderCode, o.Status, o.PaymentStatus
      FROM Orders o
      JOIN OrderItems oi ON o.OrderId = oi.OrderId
      WHERE oi.ProductId = @id AND UPPER(COALESCE(o.Status, '')) IN ('PENDING', 'CONFIRMED')
    `, { id: productId });

    let updatedOrdersCount = 0;
    for (const ord of (affectedOrders.recordset || [])) {
      const oid = ord.OrderId || ord.orderid;
      const curStatus = String(ord.Status || ord.status || '').toUpperCase();
      const curPayStatus = String(ord.PaymentStatus || ord.paymentstatus || '').toUpperCase();

      try {
        await db.query(`
          UPDATE Orders
          SET PreOrderNotified = TRUE, UpdatedAt = NOW()
          WHERE OrderId = @oid
        `, { oid });

        // Nếu đơn đã cọc hoặc đã thanh toán (CONFIRMED hoặc PAID / PARTIALLY_PAID): Chuyển sang đóng gói
        if (curStatus === 'CONFIRMED' || curPayStatus === 'PARTIALLY_PAID' || curPayStatus === 'PAID') {
          await orderService.transitionOrderStatus(oid, 'PREPARING', {
            note: `Mô hình "${prodName}" đã cập bến kho Biên Hòa. Đơn hàng chuyển sang chuẩn bị đóng gói bàn giao SPX.`,
            actorId: req.user ? req.user.userId : null,
            isAdmin: true
          });
        }
        updatedOrdersCount++;
      } catch (ordErr) {
        console.warn(`[CONVERT-TO-INSTOCK] Cảnh báo cập nhật đơn #${oid}:`, ordErr.message);
      }
    }

    aiChatService.invalidateStoreCache();
    const updatedProd = await productService.getProductByIdOrSlug(productId);
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'CONVERT_TO_INSTOCK',
      targetType: 'product',
      targetId: String(productId),
      summary: `Chuyển sản phẩm "${prodName}" sang có sẵn (cập nhật ${updatedOrdersCount} đơn cọc)`
    });
    return ok(res, {
      product: updatedProd,
      affectedOrdersCount: updatedOrdersCount
    }, `Đã chuyển mô hình "${prodName}" sang "Có sẵn tại kho" thành công! Đã cập nhật ${updatedOrdersCount} đơn hàng đặt cọc liên quan.`);
  } catch (error) {
    next(error);
  }
});

router.put('/orders/:id/cancel', async (req, res, next) => {
  try {
    const orderId = req.params.id;
    const { cancelReason } = req.body;

    const updated = await orderService.transitionOrderStatus(orderId, 'CANCELLED', {
      cancelReason: cancelReason || 'Admin hủy đơn',
      actorId: req.user ? req.user.userId : null,
      isAdmin: true
    });
    aiChatService.invalidateStoreCache();

    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'CANCEL_ORDER',
      targetType: 'order',
      targetId: String(updated?.code || orderId),
      summary: `Hủy đơn #${updated?.code || orderId} (${cancelReason || 'Admin hủy đơn'})`
    });

    const msg = updated.paymentStatus === 'REFUND_PENDING'
      ? `Đã hủy đơn hàng #${updated.code}. Đơn đã chuyển sang trạng thái "Chờ hoàn tiền".`
      : `Đã hủy đơn hàng #${updated.code} thành công.`;

    return ok(res, updated, msg);
  } catch (error) {
    next(error);
  }
});

router.put('/orders/:id/mark-refunded', async (req, res, next) => {
  try {
    const orderId = req.params.id;
    const { note } = req.body;

    const updated = await orderService.updatePaymentStatus(orderId, 'REFUNDED', {
      actorId: req.user ? req.user.userId : null,
      note: note || 'Admin xác nhận đã chuyển khoản hoàn tiền cho khách'
    });

    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'MARK_REFUNDED',
      targetType: 'order',
      targetId: String(updated?.code || orderId),
      summary: `Xác nhận đã hoàn tiền cho đơn #${updated?.code || orderId}`
    });

    return ok(res, updated, `Đã xác nhận hoàn tiền cho đơn hàng #${updated.code}`);
  } catch (error) {
    next(error);
  }
});


module.exports = router;
