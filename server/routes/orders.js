/**
 * ORDER ROUTES (/api/orders) — ĐỒNG BỘ 100% VỚI SUPABASE POSTGRESQL & PAYOS VIETQR TỰ ĐỘNG
 */
const express = require('express');
const router = express.Router();
const PayOS = require('@payos/node');
const db = require('../config/db');
const { optionalAuth, authenticate, requireActiveUser, loadActiveUser } = require('../middleware/auth');
const orderService = require('../services/orderService');
const mailService = require('../services/mailService');
const aiChatService = require('../services/aiChatService');
const notificationService = require('../services/notificationService');
const auditService = require('../services/auditService');
const { ok, badRequest, notFound, forbidden, conflict } = require('../utils/http');
const v = require('../utils/validate');

// =====================================================================
// KHỞI TẠO CỔNG THANH TOÁN PAYOS VIETQR TỰ ĐỘNG
// =====================================================================
const payos = new PayOS(
  process.env.PAYOS_CLIENT_ID || '',
  process.env.PAYOS_API_KEY || '',
  process.env.PAYOS_CHECKSUM_KEY || ''
);

const PAYOS_LINK_CACHE_TTL_MS = 4.5 * 60 * 1000; // Đồng bộ hạn tự hủy đơn 5 phút
const payosLinkMemoryCache = new Map();
const payosLinkInFlight = new Map();

function invalidatePayosCacheForOrder(orderCode) {
  const code = String(orderCode || '').trim().toUpperCase();
  if (!code) return 0;
  const prefix = `${code}_`;
  let cleared = 0;
  for (const key of Array.from(payosLinkMemoryCache.keys())) {
    if (String(key).toUpperCase().startsWith(prefix)) {
      payosLinkMemoryCache.delete(key);
      cleared++;
    }
  }
  for (const key of Array.from(payosLinkInFlight.keys())) {
    if (String(key).toUpperCase().startsWith(prefix)) {
      payosLinkInFlight.delete(key);
    }
  }
  return cleared;
}
orderService.registerPayosCacheInvalidator(invalidatePayosCacheForOrder);

function payosWithTimeout(promise, ms = 7500) {
  let timer = null;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`PayOS timeout after ${ms}ms`)), ms);
    })
  ]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

// =====================================================================
// BẢO MẬT QUYỀN TRUY CẬP ĐƠN HÀNG & CHỐNG LỘ THÔNG TIN CÁ NHÂN (PII)
// =====================================================================
function cleanPhoneDigits(p) {
  return String(p || '').replace(/\D/g, '');
}

function maskPhoneStr(phone) {
  const digits = cleanPhoneDigits(phone);
  if (!digits) return '';
  if (digits.length <= 6) return '***' + digits.slice(-2);
  return `${digits.slice(0, 3)}****${digits.slice(-3)}`;
}

function maskEmailStr(email) {
  const str = String(email || '').trim();
  if (!str || !str.includes('@')) return '';
  const [local, domain] = str.split('@');
  if (local.length <= 2) return `${local[0] || '*'}***@${domain}`;
  return `${local.slice(0, 2)}***@${domain}`;
}

function maskAddressStr(addr) {
  const str = String(addr || '').trim();
  if (!str) return '';
  const parts = str.split(',').map(s => s.trim()).filter(Boolean);
  if (parts.length >= 2) {
    return `***, ${parts.slice(-2).join(', ')}`;
  }
  return str.length > 10 ? `***${str.slice(-8)}` : '***';
}

function maskOrderPII(order) {
  if (!order || typeof order !== 'object') return order;
  const maskedPhone = maskPhoneStr(order.phone || order.Phone || order.customer?.phone);
  const maskedEmail = maskEmailStr(order.email || order.Email || order.customer?.email);
  const maskedAddress = maskAddressStr(order.address || order.Address || order.customer?.address);
  const rawName = String(order.fullName || order.FullName || order.customer?.fullName || '');
  const nameParts = rawName.trim().split(/\s+/).filter(Boolean);
  const maskedName = nameParts.length > 1
    ? `${nameParts[0]} *** ${nameParts[nameParts.length - 1]}`
    : rawName;

  const clone = {
    ...order,
    fullName: maskedName,
    FullName: maskedName,
    phone: maskedPhone,
    Phone: maskedPhone,
    email: maskedEmail,
    Email: maskedEmail,
    address: maskedAddress,
    Address: maskedAddress,
    piiMasked: true
  };
  if (clone.customer && typeof clone.customer === 'object') {
    clone.customer = {
      ...clone.customer,
      fullName: maskedName,
      phone: maskedPhone,
      email: maskedEmail,
      address: maskedAddress
    };
  }
  return clone;
}

async function assertAdminPinIfAdmin(req) {
  if (!req.user || req.user.role !== 'admin') return null;
  const dbUser = req.dbUser || await loadActiveUser(req.user.userId);
  if (!dbUser || !dbUser.IsActive) {
    throw forbidden('Tài khoản quản trị không tồn tại hoặc đã bị khóa.');
  }
  if (String(dbUser.Role).toLowerCase() !== 'admin') {
    throw forbidden('Tài khoản không có quyền quản trị.', 'ADMIN_REQUIRED');
  }
  req.dbUser = dbUser;
  if (req.user.pinVerified !== true || !dbUser.HasAdminPin) {
    throw forbidden('Vui lòng xác thực mã PIN 6 số để tiếp tục.', 'PIN_REQUIRED');
  }
  return dbUser;
}

async function canViewFullOrderPII(order, req, extraQuery = '') {
  if (!order) return false;
  if (req.user && req.user.role === 'admin') {
    const dbUser = req.dbUser || await loadActiveUser(req.user.userId);
    if (
      dbUser &&
      dbUser.IsActive &&
      String(dbUser.Role).toLowerCase() === 'admin' &&
      dbUser.HasAdminPin &&
      req.user.pinVerified === true
    ) {
      req.dbUser = dbUser;
      return true;
    }
    return false;
  }

  const orderUid = Number(order.userId || order.UserId || 0);
  if (req.user && req.user.userId && orderUid > 0 && Number(req.user.userId) === orderUid) {
    return true;
  }

  const orderPhone = cleanPhoneDigits(order.phone || order.Phone || order.customer?.phone);
  const orderEmail = String(order.email || order.Email || order.customer?.email || '').trim().toLowerCase();

  const candidatePhones = [
    req.query?.phone,
    req.query?.verifyPhone,
    req.body?.phone,
    req.body?.verifyPhone,
    req.headers?.['x-order-phone'],
    extraQuery
  ].map(cleanPhoneDigits).filter(d => d.length >= 9);

  if (orderPhone && candidatePhones.includes(orderPhone)) {
    return true;
  }

  const candidateEmails = [
    req.query?.email,
    req.body?.email,
    extraQuery
  ].map(e => String(e || '').trim().toLowerCase()).filter(e => e.includes('@'));

  if (orderEmail && candidateEmails.includes(orderEmail)) {
    return true;
  }

  if (req.user && req.user.userId) {
    try {
      const uRes = await db.query('SELECT Email, Phone FROM Users WHERE UserId = @id', { id: Number(req.user.userId) });
      const uRow = uRes.recordset && uRes.recordset[0];
      if (uRow) {
        const uPhone = cleanPhoneDigits(uRow.Phone || uRow.phone);
        const uEmail = String(uRow.Email || uRow.email || '').trim().toLowerCase();
        if (orderPhone && uPhone && orderPhone === uPhone) return true;
        if (orderEmail && uEmail && orderEmail === uEmail) return true;
      }
    } catch (_) {}
  }

  return false;
}

async function sanitizeOrderForCaller(order, req, extraQuery = '') {
  if (!order) return null;
  const fullAllowed = await canViewFullOrderPII(order, req, extraQuery);
  return fullAllowed ? order : maskOrderPII(order);
}

async function assertCanModifyOrder(order, req) {
  if (req.user && req.user.role === 'admin') {
    await assertAdminPinIfAdmin(req);
    if (!order) throw notFound('Không tìm thấy đơn hàng');
    return true;
  }
  if (!order) throw notFound('Không tìm thấy đơn hàng');

  const orderUid = Number(order.userId || order.UserId || 0);
  if (orderUid > 0) {
    if (req.user && Number(req.user.userId) === orderUid) {
      return true;
    }
    throw forbidden('Bạn không có quyền thao tác trên đơn hàng của tài khoản khác');
  }

  // Đơn khách vãng lai (userId == null): Yêu cầu xác minh SĐT hoặc Email đặt hàng
  const isVerified = await canViewFullOrderPII(order, req);
  if (!isVerified) {
    throw forbidden('Vui lòng đăng nhập hoặc cung cấp đúng số điện thoại/email đặt hàng để xác minh quyền thao tác đơn hàng này');
  }
  return true;
}

// Bộ nhớ đệm Idempotency-Key cho POST /api/orders (chống bấm đúp / retry mạng lag tạo 2 đơn & trừ kho 2 lần)
// shortcut: in-memory Map per instance; upgrade to PostgreSQL/Redis table if multi-instance strict replay is needed
const ORDER_IDEMPOTENCY_TTL_MS = 10 * 60 * 1000;
const orderIdempotencyResults = new Map();
const orderIdempotencyInFlight = new Map();

function extractOrderIdempotencyKey(req) {
  const raw = String(req.headers['idempotency-key'] || req.body?.idempotencyKey || '').trim();
  if (!raw || !/^[A-Za-z0-9._:-]{8,128}$/.test(raw)) return '';
  const scope = (req.user && Number(req.user.userId || req.user.id) > 0)
    ? `u:${Number(req.user.userId || req.user.id)}`
    : 'guest';
  return `${scope}:${raw}`;
}

function pruneOrderIdempotencyCache() {
  if (orderIdempotencyResults.size < 300) return;
  const now = Date.now();
  for (const [k, entry] of orderIdempotencyResults.entries()) {
    if (now - entry.createdAt >= ORDER_IDEMPOTENCY_TTL_MS) {
      orderIdempotencyResults.delete(k);
    }
  }
}

// POST /api/orders — Tạo đơn hàng / đơn cọc (hỗ trợ chuẩn Idempotency-Key chống tạo trùng đơn)
router.post('/', optionalAuth, async (req, res, next) => {
  const idemKey = extractOrderIdempotencyKey(req);
  try {
    if (idemKey) {
      const cached = orderIdempotencyResults.get(idemKey);
      if (cached && (Date.now() - cached.createdAt) < ORDER_IDEMPOTENCY_TTL_MS) {
        res.setHeader('X-Idempotency-Replayed', 'true');
        return res.status(200).json({
          success: true,
          replayed: true,
          message: `Đơn hàng ${cached.order.orderCode} đã được tạo trước đó (Idempotency-Key)`,
          order: cached.order,
          data: cached.order
        });
      }
      if (orderIdempotencyInFlight.has(idemKey)) {
        const order = await orderIdempotencyInFlight.get(idemKey);
        res.setHeader('X-Idempotency-Replayed', 'true');
        return res.status(200).json({
          success: true,
          replayed: true,
          message: `Đơn hàng ${order.orderCode} đã được tạo thành công (Idempotency-Key)`,
          order,
          data: order
        });
      }
    }

    const createTask = (async () => {
      const order = await orderService.createOrder(req.body, req.user);
      aiChatService.invalidateStoreCache();
      return order;
    })();

    if (idemKey) orderIdempotencyInFlight.set(idemKey, createTask);
    let order;
    try {
      order = await createTask;
    } finally {
      if (idemKey) orderIdempotencyInFlight.delete(idemKey);
    }

    if (idemKey) {
      pruneOrderIdempotencyCache();
      orderIdempotencyResults.set(idemKey, { order, createdAt: Date.now() });
    }

    return res.status(201).json({
      success: true,
      message: `Tạo đơn hàng ${order.orderCode} thành công`,
      order,
      data: order
    });
  } catch (err) { next(err); }
});

// GET /api/orders — Tra cứu theo phone / code / userId
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const { code, phone, page, pageSize } = req.query;
    if (code) {
      const o = await orderService.getOrderByCodeOrId(String(code).trim().toUpperCase());
      if (!o) return ok(res, []);
      const safeOrder = await sanitizeOrderForCaller(o, req, phone || '');
      return ok(res, [safeOrder]);
    }
    if (phone) {
      if (!v.isVNPhone(phone)) throw badRequest('Số điện thoại tra cứu không hợp lệ');
      const r = await orderService.listOrders({ phone, page, pageSize });
      const safeItems = await Promise.all((r.items || []).map(item => sanitizeOrderForCaller(item, req, phone)));
      return ok(res, safeItems, 'OK', { meta: { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages } });
    }
    if (req.user) {
      if (req.user.role === 'admin') {
        await assertAdminPinIfAdmin(req);
        const r = await orderService.listOrders({ page, pageSize: pageSize || 20 });
        return ok(res, r.items, 'OK', { meta: { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages } });
      }
      const r = await orderService.listOrders({ userId: req.user.userId, page, pageSize });
      return ok(res, r.items, 'OK', { meta: { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages } });
    }
    return ok(res, [], 'OK', { meta: { total: 0, page: 1, pageSize: 20, totalPages: 1 } });
  } catch (err) { next(err); }
});

// GET /api/orders/my-orders — Trung tâm đơn hàng của khách (Bảo mật & Phân lập tuyệt đối theo tài khoản)
router.get('/my-orders', optionalAuth, async (req, res, next) => {
  try {
    const { phone, codes } = req.query;
    const codeList = codes ? String(codes).split(',').map(c => c.trim().toUpperCase()).filter(Boolean) : [];

    // 1. NẾU KHÁCH ĐÃ ĐĂNG NHẬP: Phân lập tuyệt đối theo UserId và Email xác thực của chính tài khoản đó
    // Tuyệt đối không dùng SĐT từ query string hoặc gộp đơn của UserId khác (tránh rò rỉ lịch sử đơn giữa các tài khoản)
    if (req.user && req.user.userId) {
      const authUid = Number(req.user.userId);
      let uEmail = '';
      let uPhone = '';
      try {
        const uInfo = await db.query('SELECT Email, Phone FROM Users WHERE UserId = @id', { id: authUid });
        if (uInfo.recordset && uInfo.recordset[0]) {
          uEmail = uInfo.recordset[0].Email || '';
          uPhone = uInfo.recordset[0].Phone || '';
        }
      } catch (_) {}

      const r = await orderService.listOrders({
        userId: authUid,
        userEmail: uEmail,
        codes: codeList,
        pageSize: 100
      });
      const strictlyOwnedItems = (r.items || []).filter(item => {
        const itemUid = Number(item.userId ?? item.UserId ?? 0);
        return itemUid === 0 || itemUid === authUid;
      });
      const safeItems = await Promise.all(strictlyOwnedItems.map(item => sanitizeOrderForCaller(item, req, uPhone)));
      let unreadSummary = { totalUnreadNotifications: 0, unreadByOrderId: {}, unreadByOrderCode: {} };
      try {
        unreadSummary = await notificationService.getUnreadCountsForCustomerOrders(authUid);
      } catch (_) {}
      const enrichedItems = safeItems.map(item => {
        const oid = Number(item.orderId || item.id || 0);
        const ocode = String(item.orderCode || item.code || '').toUpperCase();
        const cnt = Number(unreadSummary.unreadByOrderId[oid] ?? unreadSummary.unreadByOrderCode[ocode] ?? 0);
        return {
          ...item,
          unreadNotificationCount: cnt,
          hasUnreadUpdate: cnt > 0
        };
      });
      return ok(res, enrichedItems, 'OK', { totalUnreadNotifications: unreadSummary.totalUnreadNotifications });
    }

    // 2. NẾU LÀ KHÁCH VÃNG LAI (CHƯA ĐĂNG NHẬP): Chỉ tra cứu đơn khách vãng lai theo mã đơn trong phiên hiện tại
    if (codeList.length > 0 || (phone && v.isVNPhone(phone))) {
      const r = await orderService.listOrders({
        phone: phone && v.isVNPhone(phone) ? phone : undefined,
        codes: codeList,
        pageSize: 100
      });
      const guestItems = (r.items || []).filter(item => {
        const itemUid = Number(item.userId ?? item.UserId ?? 0);
        const itemCode = String(item.orderCode || item.OrderCode || item.code || '').toUpperCase();
        return itemUid === 0 || codeList.includes(itemCode);
      });
      const safeItems = await Promise.all(guestItems.map(item => sanitizeOrderForCaller(item, req, phone || '')));
      const enrichedGuestItems = safeItems.map(item => ({
        ...item,
        unreadNotificationCount: 0,
        hasUnreadUpdate: false
      }));
      return ok(res, enrichedGuestItems, 'OK', { totalUnreadNotifications: 0 });
    }

    // Mặc định trả về mảng rỗng [] nếu khách chưa có dữ liệu tra cứu
    return ok(res, [], 'OK', { totalUnreadNotifications: 0 });
  } catch (err) {
    console.error('[my-orders error]:', err.message);
    // Trả về mảng rỗng an toàn thay vì quăng lỗi 500 làm treo frontend
    return ok(res, [], 'OK', { totalUnreadNotifications: 0 });
  }
});

// GET /api/orders/my — Đơn hàng của user đang đăng nhập
router.get('/my', authenticate, async (req, res, next) => {
  try {
    const r = await orderService.listOrders({
      userId: req.user.userId,
      status: req.query.status,
      page: req.query.page,
      pageSize: req.query.pageSize
    });
    return ok(res, r.items, 'OK', { meta: { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages } });
  } catch (err) { next(err); }
});

// GET /api/orders/check-status/:code — Polling kiểm tra trạng thái đơn real-time & tự động kiểm tra PayOS API trực tiếp
router.get('/check-status/:code', optionalAuth, async (req, res, next) => {
  try {
    const q = decodeURIComponent(req.params.code).trim().toUpperCase();
    let o = await orderService.getOrderByCodeOrId(q, { skipAutoCancel: true });
    if (!o) throw notFound('Không tìm thấy đơn hàng');

    // Nếu đơn chưa thanh toán đủ, chủ động truy vấn trực tiếp PayOS API để khớp lệnh ngay lập tức
    // (Khắc phục triệt để lỗi khách chuyển tiền rồi nhưng webhook delay 2-5 phút)
    if (o.paymentStatus !== 'PAID' && o.paymentStatus !== 'PARTIALLY_PAID') {
      const oid = o.orderId || o.id || o.OrderId;
      try {
        const histRes = await db.query(`
          SELECT Note FROM OrderStatusHistory
          WHERE OrderId = @oid AND (Note LIKE '%PayOS #%' OR Note LIKE '%payos%')
          ORDER BY HistoryId DESC LIMIT 1
        `, { oid });

        if (histRes.recordset && histRes.recordset.length > 0) {
          const note = histRes.recordset[0].Note || '';
          const match = note.match(/PayOS\s*#?(\d+)/i);
          if (match && match[1]) {
            const payosCode = Number(match[1]);
            const pInfo = await payosWithTimeout(payos.getPaymentLinkInformation(payosCode), 5000);
            const fin = orderService.computeOrderFinancials(o);
            const expectedQrAmount = Math.max(1, Number(fin.qrTransferAmount || fin.productPayable || 0));
            const actualPaid = Number(pInfo?.amountPaid || (pInfo?.status === 'PAID' ? pInfo?.amount : 0) || 0);

            if (pInfo && pInfo.status === 'PAID' && actualPaid >= expectedQrAmount) {
              const isFullPaidNow = actualPaid >= Number(fin.productPayable || 0);
              const targetPaymentStatus = (fin.isPartialDeposit && !isFullPaidNow) ? 'PARTIALLY_PAID' : 'PAID';
              const formattedAmount = new Intl.NumberFormat('vi-VN').format(actualPaid);

              // Tự động khôi phục đơn nếu từng bị hủy oan sau 5p và cập nhật xác nhận thanh toán (kèm số tiền thực nhận)
              await orderService.updatePaymentStatus(oid, targetPaymentStatus, {
                paidAmount: actualPaid,
                note: `PayOS API: Đối soát VietQR thành công (${targetPaymentStatus}). Số tiền Shop nhận: ${formattedAmount}đ`
              });

              const updated = await orderService.getOrderByCodeOrId(oid, { skipAutoCancel: true });
              if (updated) {
                o = updated;
                if (updated.email || updated.customer?.email) {
                  mailService.sendOrderConfirmationEmail(updated).catch(() => {});
                }
              }
            }
          }
        }
      } catch (payosCheckErr) {
        // Bỏ qua lỗi nếu PayOS chưa nhận tiền hoặc link chưa sẵn sàng
      }
    }

    // SAU KHI ĐÃ ĐỐI CHIẾU LIVE VỚI PAYOS MÀ VẪN CHƯA THANH TOÁN & QUÁ 5 PHÚT -> KÍCH HOẠT TỰ HỦY & HOÀN KHO NGAY!
    if (
      String(o.status || '').toUpperCase() === 'PENDING' &&
      String(o.paymentStatus || 'UNPAID').toUpperCase() === 'UNPAID' &&
      ['VIETQR_PAYOS', 'PAYOS', 'BANK_TRANSFER', 'DEPOSIT'].includes(String(o.paymentMethod || '').toUpperCase())
    ) {
      const createdMs = new Date(o.createdAt || o.CreatedAt || Date.now()).getTime();
      if (Number.isFinite(createdMs) && Date.now() - createdMs >= 5 * 60 * 1000) {
        const refreshed = await orderService.getOrderByCodeOrId(q, { skipAutoCancel: false });
        if (refreshed) o = refreshed;
      }
    }

    const safeOrder = await sanitizeOrderForCaller(o, req);
    return ok(res, safeOrder);
  } catch (err) { next(err); }
});

// POST /api/orders/notify-transfer — Khách hàng xác nhận đã chuyển khoản MB Bank
router.post('/notify-transfer', optionalAuth, async (req, res, next) => {
  try {
    const { orderCode } = req.body;
    if (!orderCode) throw badRequest('Thiếu mã đơn hàng');
    const q = String(orderCode).trim().toUpperCase();
    const order = await orderService.getOrderByCodeOrId(q, { skipAutoCancel: true });
    if (!order) throw notFound('Không tìm thấy đơn hàng');
    await assertCanModifyOrder(order, req);

    const oid = order.id || order.orderId || order.OrderId;
    // Cập nhật thời gian gia hạn đơn
    await db.query(`UPDATE Orders SET UpdatedAt = NOW() WHERE OrderId = @oid`, { oid });
    await db.query(`
      INSERT INTO OrderStatusHistory (OrderId, FromStatus, ToStatus, Note, ChangedBy)
      VALUES (@oid, @st, @st, 'Khách hàng báo đã chuyển khoản thành công qua MB Bank (STK 87654321082007 - DO QUOC THINH). Chờ Admin check TK.', NULL)
    `, { oid, st: order.status });

    await notificationService.notifyTransferReported(order).catch(() => {});

    // Kích hoạt PayOS check tức thì (bắt buộc kiểm tra đủ số tiền thực nhận >= yêu cầu)
    try {
      const histRes = await db.query(`
        SELECT Note FROM OrderStatusHistory
        WHERE OrderId = @oid AND (Note LIKE '%PayOS #%' OR Note LIKE '%payos%')
        ORDER BY HistoryId DESC LIMIT 1
      `, { oid });
      if (histRes.recordset && histRes.recordset.length > 0) {
        const note = histRes.recordset[0].Note || '';
        const match = note.match(/PayOS\s*#?(\d+)/i);
        if (match && match[1]) {
          const payosCode = Number(match[1]);
          const pInfo = await payosWithTimeout(payos.getPaymentLinkInformation(payosCode), 5000);
          const fin = orderService.computeOrderFinancials(order);
          const expectedQrAmount = Math.max(1, Number(fin.qrTransferAmount || fin.productPayable || 0));
          const actualPaid = Number(pInfo?.amountPaid || (pInfo?.status === 'PAID' ? pInfo?.amount : 0) || 0);
          if (pInfo && pInfo.status === 'PAID' && actualPaid >= expectedQrAmount) {
            const isFullPaidNow = actualPaid >= Number(fin.productPayable || 0);
            const targetPaymentStatus = (fin.isPartialDeposit && !isFullPaidNow) ? 'PARTIALLY_PAID' : 'PAID';
            await orderService.updatePaymentStatus(oid, targetPaymentStatus, {
              paidAmount: actualPaid,
              note: `PayOS API (Khách báo CK): Khớp lệnh PayOS thành công (${targetPaymentStatus}). Số tiền: ${new Intl.NumberFormat('vi-VN').format(actualPaid)}đ`
            });
          }
        }
      }
    } catch (_) {}

    return ok(res, { orderCode: q, reported: true }, 'Đã gửi thông báo chuyển khoản thành công tới Admin!');
  } catch (err) { next(err); }
});

// GET /api/orders/track/:query — Tra cứu theo Mã đơn / SĐT / Mã vận đơn SPX
router.get('/track/:query', optionalAuth, async (req, res, next) => {
  try {
    const q = decodeURIComponent(req.params.query).trim();
    if (!q) throw badRequest('Vui lòng nhập thông tin tra cứu');
    const byCode = await orderService.getOrderByCodeOrId(q.toUpperCase());
    if (byCode) {
      const safeOrder = await sanitizeOrderForCaller(byCode, req, q);
      return ok(res, [safeOrder]);
    }
    const list = await orderService.listOrders({ q, pageSize: 20 });
    const safeItems = await Promise.all((list.items || []).map(item => sanitizeOrderForCaller(item, req, q)));
    return ok(res, safeItems);
  } catch (err) { next(err); }
});

// GET /api/orders/:code — Chi tiết đơn hàng theo mã (chặn IDOR khi Khách A xem đơn của Khách B)
router.get('/:code', optionalAuth, async (req, res, next) => {
  try {
    const o = await orderService.getOrderByCodeOrId(String(req.params.code).trim().toUpperCase());
    if (!o) throw notFound('Không tìm thấy đơn hàng với mã này');
    const orderUid = Number(o.userId || o.UserId || 0);
    if (orderUid > 0 && req.user && req.user.role !== 'admin' && Number(req.user.userId) !== orderUid) {
      throw forbidden('Bạn không có quyền xem chi tiết đơn hàng của tài khoản khác');
    }
    const safeOrder = await sanitizeOrderForCaller(o, req);
    return ok(res, safeOrder);
  } catch (err) { next(err); }
});

// PATCH /api/orders/:orderCode/items — Khách cập nhật số lượng sản phẩm trên đơn (chỉ PENDING & UNPAID)
router.patch('/:orderCode/items', authenticate, requireActiveUser, async (req, res, next) => {
  try {
    await assertAdminPinIfAdmin(req);
    const code = String(req.params.orderCode || '').trim().toUpperCase();
    const payload = (req.body && req.body.items !== undefined) ? req.body.items : req.body;
    const updated = await orderService.updateOrderItemQuantities(code, payload, {
      actorId: req.user.userId,
      isAdmin: req.user.role === 'admin'
    });
    aiChatService.invalidateStoreCache();
    if (req.user.role === 'admin') {
      await auditService.logAdminAction({
        req,
        adminUser: req.dbUser,
        action: 'UPDATE_ORDER_ITEMS',
        targetType: 'order',
        targetId: String(updated?.code || code),
        summary: `Cập nhật số lượng sản phẩm đơn #${updated?.code || code}`
      });
    }
    return ok(res, updated, 'Đã cập nhật số lượng và tính lại giá đơn hàng');
  } catch (err) { next(err); }
});

// PUT /api/orders/:code/cancel — Khách hủy đơn
router.put('/:code/cancel', optionalAuth, async (req, res, next) => {
  try {
    await assertAdminPinIfAdmin(req);
    const code = String(req.params.code).trim().toUpperCase();
    const o = await orderService.getOrderByCodeOrId(code);
    if (!o) throw notFound('Không tìm thấy đơn hàng');
    await assertCanModifyOrder(o, req);

    const rawReason = v.cleanStr(req.body.cancelReason || req.body.reason || 'Khách hàng chủ động hủy đơn', 400);
    const hasCustPrefix = /^khách(\s+hàng)?(\s+chủ\s+động)?(\s+hủy|\s+yêu\s+cầu)?/i.test(rawReason);
    const reason = hasCustPrefix
      ? rawReason
      : v.cleanStr(`Khách hàng hủy: ${rawReason}`, 500);
    const updated = await orderService.transitionOrderStatus(o.orderId || o.id, 'CANCELLED', {
      cancelReason: reason,
      actorId: req.user ? req.user.userId : null,
      isAdmin: req.user?.role === 'admin'
    });
    aiChatService.invalidateStoreCache();
    if (req.user?.role === 'admin') {
      await auditService.logAdminAction({
        req,
        adminUser: req.dbUser,
        action: 'CANCEL_ORDER',
        targetType: 'order',
        targetId: String(updated?.code || code),
        summary: `Hủy đơn #${updated?.code || code} (${reason})`
      });
    }
    return ok(res, updated, 'Đã hủy đơn hàng và hoàn tồn kho');
  } catch (err) { next(err); }
});

// PUT /api/orders/:code/confirm-received — Khách xác nhận đã nhận được hàng (chỉ cho phép khi đang SHIPPING)
router.put('/:code/confirm-received', optionalAuth, async (req, res, next) => {
  try {
    await assertAdminPinIfAdmin(req);
    const code = String(req.params.code).trim().toUpperCase();
    const o = await orderService.getOrderByCodeOrId(code);
    if (!o) throw notFound('Không tìm thấy đơn hàng');
    await assertCanModifyOrder(o, req);

    const curStatus = String(o.status || '').toUpperCase();
    if (curStatus === 'DELIVERED') {
      return ok(res, o, 'Đơn hàng đã được xác nhận giao thành công trước đó!');
    }
    if (curStatus !== 'SHIPPING') {
      throw badRequest('Chỉ có thể xác nhận đã nhận hàng khi kiện hàng đang được bưu tá vận chuyển (SHIPPING)!');
    }

    const oid = o.orderId || o.id || o.OrderId;
    const updated = await orderService.transitionOrderStatus(oid, 'DELIVERED', {
      note: 'Khách hàng xác nhận đã nhận kiện hàng nguyên seal',
      actorId: req.user ? req.user.userId : null,
      isAdmin: req.user?.role === 'admin'
    });
    aiChatService.invalidateStoreCache();
    if (req.user?.role === 'admin') {
      await auditService.logAdminAction({
        req,
        adminUser: req.dbUser,
        action: 'UPDATE_ORDER_STATUS',
        targetType: 'order',
        targetId: String(updated?.code || code),
        summary: `Xác nhận đã giao đơn #${updated?.code || code} (DELIVERED)`
      });
    }
    return ok(res, updated, 'Cảm ơn bạn đã xác nhận nhận hàng thành công!');
  } catch (err) { next(err); }
});

// PUT /api/orders/:code/shipping-info — Khách cập nhật địa chỉ nhận hàng
router.put('/:code/shipping-info', optionalAuth, async (req, res, next) => {
  try {
    const code = String(req.params.code).trim().toUpperCase();
    const o = await orderService.getOrderByCodeOrId(code);
    if (!o) throw notFound('Không tìm thấy đơn hàng');
    await assertCanModifyOrder(o, req);

    if (['SHIPPING', 'DELIVERED', 'CANCELLED'].includes(String(o.status).toUpperCase()) || (o.trackingCode && String(o.trackingCode).trim())) {
      throw badRequest('Đơn hàng đã bàn giao vận chuyển hoặc đã đóng, không thể thay đổi địa chỉ');
    }

    const oid = o.orderId || o.id || o.OrderId;
    const fullName = v.cleanStr(req.body.fullName, 100) || o.fullName;
    const phone = v.cleanStr(req.body.phone, 20) || o.phone;
    if (phone && !v.isVNPhone(phone)) {
      throw badRequest('Số điện thoại nhận hàng không hợp lệ');
    }

    const rawAddrTypeInput = req.body.addressType ?? req.body.address_type;
    if (rawAddrTypeInput !== undefined && rawAddrTypeInput !== null && String(rawAddrTypeInput).trim() !== '') {
      const low = String(rawAddrTypeInput).trim().toLowerCase();
      if (low !== 'old' && low !== 'new') {
        throw badRequest('Loại địa chỉ không hợp lệ (chỉ chấp nhận old hoặc new)');
      }
    }

    const hasStructuredInput = [
      'addressType', 'address_type',
      'provinceCode', 'province_code', 'provinceName', 'province_name',
      'districtCode', 'district_code', 'districtName', 'district_name',
      'wardCode', 'ward_code', 'wardName', 'ward_name',
      'streetDetail', 'street_detail'
    ].some(k => req.body[k] !== undefined);

    const nextAddrType = rawAddrTypeInput !== undefined
      ? (String(rawAddrTypeInput).trim().toLowerCase() === 'old' ? 'old' : 'new')
      : (String(o.addressType || 'new').trim().toLowerCase() === 'old' ? 'old' : 'new');
    const isOld = nextAddrType === 'old';

    const provinceCode = (req.body.provinceCode ?? req.body.province_code) !== undefined
      ? (v.cleanStr(req.body.provinceCode ?? req.body.province_code, 32) || null)
      : (o.provinceCode ?? null);
    const provinceName = (req.body.provinceName ?? req.body.province_name) !== undefined
      ? (v.cleanStr(req.body.provinceName ?? req.body.province_name, 150) || null)
      : (o.provinceName ?? null);
    const districtCode = !isOld
      ? null
      : ((req.body.districtCode ?? req.body.district_code) !== undefined
          ? (v.cleanStr(req.body.districtCode ?? req.body.district_code, 32) || null)
          : (o.districtCode ?? null));
    const districtName = !isOld
      ? null
      : ((req.body.districtName ?? req.body.district_name) !== undefined
          ? (v.cleanStr(req.body.districtName ?? req.body.district_name, 150) || null)
          : (o.districtName ?? null));
    const wardCode = (req.body.wardCode ?? req.body.ward_code) !== undefined
      ? (v.cleanStr(req.body.wardCode ?? req.body.ward_code, 32) || null)
      : (o.wardCode ?? null);
    const wardName = (req.body.wardName ?? req.body.ward_name) !== undefined
      ? (v.cleanStr(req.body.wardName ?? req.body.ward_name, 150) || null)
      : (o.wardName ?? null);
    const rawStreet = req.body.streetDetail ?? req.body.street_detail;
    const streetDetail = rawStreet !== undefined
      ? (rawStreet !== null ? (String(rawStreet).trim().slice(0, 500) || null) : null)
      : (o.streetDetail ?? null);

    const composedAddress = (streetDetail && wardName && provinceName)
      ? [streetDetail, wardName, isOld ? districtName : null, provinceName].filter(Boolean).join(', ').slice(0, 255)
      : '';
    const address = v.cleanStr(req.body.address, 255) || (hasStructuredInput && composedAddress ? composedAddress : o.address);
    const note = req.body.note !== undefined ? v.cleanStr(req.body.note, 500) : o.note;

    await db.query(`
      UPDATE Orders
      SET FullName = @fullName,
          Phone = @phone,
          Address = @address,
          address_type = @addressType,
          province_code = @provinceCode,
          province_name = @provinceName,
          district_code = @districtCode,
          district_name = @districtName,
          ward_code = @wardCode,
          ward_name = @wardName,
          street_detail = @streetDetail,
          Note = @note,
          UpdatedAt = NOW()
      WHERE OrderId = @oid
    `, {
      oid,
      fullName,
      phone,
      address,
      addressType: nextAddrType,
      provinceCode,
      provinceName,
      districtCode,
      districtName,
      wardCode,
      wardName,
      streetDetail,
      note
    });

    const updated = await orderService.getOrderByCodeOrId(oid);
    return ok(res, updated, 'Đã cập nhật thông tin nhận hàng thành công!');
  } catch (err) { next(err); }
});

// POST /api/orders/upload-receipt & POST /api/orders/:code/receipt — Khách gửi biên lai chuyển khoản
async function handleUploadReceipt(req, res, next) {
  try {
    const code = String(req.params.code || req.body.orderCode || '').trim().toUpperCase();
    if (!code) throw badRequest('Thiếu mã đơn hàng');
    const receiptImage = v.cleanStr(req.body.receiptImage, 500);
    if (!receiptImage) throw badRequest('Thiếu đường dẫn ảnh hoặc mã giao dịch biên lai');

    const o = await orderService.getOrderByCodeOrId(code);
    if (!o) throw notFound('Không tìm thấy đơn hàng');
    await assertCanModifyOrder(o, req);

    const oid = o.orderId || o.id || o.OrderId;
    await db.query(
      'UPDATE Orders SET ReceiptImage = @img, UpdatedAt = NOW() WHERE OrderId = @id',
      { img: receiptImage, id: oid }
    );
    const updated = await orderService.getOrderByCodeOrId(oid);
    return ok(res, updated, 'Đã gửi biên lai chuyển khoản, cửa hàng sẽ xác nhận sớm');
  } catch (err) { next(err); }
}

router.post('/upload-receipt', optionalAuth, handleUploadReceipt);
router.post('/:code/receipt', optionalAuth, handleUploadReceipt);

// =====================================================================
// 1. TẠO LINK THANH TOÁN PAYOS VIETQR (TÁCH BẠCH TIỀN HÀNG SHOP & PHÍ SHIP SPX)
// =====================================================================
async function buildPayosPaymentForOrder(order, { clientOrigin = 'https://projectnhom2.vercel.app', payRemaining = false, forceNew = false } = {}) {
  if (!order) throw notFound('Không tìm thấy đơn hàng với mã này');
  const code = String(order.orderCode || order.code || '').trim().toUpperCase();
  const curStatus = String(order.status || '').toUpperCase();
  if (curStatus === 'CANCELLED') {
    throw badRequest('Đơn hàng đã hủy, không thể tạo mã thanh toán VietQR');
  }

  const fin = orderService.computeOrderFinancials(order);
  const payMethod = String(order.paymentMethod || '').toUpperCase();
  const payStatus = String(order.paymentStatus || 'UNPAID').toUpperCase();

  if (payStatus === 'PAID') {
    throw conflict('Đơn hàng này đã thanh toán đủ 100% tiền hàng cho Shop');
  }
  if (payStatus === 'PARTIALLY_PAID' && !payRemaining) {
    throw conflict('Đơn hàng đã đặt cọc 30% thành công. Phần tiền hàng còn lại sẽ thanh toán khi nhận xe.');
  }

  const amountToPay = (payStatus === 'PARTIALLY_PAID' && payRemaining)
    ? Math.round(Number(fin.remainingProductAmount || 0))
    : Math.round(Number(fin.qrTransferAmount > 0 ? fin.qrTransferAmount : fin.productPayable));

  if (amountToPay <= 0) {
    throw badRequest('Số tiền thanh toán không hợp lệ');
  }

  // Đồng bộ thời hạn link PayOS chính xác 5 phút kể từ lúc tạo đơn (hoặc 15 phút nếu thanh toán nốt phần còn lại sau cọc)
  const isPayingRemaining = payStatus === 'PARTIALLY_PAID' && payRemaining;
  const orderCreatedMs = new Date(order.createdAt || order.CreatedAt || Date.now()).getTime();
  const expiresAtMs = isPayingRemaining
    ? (Date.now() + 15 * 60 * 1000)
    : ((Number.isFinite(orderCreatedMs) ? orderCreatedMs : Date.now()) + 5 * 60 * 1000);

  if (!isPayingRemaining && curStatus === 'PENDING' && payStatus === 'UNPAID' && Date.now() >= expiresAtMs - 5000) {
    throw badRequest('Đơn hàng đã quá thời hạn thanh toán 5 phút và sẽ tự động hủy.');
  }

  const roundedAmount = Math.round(amountToPay);
  const cacheKey = `${code}_${roundedAmount}`;
  const cachedEntry = !forceNew ? payosLinkMemoryCache.get(cacheKey) : null;
  if (
    cachedEntry &&
    (Date.now() - cachedEntry.cachedAt) < PAYOS_LINK_CACHE_TTL_MS &&
    (!cachedEntry.payload?.expiresAt || Date.now() < cachedEntry.payload.expiresAt - 10000)
  ) {
    return { ...cachedEntry.payload, fromCache: true };
  }

  const cleanDesc = (code.startsWith('MGT') ? code : `MGT ${code}`).replace(/[^a-zA-Z0-9\s-]/g, '').slice(0, 25);

  if (payosLinkInFlight.has(cacheKey)) {
    return payosLinkInFlight.get(cacheKey);
  }

  const buildTask = (async () => {
    const baseId = Number(order.orderId || order.id || order.OrderId || 1);
    const payosOrderCode = Number(`${baseId}${Math.floor(1000 + Math.random() * 9000)}`.slice(0, 15));
    const safeOrigin = String(clientOrigin || 'https://projectnhom2.vercel.app').replace(/\/+$/, '');
    const expiredAtUnix = Math.max(Math.floor(Date.now() / 1000) + 60, Math.floor(expiresAtMs / 1000));

    const paymentData = {
      orderCode: payosOrderCode,
      amount: roundedAmount,
      description: cleanDesc,
      expiredAt: expiredAtUnix,
      returnUrl: `${safeOrigin}/?payment=success&code=${code}`,
      cancelUrl: `${safeOrigin}/?payment=cancel&code=${code}`
    };

    const hasPayosCreds = Boolean(process.env.PAYOS_CLIENT_ID && process.env.PAYOS_API_KEY && process.env.PAYOS_CHECKSUM_KEY);
    if (hasPayosCreds) {
      try {
        const paymentLink = await payosWithTimeout(payos.createPaymentLink(paymentData), 7500);
        const oid = order.orderId || order.id || order.OrderId;
        db.query(`
          UPDATE Orders
          SET PaymentMethod = CASE WHEN PaymentMethod = 'DEPOSIT' THEN 'DEPOSIT' ELSE 'VIETQR_PAYOS' END
          WHERE OrderId = @oid AND (PaymentMethod IS NULL OR PaymentMethod = 'BANK_TRANSFER' OR PaymentMethod = 'COD')
        `, { oid }).catch(() => {});

        db.query(`
          INSERT INTO OrderStatusHistory (OrderId, FromStatus, ToStatus, Note)
          VALUES (@oid, @st, @st, 'Khởi tạo link thanh toán VietQR PayOS #' || @pCode || ' (' || @amt || 'đ)')
        `, { oid, st: order.status || 'PENDING', pCode: payosOrderCode, amt: roundedAmount }).catch(() => {});

        const payload = {
          checkoutUrl: paymentLink.checkoutUrl,
          qrCode: paymentLink.qrCode,
          accountNumber: paymentLink.accountNumber,
          accountName: paymentLink.accountName,
          bin: paymentLink.bin,
          paymentLinkId: paymentLink.paymentLinkId,
          orderCode: code,
          payosOrderCode,
          amount: roundedAmount,
          productPayable: fin.productPayable,
          depositAmount: fin.depositAmount,
          remainingProductAmount: fin.remainingProductAmount,
          shippingFee: fin.shippingFee,
          payableOnDelivery: fin.payableOnDelivery,
          isPartialDeposit: fin.isPartialDeposit,
          expiresAt: expiresAtMs
        };
        payosLinkMemoryCache.set(cacheKey, { payload, cachedAt: Date.now() });
        return payload;
      } catch (payosErr) {
        console.warn('[PayOS createPaymentLink Fallback]:', payosErr.message);
      }
    }

    const fallbackAcc = '87654321082007';
    const fallbackName = 'DO QUOC THINH';
    const fallbackBin = '970422';
    return {
      checkoutUrl: null,
      qrCode: `https://img.vietqr.io/image/${fallbackBin}-${fallbackAcc}-compact2.png?amount=${roundedAmount}&addInfo=${encodeURIComponent(cleanDesc)}&accountName=${encodeURIComponent(fallbackName)}`,
      accountNumber: fallbackAcc,
      accountName: fallbackName,
      bin: fallbackBin,
      paymentLinkId: null,
      orderCode: code,
      payosOrderCode: null,
      amount: roundedAmount,
      productPayable: fin.productPayable,
      depositAmount: fin.depositAmount,
      remainingProductAmount: fin.remainingProductAmount,
      shippingFee: fin.shippingFee,
      payableOnDelivery: fin.payableOnDelivery,
      isPartialDeposit: fin.isPartialDeposit,
      expiresAt: expiresAtMs,
      isFallbackBankQr: true
    };
  })();

  payosLinkInFlight.set(cacheKey, buildTask);
  try {
    return await buildTask;
  } finally {
    payosLinkInFlight.delete(cacheKey);
  }
}
orderService.registerPayosLinkBuilder(buildPayosPaymentForOrder);

router.post('/:code/payos-link', optionalAuth, async (req, res, next) => {
  try {
    const code = String(req.params.code).trim().toUpperCase();
    const order = await orderService.getOrderByCodeOrId(code);
    if (!order) throw notFound('Không tìm thấy đơn hàng với mã này');

    const payMethod = String(order.paymentMethod || '').toUpperCase();
    if (payMethod === 'COD' && !(req.body && req.body.switchToTransfer === true)) {
      throw badRequest('Đơn hàng Ship COD thanh toán trực tiếp cho bưu tá SPX khi nhận xe, không cần quét mã VietQR');
    }

    let clientOrigin = process.env.PUBLIC_APP_URL || 'https://projectnhom2.vercel.app';
    try {
      if (req.headers.origin) {
        clientOrigin = req.headers.origin;
      } else if (req.headers.referer) {
        clientOrigin = new URL(req.headers.referer).origin;
      }
    } catch (_) {}

    const payload = await buildPayosPaymentForOrder(order, {
      clientOrigin,
      payRemaining: Boolean(req.body?.payRemaining === true || req.query?.payRemaining === '1'),
      forceNew: Boolean(req.body?.forceNew === true || req.query?.forceNew === '1')
    });

    return ok(res, payload, payload.isFallbackBankQr
      ? 'Đã tạo mã VietQR thanh toán tức thì'
      : 'Khởi tạo cổng thanh toán PayOS VietQR thành công');
  } catch (err) {
    console.error('[PayOS createPaymentLink Error]:', err.message);
    next(err);
  }
});

// =====================================================================
// 2. WEBHOOK NHẬN TIỀN TỰ ĐỘNG TỪ PAYOS (CHỐNG GIẢ MẠO CHỮ KÝ & KIỂM TRA ĐỦ TIỀN)
// =====================================================================
router.post('/payos-webhook', async (req, res) => {
  try {
    // 1. Xác thực chữ ký Webhook PayOS bắt buộc
    let webhookData = null;
    try {
      webhookData = payos.verifyPaymentWebhookData(req.body);
    } catch (verifyErr) {
      console.log('[PayOS Ping/Verify Event]:', verifyErr.message);
      const rawData = req.body?.data;
      const rawOrderCode = rawData?.orderCode;
      const isPayosDashboardPing =
        !rawData ||
        Number(rawOrderCode) === 123 ||
        String(rawData?.description || '').toUpperCase() === 'VQRIO123';

      if (isPayosDashboardPing) {
        return res.status(200).json({ success: true, message: 'Webhook ping acknowledged' });
      }

      // Từ chối rõ ràng 401 mọi payload giao dịch sai/thiếu chữ ký để chặn giả mạo Webhook PayOS
      return res.status(401).json({
        success: false,
        code: 'INVALID_WEBHOOK_SIGNATURE',
        message: 'Chữ ký Webhook PayOS không hợp lệ — yêu cầu bị từ chối!'
      });
    }

    const payload = webhookData;
    const isSuccess = payload && (payload.code === '00' || payload.status === 'PAID' || req.body?.code === '00');

    if (isSuccess && payload) {
      const desc = String(payload.description || '').toUpperCase();
      let order = null;

      // 1. Tìm theo định dạng chuẩn MGT-YYYYMMDD-XXXX hoặc MGT YYYYMMDD XXXX hoặc MGT20261107XXXX
      const m1 = desc.match(/MGT[\s-_]*([0-9]{8})[\s-_]*([0-9A-Z]{3,8})/i);
      if (m1) {
        const extractedCode = `MGT-${m1[1]}-${m1[2]}`;
        order = await orderService.getOrderByCodeOrId(extractedCode, { skipAutoCancel: true });
      }
      if (!order) {
        const m2 = desc.match(/MGT[\s-_]*([0-9A-Z-_]{6,20})/i);
        if (m2) {
          order = await orderService.getOrderByCodeOrId(m2[0].replace(/\s+/g, ''), { skipAutoCancel: true });
        }
      }

      // 2. Double-check: Tìm theo payosOrderCode được lưu trong OrderStatusHistory nếu ngân hàng cắt nội dung
      if (!order && payload.orderCode) {
        try {
          const findByPayos = await db.query(`
            SELECT OrderId FROM OrderStatusHistory
            WHERE Note LIKE '%PayOS #' || @pCode || '%'
            ORDER BY HistoryId DESC LIMIT 1
          `, { pCode: String(payload.orderCode) });
          if (findByPayos.recordset.length > 0) {
            order = await orderService.getOrderByCodeOrId(findByPayos.recordset[0].OrderId || findByPayos.recordset[0].orderid, { skipAutoCancel: true });
          }
        } catch (_) {}
      }

      // 3. Khớp lệnh và cập nhật thanh toán an toàn (kể cả khi đơn từng bị hủy oan sau 5p)
      if (order && String(order.paymentStatus || '').toUpperCase() !== 'PAID') {
        const oid = order.orderId || order.id || order.OrderId;
        const fin = orderService.computeOrderFinancials(order);
        const paidAmount = Number(payload.amount || 0);
        const expectedMin = Math.max(1, Number(fin.qrTransferAmount || fin.productPayable || 0));

        if (paidAmount < expectedMin) {
          await db.query(`
            INSERT INTO OrderStatusHistory (OrderId, FromStatus, ToStatus, Note)
            VALUES (@oid, @from, @from, 'Cảnh báo PayOS: Số tiền nhận (' || @paid || 'đ) thấp hơn mức yêu cầu (' || @req || 'đ). Chờ Admin đối soát thủ công.')
          `, {
            oid,
            from: order.status || 'PENDING',
            paid: new Intl.NumberFormat('vi-VN').format(paidAmount),
            req: new Intl.NumberFormat('vi-VN').format(expectedMin)
          }).catch(() => {});
        } else {
          const isFullPaidNow = paidAmount >= Number(fin.productPayable || 0);
          const targetPaymentStatus = (fin.isPartialDeposit && !isFullPaidNow) ? 'PARTIALLY_PAID' : 'PAID';
          const formattedAmount = new Intl.NumberFormat('vi-VN').format(paidAmount);

          // Tự động khôi phục đơn nếu từng bị CANCELLED, trừ lại kho và đổi Status = CONFIRMED (kèm số tiền thực nhận)
          await orderService.updatePaymentStatus(oid, targetPaymentStatus, {
            paidAmount,
            note: `PayOS Webhook: Đối soát VietQR tự động thành công (${targetPaymentStatus}). Số tiền Shop nhận: ${formattedAmount}đ`
          });

          console.log(`✅ [PayOS Webhook] Đơn hàng ${order.orderCode} đã được đối soát tự động (${targetPaymentStatus} - ${formattedAmount}đ)!`);

          const updatedOrder = await orderService.getOrderByCodeOrId(oid, { skipAutoCancel: true });
          if (updatedOrder && (updatedOrder.email || updatedOrder.customer?.email)) {
            mailService.sendOrderConfirmationEmail(updatedOrder).catch(err => {
              console.warn('[MailService] Lỗi gửi email xác nhận PayOS:', err.message);
            });
          }
        }
      }
    }

    // Luôn trả về HTTP 200 để PayOS xác nhận Webhook hoạt động bình thường
    return res.status(200).json({ success: true, message: 'Webhook processed successfully' });
  } catch (err) {
    console.error('[PayOS Webhook Handler Error]:', err.message);
    return res.status(200).json({ success: true, message: 'Webhook received with warning' });
  }
});

router.invalidatePayosCacheForOrder = invalidatePayosCacheForOrder;
module.exports = router;