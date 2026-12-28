/**
 * ADMIN API ROUTES - QUẢN TRỊ TOÀN DIỆN MINI GT STORE (SUPABASE POSTGRESQL)
 */
const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs');
const db = require('../config/db');
const productService = require('../services/productService');
const orderService = require('../services/orderService');
const settingsService = require('../services/settingsService');
const adService = require('../services/adService');
const analyticsService = require('../services/analyticsService');
const couponService = require('../services/couponService');
const aiChatService = require('../services/aiChatService');
const aiAgentService = require('../services/aiAgentService');
const notificationService = require('../services/notificationService');
const mailService = require('../services/mailService');
const auditService = require('../services/auditService');
const trackingService = require('../services/trackingService');
const loyaltyService = require('../services/loyaltyService');
const {
  SUPER_ADMIN_EMAILS,
  isFixedSuperAdminEmail,
  isSuperAdmin,
  signToken,
  authenticate,
  requireAdmin,
  requirePinVerified,
  requireSuperAdmin
} = require('../middleware/auth');
const { ok, created, badRequest, notFound, conflict, forbidden } = require('../utils/http');
const v = require('../utils/validators');

// Tất cả route admin đều yêu cầu quyền admin
router.use(authenticate, requireAdmin);

function buildSanitizedAuthUser(rawUser, dbUser, { pinVerified = false } = {}) {
  const email = String(dbUser?.Email ?? rawUser?.Email ?? rawUser?.email ?? '').trim();
  const role = String(dbUser?.Role ?? rawUser?.Role ?? rawUser?.role ?? 'admin').trim().toLowerCase();
  const superAdmin = isSuperAdmin({ Email: email, Role: role });
  const fixedSuperAdmin = isFixedSuperAdminEmail(email);
  const userId = Number(dbUser?.UserId ?? rawUser?.UserId ?? rawUser?.userid);

  return {
    id: userId,
    userId,
    UserId: userId,
    fullName: dbUser?.FullName ?? rawUser?.FullName ?? rawUser?.fullname ?? '',
    FullName: dbUser?.FullName ?? rawUser?.FullName ?? rawUser?.fullname ?? '',
    email,
    Email: email,
    avatarUrl: dbUser?.AvatarUrl ?? rawUser?.AvatarUrl ?? rawUser?.avatarurl ?? 'image/anh-clone.jpg',
    AvatarUrl: dbUser?.AvatarUrl ?? rawUser?.AvatarUrl ?? rawUser?.avatarurl ?? 'image/anh-clone.jpg',
    phone: dbUser?.Phone ?? rawUser?.Phone ?? rawUser?.phone ?? '',
    Phone: dbUser?.Phone ?? rawUser?.Phone ?? rawUser?.phone ?? '',
    address: dbUser?.Address ?? rawUser?.Address ?? rawUser?.address ?? '',
    Address: dbUser?.Address ?? rawUser?.Address ?? rawUser?.address ?? '',
    role,
    Role: role,
    is_super_admin: superAdmin,
    isSuperAdmin: superAdmin,
    isFixedSuperAdmin: fixedSuperAdmin,
    pin_verified: role === 'admin' ? Boolean(pinVerified) : false,
    pinVerified: role === 'admin' ? Boolean(pinVerified) : false,
    hasPin: Boolean(rawUser?.admin_pin_hash ?? rawUser?.AdminPinHash ?? dbUser?.HasAdminPin),
    notes: rawUser?.admin_notes ?? rawUser?.AdminNotes ?? dbUser?.AdminNotes ?? '',
    authProvider: dbUser?.AuthProvider ?? rawUser?.AuthProvider ?? rawUser?.authprovider ?? 'local',
    AuthProvider: dbUser?.AuthProvider ?? rawUser?.AuthProvider ?? rawUser?.authprovider ?? 'local',
    isActive: Boolean(dbUser?.IsActive ?? rawUser?.IsActive ?? rawUser?.isactive ?? true),
    createdAt: dbUser?.CreatedAt ?? rawUser?.CreatedAt ?? rawUser?.createdat ?? null
  };
}

// =====================================================================
// 0. XÁC THỰC MÃ PIN 6 SỐ (MOUNT TRƯỚC requirePinVerified)
// =====================================================================
router.post('/verify-pin', async (req, res, next) => {
  try {
    const pin = String(req.body?.pin ?? '').trim();
    if (!/^\d{6}$/.test(pin)) {
      return res.status(400).json({
        success: false,
        error: 'Mã PIN phải gồm đúng 6 chữ số.',
        message: 'Mã PIN phải gồm đúng 6 chữ số.',
        code: 'INVALID_PIN_FORMAT',
        data: null
      });
    }

    const uid = Number(req.dbUser?.UserId ?? req.user?.userId);
    const uRes = await db.query(`
      SELECT UserId, FullName, Email, Role, IsActive, AvatarUrl, Phone, Address, AuthProvider,
             admin_pin_hash, pin_failed_attempts, pin_locked_until, admin_notes, is_super_admin, CreatedAt
      FROM Users
      WHERE UserId = @uid
      LIMIT 1
    `, { uid });

    const rawUser = uRes.recordset && uRes.recordset[0];
    if (!rawUser) {
      return res.status(401).json({
        success: false,
        error: 'Tài khoản quản trị không tồn tại.',
        message: 'Tài khoản quản trị không tồn tại.',
        code: 'USER_NOT_FOUND',
        data: null
      });
    }

    const pinLockedUntil = rawUser.pin_locked_until ?? rawUser.PinLockedUntil ?? null;
    if (pinLockedUntil) {
      const lockedMs = new Date(pinLockedUntil).getTime();
      if (Number.isFinite(lockedMs) && lockedMs > Date.now()) {
        const remainingSeconds = Math.max(1, Math.ceil((lockedMs - Date.now()) / 1000));
        const remainingMinutes = Math.max(1, Math.ceil(remainingSeconds / 60));
        await auditService.logAdminAction({
          req,
          adminUser: req.dbUser,
          action: 'VERIFY_PIN_FAIL',
          targetType: 'user',
          targetId: String(uid),
          summary: `Xác thực PIN thất bại — tài khoản đang tạm khóa (${remainingSeconds}s còn lại)`
        });
        const lockMsg = `Tài khoản tạm khóa xác thực PIN trong ${remainingMinutes} phút do nhập sai quá 5 lần.`;
        return res.status(423).json({
          success: false,
          error: lockMsg,
          message: lockMsg,
          code: 'PIN_LOCKED',
          lockedUntil: pinLockedUntil,
          remainingSeconds,
          data: null
        });
      }
    }

    const adminPinHash = rawUser.admin_pin_hash ?? rawUser.AdminPinHash ?? null;
    if (!adminPinHash) {
      const notSetMsg = 'Tài khoản chưa được thiết lập mã PIN. Vui lòng liên hệ Super Admin.';
      return res.status(403).json({
        success: false,
        error: notSetMsg,
        message: notSetMsg,
        code: 'PIN_NOT_SET',
        data: null
      });
    }

    const matched = await bcrypt.compare(pin, adminPinHash);
    if (!matched) {
      const failRes = await db.query(`
        UPDATE Users
        SET pin_failed_attempts = COALESCE(pin_failed_attempts, 0) + 1,
            pin_locked_until = CASE
              WHEN COALESCE(pin_failed_attempts, 0) + 1 >= 5 THEN NOW() + INTERVAL '15 minutes'
              WHEN pin_locked_until IS NOT NULL AND pin_locked_until > NOW() THEN pin_locked_until
              ELSE NULL
            END
        WHERE UserId = @uid
        RETURNING pin_failed_attempts, pin_locked_until
      `, { uid });

      const updatedRow = (failRes.recordset && failRes.recordset[0]) || {};
      const nextAttempts = Number(updatedRow.pin_failed_attempts ?? updatedRow.PinFailedAttempts ?? 1);
      const nextLockedUntil = updatedRow.pin_locked_until ?? updatedRow.PinLockedUntil ?? null;
      const isLockedNow = nextAttempts >= 5 || (nextLockedUntil && new Date(nextLockedUntil).getTime() > Date.now());
      const remainingAttempts = Math.max(0, 5 - nextAttempts);

      await auditService.logAdminAction({
        req,
        adminUser: req.dbUser,
        action: 'VERIFY_PIN_FAIL',
        targetType: 'user',
        targetId: String(uid),
        summary: isLockedNow
          ? `Nhập sai mã PIN (${nextAttempts}/5) — khóa xác thực PIN 15 phút`
          : `Nhập sai mã PIN (${nextAttempts}/5)`
      });

      const failMsg = isLockedNow
        ? 'Bạn đã nhập sai mã PIN 5 lần liên tiếp. Tài khoản tạm khóa xác thực PIN trong 15 phút.'
        : `Mã PIN không chính xác (sai ${nextAttempts}/5 lần, còn ${remainingAttempts} lần thử).`;

      return res.status(isLockedNow ? 423 : 401).json({
        success: false,
        error: failMsg,
        message: failMsg,
        code: isLockedNow ? 'PIN_LOCKED' : 'INVALID_PIN',
        failedAttempts: nextAttempts,
        remainingAttempts,
        lockedUntil: isLockedNow ? nextLockedUntil : null,
        ...(isLockedNow ? { remainingSeconds: 15 * 60 } : {}),
        data: null
      });
    }

    await db.query(`
      UPDATE Users
      SET pin_failed_attempts = 0,
          pin_locked_until = NULL
      WHERE UserId = @uid
    `, { uid });

    const token = signToken(req.dbUser, { pinVerified: true });
    const cleanUser = buildSanitizedAuthUser(rawUser, req.dbUser, { pinVerified: true });

    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'VERIFY_PIN_SUCCESS',
      targetType: 'auth',
      targetId: String(uid),
      summary: `Xác thực mã PIN 6 số thành công (${req.dbUser.Email})`
    });

    return res.status(200).json({
      success: true,
      message: 'Xác thực mã PIN thành công!',
      token,
      pin_verified: true,
      user: cleanUser,
      data: {
        token,
        pin_verified: true,
        user: cleanUser
      }
    });
  } catch (err) {
    next(err);
  }
});

// Mọi endpoint quản trị phía sau đều bắt buộc đã xác thực PIN 6 số
router.use(requirePinVerified);

function stripMonetaryFieldsFromOrder(ord) {
  if (!ord || typeof ord !== 'object') return ord;
  const copy = { ...ord };
  const monetaryKeys = [
    'total', 'totalAmount', 'subtotal', 'protectorFee', 'discount', 'discountAmount',
    'productPayable', 'shippingFee', 'depositAmount', 'qrTransferAmount',
    'paidToShopAmount', 'remainingProductAmount', 'shippingPayableOnDelivery',
    'payableOnDelivery', 'codAmount', 'spxCodForShop', 'userTotalSpent'
  ];
  for (const key of monetaryKeys) {
    delete copy[key];
  }
  if (copy.customer && typeof copy.customer === 'object') {
    copy.customer = { ...copy.customer };
    delete copy.customer.userTotalSpent;
  }
  if (Array.isArray(copy.items)) {
    const itemMonetaryKeys = [
      'unitPrice', 'UnitPrice', 'lineTotal', 'LineTotal',
      'originalUnitPrice', 'OriginalUnitPrice', 'originalLineTotal', 'OriginalLineTotal',
      'price', 'Price', 'discount', 'Discount', 'total', 'Total'
    ];
    copy.items = copy.items.map((item) => {
      if (!item || typeof item !== 'object') return item;
      const itemCopy = { ...item };
      for (const key of itemMonetaryKeys) {
        delete itemCopy[key];
      }
      return itemCopy;
    });
  }
  return copy;
}

// =====================================================================
// 1. DASHBOARD & THỐNG KÊ (REAL-TIME METRICS + SUPER ADMIN ANALYTICS)
// =====================================================================
router.get(['/stats', '/dashboard', '/analytics'], async (req, res, next) => {
  try {
    const superAdmin = isSuperAdmin(req.dbUser);
    const [analytics, sla] = await Promise.all([
      analyticsService.getAnalyticsData({
        query: req.query,
        isSuperAdmin: superAdmin,
        stripMonetaryOrderFn: stripMonetaryFieldsFromOrder
      }),
      orderService.getOrdersSlaSummary().catch(() => null)
    ]);
    return ok(res, { ...analytics, sla }, 'Lấy dữ liệu thống kê thành công');
  } catch (err) {
    next(err);
  }
});

router.get('/analytics/export', requireSuperAdmin, async (req, res, next) => {
  try {
    const { csv, filename, rangeMeta, rowCount } = await analyticsService.exportAnalyticsCsv({
      query: req.query
    });
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'EXPORT_ANALYTICS',
      targetType: 'analytics',
      targetId: `${rangeMeta.range}:${rangeMeta.startDate}..${rangeMeta.endDate}`,
      summary: `Xuất báo cáo thống kê CSV (${rangeMeta.range}: ${rangeMeta.startDate} -> ${rangeMeta.endDate}, ${rowCount} đơn)`
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(csv);
  } catch (err) {
    next(err);
  }
});

router.get(['/revenue', '/reports/revenue', '/financial-report'], requireSuperAdmin, async (req, res, next) => {
  try {
    const revRes = await db.query(`
      SELECT
        COUNT(*) AS "totalOrders",
        COALESCE(SUM(CASE WHEN PaymentStatus = 'PAID' THEN Total
                          WHEN PaymentStatus = 'PARTIALLY_PAID' THEN DepositAmount
                          ELSE 0 END), 0) AS "totalRevenue",
        COALESCE(SUM(CASE WHEN UPPER(COALESCE(Status, '')) <> 'CANCELLED'
                           AND UPPER(COALESCE(PaymentStatus, '')) <> 'REFUNDED'
                          THEN Total ELSE 0 END), 0) AS "grossOrderRevenue",
        COALESCE(SUM(CASE WHEN PaymentStatus = 'PARTIALLY_PAID' THEN DepositAmount ELSE 0 END), 0) AS "totalDeposits"
      FROM Orders
    `);
    const monthlyRes = await db.query(`
      SELECT
        TO_CHAR(DATE_TRUNC('month', CreatedAt AT TIME ZONE 'Asia/Ho_Chi_Minh'), 'MM/YYYY') AS label,
        COALESCE(SUM(CASE WHEN PaymentStatus = 'PAID' THEN Total
                          WHEN PaymentStatus = 'PARTIALLY_PAID' THEN DepositAmount
                          ELSE 0 END), 0) AS revenue,
        COUNT(*)::int AS orders
      FROM Orders
      GROUP BY DATE_TRUNC('month', CreatedAt AT TIME ZONE 'Asia/Ho_Chi_Minh')
      ORDER BY DATE_TRUNC('month', CreatedAt AT TIME ZONE 'Asia/Ho_Chi_Minh') DESC
      LIMIT 12
    `);
    const row = revRes.recordset?.[0] || {};
    return ok(res, {
      totalRevenue: Number(row.totalRevenue ?? row.totalrevenue ?? 0),
      grossOrderRevenue: Number(row.grossOrderRevenue ?? row.grossorderrevenue ?? 0),
      totalDeposits: Number(row.totalDeposits ?? row.totaldeposits ?? 0),
      totalOrders: Number(row.totalOrders ?? row.totalorders ?? 0),
      monthlyRevenue: (monthlyRes.recordset || []).reverse()
    }, 'Lấy báo cáo doanh thu thành công');
  } catch (err) {
    next(err);
  }
});

// =====================================================================
// 2. QUẢN LÝ DANH MỤC & SẢN PHẨM (CATEGORIES & PRODUCTS CRUD)
// =====================================================================

router.get('/categories', async (req, res, next) => {
  try {
    const categories = await productService.listCategories();
    return ok(res, categories, 'Lấy danh mục sản phẩm thành công');
  } catch (error) {
    next(error);
  }
});

router.post('/categories', async (req, res, next) => {
  try {
    const { name, slug, description, imageUrl, sortOrder } = req.body;
    if (!name || !String(name).trim()) throw badRequest('Vui lòng nhập tên danh mục');
    const createdCat = await productService.addCategory({ name, slug, description, imageUrl, sortOrder });
    aiChatService.invalidateStoreCache();
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'CREATE_CATEGORY',
      targetType: 'category',
      targetId: String(createdCat?.categoryId ?? createdCat?.id ?? createdCat?.slug ?? ''),
      summary: `Tạo danh mục "${createdCat?.name || name}"`
    });
    return created(res, createdCat, 'Thêm danh mục mới thành công');
  } catch (error) {
    next(error);
  }
});

router.get('/products', async (req, res, next) => {
  try {
    const { category, status, stock, search, sort, page = 1, limit = 20, showHidden, adminAll, all } = req.query;
    const isAdminAll = (adminAll === '1' || adminAll === 'true' || all === '1' || all === 'true');
    const filter = {
      category,
      status,
      stock,
      q: search,
      sort: sort || 'display_order',
      adminAll: isAdminAll,
      page: parseInt(page, 10) || 1,
      pageSize: isAdminAll ? 'all' : (parseInt(limit, 10) || 20)
    };

    // Admin mặc định chỉ lấy sản phẩm ACTIVE (IsActive=true).
    // Chỉ khi admin chủ động bật showHidden=1 mới lấy cả sản phẩm đã ẩn.
    const includeInactive = (showHidden === '1' || showHidden === 'true');
    if (!includeInactive) {
      filter.active = 'true';
    }

    const [result, summaryRes, clicksRes] = await Promise.all([
      productService.listProducts(filter, { includeInactive }),
      db.query(`
        SELECT
          COUNT(*) FILTER (WHERE COALESCE(IsActive, TRUE) = TRUE)::int AS total_active,
          COUNT(*) FILTER (WHERE COALESCE(IsActive, TRUE) = TRUE AND LOWER(COALESCE(Status, 'in_stock')) = 'in_stock' AND COALESCE(Stock, 0) > 0)::int AS in_stock,
          COUNT(*) FILTER (WHERE COALESCE(IsActive, TRUE) = TRUE AND LOWER(COALESCE(Status, '')) = 'pre_order')::int AS pre_order,
          COUNT(*) FILTER (WHERE COALESCE(IsActive, TRUE) = TRUE AND COALESCE(Stock, 0) > 0 AND COALESCE(Stock, 0) <= 5)::int AS low_stock,
          COUNT(*) FILTER (WHERE COALESCE(IsActive, TRUE) = TRUE AND (COALESCE(Stock, 0) <= 0 OR LOWER(COALESCE(Status, '')) = 'sold_out'))::int AS out_of_stock,
          COUNT(*) FILTER (WHERE COALESCE(IsActive, TRUE) = FALSE)::int AS hidden_count
        FROM Products
      `),
      db.query(`
        SELECT product_id, COALESCE(total_clicks, 0)::int AS total_clicks
        FROM product_click_stats
        WHERE total_clicks >= 5
      `).catch(() => ({ recordset: [] }))
    ]);

    const sRow = summaryRes.recordset?.[0] || {};
    const hotClicksMap = {};
    for (const r of clicksRes.recordset || []) {
      hotClicksMap[Number(r.product_id)] = Number(r.total_clicks || 0);
    }

    return ok(res, result.items, 'Lấy danh sách sản phẩm thành công', {
      pagination: {
        page: result.page,
        limit: result.pageSize,
        total: result.total,
        totalPages: result.totalPages
      },
      summary: {
        totalActive: Number(sRow.total_active || 0),
        inStock: Number(sRow.in_stock || 0),
        preOrder: Number(sRow.pre_order || 0),
        lowStock: Number(sRow.low_stock || 0),
        outOfStock: Number(sRow.out_of_stock || 0),
        hidden: Number(sRow.hidden_count || 0)
      },
      hotClicksMap
    });
  } catch (error) {
    next(error);
  }
});

router.get('/products/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!id) throw badRequest('Mã sản phẩm không hợp lệ');

    const product = await productService.getProductByIdOrSlug(id, { includeInactive: true });
    if (!product) throw notFound('Không tìm thấy sản phẩm');

    return ok(res, product, 'Chi tiết sản phẩm');
  } catch (error) {
    next(error);
  }
});

// =====================================================================
// UPLOAD HÌNH ẢNH MÔ HÌNH TỪ MÁY TÍNH / THƯ MỤC CỦA ADMIN
// =====================================================================
router.post('/upload-product-image', async (req, res, next) => {
  try {
    const { filename, data, base64 } = req.body || {};
    const rawData = data || base64;
    if (!rawData) {
      throw badRequest('Thiếu dữ liệu hình ảnh (base64 data)!');
    }

    let fileBuffer;
    let ext = 'webp';
    let mimeType = 'image/webp';
    if (typeof rawData === 'string' && rawData.startsWith('data:')) {
      const matches = rawData.match(/^data:([a-zA-Z0-9\/+.-]+);base64,(.+)$/);
      if (matches) {
        mimeType = matches[1].toLowerCase();
        const sub = mimeType.replace('image/', '');
        ext = sub === 'jpeg' ? 'jpg' : sub;
        fileBuffer = Buffer.from(matches[2], 'base64');
      } else {
        const parts = rawData.split(',');
        fileBuffer = Buffer.from(parts[1] || parts[0], 'base64');
      }
    } else if (typeof rawData === 'string') {
      fileBuffer = Buffer.from(rawData, 'base64');
    } else {
      throw badRequest('Dữ liệu hình ảnh không hợp lệ!');
    }

    if (filename && filename.includes('.')) {
      const parts = filename.split('.');
      const candidateExt = parts[parts.length - 1].toLowerCase();
      if (['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg'].includes(candidateExt)) {
        ext = candidateExt === 'jpeg' ? 'jpg' : candidateExt;
        mimeType = candidateExt === 'jpg' ? 'image/jpeg' : `image/${candidateExt}`;
      }
    }

    if (fileBuffer.length > 8 * 1024 * 1024) {
      throw badRequest('Dung lượng tệp hình ảnh vượt quá 8MB. Vui lòng nén hoặc chọn ảnh nhỏ hơn!');
    }

    const cleanName = (filename ? filename.replace(/\.[^/.]+$/, '') : 'product')
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '_')
      .slice(0, 40);
    const safeFilename = `${cleanName}_${Date.now()}.${ext}`;

    // Lưu vào bảng UploadedImages trong database Supabase và trả về URL ổn định /api/images/:id
    let imageId = null;
    try {
      const dbRes = await db.query(`
        INSERT INTO UploadedImages (Filename, MimeType, Data, FileSize, CreatedAt)
        VALUES (@fn, @mime, @data, @sz, NOW())
        RETURNING ImageId
      `, {
        fn: filename || safeFilename,
        mime: mimeType,
        data: rawData,
        sz: fileBuffer.length
      });
      if (dbRes.recordset && dbRes.recordset.length > 0) {
        imageId = Number(dbRes.recordset[0].ImageId ?? dbRes.recordset[0].imageid);
      }
    } catch (dbErr) {
      console.error('[ADMIN UPLOAD] Lưu DB UploadedImages lỗi:', dbErr.message);
      throw badRequest('Không thể lưu trữ ảnh lên máy chủ cơ sở dữ liệu: ' + dbErr.message);
    }

    if (!imageId) {
      throw badRequest('Tải ảnh thất bại: Máy chủ không tạo được ID lưu trữ ảnh hợp lệ.');
    }

    const finalUrl = `/api/images/${imageId}`;

    return ok(res, {
      url: finalUrl,
      imageId,
      filename: safeFilename,
      size: fileBuffer.length,
      storage: 'database'
    }, 'Tải ảnh mô hình lên thành công!');
  } catch (error) {
    next(error);
  }
});

async function persistImageIfBase64(rawUrl, skuPrefix = 'car') {
  let clean = String(rawUrl || '').trim();
  if (!clean) return '';
  const apiImgMatch = clean.match(/^https?:\/\/[^/]+(\/(?:api\/)?images\/\d+)(?:\?.*)?$/i);
  if (apiImgMatch) {
    clean = apiImgMatch[1].startsWith('/api/') ? apiImgMatch[1] : `/api${apiImgMatch[1]}`;
  }
  if (!clean.startsWith('data:')) return clean;

  let mimeType = 'image/webp';
  const matches = clean.match(/^data:([a-zA-Z0-9\/+.-]+);base64,(.+)$/);
  if (!matches) {
    throw badRequest('Định dạng dữ liệu ảnh tải lên không hợp lệ.');
  }
  mimeType = matches[1].toLowerCase();
  const estimatedSize = Math.round(matches[2].length * 0.75);
  if (estimatedSize > 8 * 1024 * 1024) {
    throw badRequest('Dung lượng ảnh tải lên vượt quá 8MB. Vui lòng chọn ảnh nhỏ hơn.');
  }

  try {
    const dbRes = await db.query(`
      INSERT INTO UploadedImages (Filename, MimeType, Data, FileSize, CreatedAt)
      VALUES (@fn, @mime, @data, @sz, NOW())
      RETURNING ImageId
    `, {
      fn: `${skuPrefix || 'car'}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      mime: mimeType,
      data: clean,
      sz: estimatedSize
    });
    if (dbRes.recordset && dbRes.recordset.length > 0) {
      const imgId = Number(dbRes.recordset[0].ImageId ?? dbRes.recordset[0].imageid);
      if (imgId) return `/api/images/${imgId}`;
    }
  } catch (upErr) {
    console.error('[PRODUCT IMAGE] Auto-save base64 error:', upErr.message);
    throw badRequest('Không thể lưu ảnh lên máy chủ. Hệ thống từ chối lưu trực tiếp chuỗi Base64 vào sản phẩm.');
  }
  throw badRequest('Không thể tạo URL lưu trữ cho ảnh tải lên. Vui lòng thử lại!');
}

async function prepareProductGalleryInput(body = {}, fallbackUrl = 'image/hero-banner.jpg', skuPrefix = 'car') {
  let rawList = null;
  if (Array.isArray(body.images)) {
    rawList = body.images;
  } else if (typeof body.images === 'string' && body.images.trim()) {
    try {
      const parsed = JSON.parse(body.images);
      if (Array.isArray(parsed)) rawList = parsed;
    } catch (_) {
      rawList = [body.images];
    }
  }

  if (rawList !== null) {
    const cleaned = [];
    for (const item of rawList) {
      const savedUrl = await persistImageIfBase64(item, skuPrefix);
      if (savedUrl) cleaned.push(savedUrl);
    }
    if (cleaned.length === 0) {
      const singleFallback = await persistImageIfBase64(body.imageUrl ?? body.image ?? fallbackUrl, skuPrefix);
      if (singleFallback) cleaned.push(singleFallback);
    }
    const primary = cleaned[0] || 'image/hero-banner.jpg';
    return {
      imageUrl: primary,
      images: cleaned.length ? cleaned : [primary],
      hasExplicitGallery: true
    };
  }

  const rawPrimary = body.imageUrl !== undefined
    ? body.imageUrl
    : (body.image !== undefined ? body.image : fallbackUrl);
  const resolvedPrimary = (await persistImageIfBase64(rawPrimary, skuPrefix)) || fallbackUrl || 'image/hero-banner.jpg';
  return {
    imageUrl: resolvedPrimary,
    images: [resolvedPrimary],
    hasExplicitGallery: false
  };
}

async function syncProductImages(productId, imagesList = []) {
  await productService.ensureProductImagesSchema();
  const validImages = (Array.isArray(imagesList) ? imagesList : [])
    .map(u => String(u || '').trim())
    .filter(Boolean);

  await db.query('DELETE FROM ProductImages WHERE ProductId = @productId', { productId });

  for (let idx = 0; idx < validImages.length; idx++) {
    await db.query(
      'INSERT INTO ProductImages (ProductId, ImageUrl, SortOrder) VALUES (@productId, @imageUrl, @sortOrder)',
      { productId, imageUrl: validImages[idx], sortOrder: idx }
    );
  }
}

function extractProductMetaInput(body = {}, existing = null) {
  const hasRibbonLabel = body.ribbon_label !== undefined || body.ribbonLabel !== undefined;
  const hasRibbonColor = body.ribbon_color !== undefined || body.ribbonColor !== undefined;
  const hasRibbonRot = body.ribbon_rot !== undefined || body.ribbonRot !== undefined;
  const hasBoxScale = body.box_img_scale !== undefined || body.boxImgScale !== undefined;
  const hasCardScale = body.card_img_scale !== undefined || body.cardImgScale !== undefined;
  const hasBrandLogo = body.brand_logo_key !== undefined || body.brandLogoKey !== undefined;
  const hasSpecs = body.spec_attributes !== undefined || body.specAttributes !== undefined;

  const ribbonLabel = hasRibbonLabel
    ? (String(body.ribbon_label ?? body.ribbonLabel ?? '').trim().slice(0, 60) || null)
    : (existing ? (existing.ribbon_label ?? existing.RibbonLabel ?? null) : null);
  const ribbonColor = hasRibbonColor
    ? (String(body.ribbon_color ?? body.ribbonColor ?? '').trim().slice(0, 40) || null)
    : (existing ? (existing.ribbon_color ?? existing.RibbonColor ?? null) : null);
  const rawRot = hasRibbonRot
    ? Number(body.ribbon_rot ?? body.ribbonRot)
    : Number(existing ? (existing.ribbon_rot ?? existing.RibbonRot) : 45);
  const ribbonRot = Number.isFinite(rawRot) ? Math.max(-90, Math.min(90, Math.round(rawRot))) : 45;
  const rawBoxS = hasBoxScale
    ? Number(body.box_img_scale ?? body.boxImgScale)
    : Number(existing ? (existing.box_img_scale ?? existing.BoxImgScale) : 100);
  const boxImgScale = Number.isFinite(rawBoxS) && rawBoxS > 0 ? Math.max(60, Math.min(180, Math.round(rawBoxS))) : 100;
  const rawCardS = hasCardScale
    ? Number(body.card_img_scale ?? body.cardImgScale)
    : Number(existing ? (existing.card_img_scale ?? existing.CardImgScale) : 100);
  const cardImgScale = Number.isFinite(rawCardS) && rawCardS > 0 ? Math.max(60, Math.min(180, Math.round(rawCardS))) : 100;
  const brandLogoKey = hasBrandLogo
    ? (String(body.brand_logo_key ?? body.brandLogoKey ?? '').trim().slice(0, 800) || null)
    : (existing ? (existing.brand_logo_key ?? existing.BrandLogoKey ?? null) : null);
  const specAttributes = hasSpecs
    ? productService.normalizeSpecAttributes(body.spec_attributes ?? body.specAttributes)
    : productService.normalizeSpecAttributes(existing ? (existing.spec_attributes ?? existing.SpecAttributes) : []);

  return { ribbonLabel, ribbonColor, ribbonRot, boxImgScale, cardImgScale, brandLogoKey, specAttributes };
}

router.post('/products', async (req, res, next) => {
  try {
    const sku = String(req.body.sku || '').trim();
    const carNumber = String(req.body.carNumber || sku.replace(/\D/g, '') || '').trim() || null;
    const name = String(req.body.name || '').trim();
    const categoryId = parseInt(req.body.categoryId, 10);
    const brand = String(req.body.brand || 'MINI GT').trim();
    const scale = String(req.body.scale || '1:64').trim();

    const packagingType = ['both', 'box_only', 'card_only'].includes(req.body.packagingType)
      ? req.body.packagingType
      : 'both';

    let priceBox = Number(req.body.priceBox || (packagingType === 'card_only' ? req.body.priceCard : req.body.price) || 320000);
    let priceCard = Number(req.body.priceCard != null && Number(req.body.priceCard) > 0 ? req.body.priceCard : priceBox);
    if (packagingType === 'card_only' && priceBox <= 0) priceBox = priceCard;
    if (packagingType === 'box_only' && priceCard <= 0) priceCard = priceBox;
    const discountPercent = Math.max(0, Math.min(80, parseInt(req.body.discountPercent, 10) || 0));

    const finalPriceBox = discountPercent > 0
      ? productService.calcDiscountedPrice(priceBox, discountPercent)
      : priceBox;
    const finalPriceCard = discountPercent > 0
      ? productService.calcDiscountedPrice(priceCard, discountPercent)
      : priceCard;

    const mainPrice = packagingType === 'card_only' ? finalPriceCard : finalPriceBox;
    const mainOldPrice = discountPercent > 0
      ? (packagingType === 'card_only' ? priceCard : priceBox)
      : (req.body.oldPrice ? Number(req.body.oldPrice) : null);

    const editionNote = String(req.body.editionNote || '').trim() || null;

    let stockBox = req.body.stockBox != null ? Math.max(0, parseInt(req.body.stockBox, 10) || 0) : null;
    let stockCard = req.body.stockCard != null ? Math.max(0, parseInt(req.body.stockCard, 10) || 0) : null;
    const rawStock = Math.max(0, parseInt(req.body.stock, 10) || 0);

    if (packagingType === 'box_only') {
      stockCard = 0;
      stockBox = stockBox != null ? stockBox : rawStock;
    } else if (packagingType === 'card_only') {
      stockBox = 0;
      stockCard = stockCard != null ? stockCard : rawStock;
    } else {
      if (stockBox == null && stockCard == null) {
        stockBox = Math.ceil(rawStock / 2);
        stockCard = Math.floor(rawStock / 2);
      } else {
        stockBox = stockBox != null ? stockBox : Math.max(0, rawStock - (stockCard || 0));
        stockCard = stockCard != null ? stockCard : Math.max(0, rawStock - (stockBox || 0));
      }
    }
    const stock = stockBox + stockCard;

    const gallery = await prepareProductGalleryInput(req.body, 'image/hero-banner.jpg', sku || 'car');
    const imageUrl = gallery.imageUrl;
    const description = String(req.body.description || '').trim() || null;
    let status = ['in_stock', 'pre_order', 'sold_out'].includes(req.body.status) ? req.body.status : 'in_stock';
    if (stock === 0 && status !== 'pre_order') status = 'sold_out';

    const isFeatured = Boolean(req.body.isFeatured);
    const isNew = Boolean(req.body.isNew);

    if (!sku) throw badRequest('Vui lòng nhập mã SKU sản phẩm');
    if (name.length < 3) throw badRequest('Tên sản phẩm tối thiểu 3 ký tự');
    if (!categoryId) throw badRequest('Vui lòng chọn danh mục sản phẩm');
    if (priceBox <= 0) throw badRequest('Giá bán phải lớn hơn 0');

    const skuCheck = await db.query('SELECT ProductId FROM Products WHERE Sku = @sku', { sku });
    if (skuCheck.recordset.length > 0) {
      throw conflict(`Mã SKU "${sku}" đã tồn tại. Vui lòng chọn mã khác.`);
    }

    let baseSlug = v.slugify(name);
    let slug = baseSlug;
    const slugCheck = await db.query('SELECT ProductId FROM Products WHERE Slug = @slug', { slug });
    if (slugCheck.recordset.length > 0) {
      slug = `${baseSlug}-${Date.now().toString().slice(-4)}`;
    }

    const isPreOrder = status === 'pre_order';
    const depositPercent = isPreOrder ? Math.min(100, Math.max(10, parseInt(req.body.depositPercent, 10) || 30)) : 0;
    const depositAmount = isPreOrder
      ? (req.body.depositAmount != null && Number(req.body.depositAmount) > 0
          ? Math.min(mainPrice, Number(req.body.depositAmount))
          : Math.round((mainPrice * (depositPercent / 100)) / 1000) * 1000)
      : 0;
    const expectedDelivery = isPreOrder
      ? (req.body.expectedDelivery ? String(req.body.expectedDelivery).trim() : 'Tháng 11/2026 (Có thể trễ hơn dự kiến)')
      : null;
    const preOrderDeadline = req.body.preOrderDeadline ? String(req.body.preOrderDeadline).slice(0, 10) : null;

    const rawCardImg = req.body.cardImageUrl || req.body.cardImage || null;
    const cardImageUrl = rawCardImg ? ((await persistImageIfBase64(rawCardImg, `${sku}_card`)) || rawCardImg) : null;

    await productService.ensureProductImagesSchema();
    const meta = extractProductMetaInput(req.body, null);
    const normalizedCatIds = productService.normalizeCategoryIds(categoryId, req.body.categoryIds ?? req.body.extraCategoryIds);
    const primaryCatId = normalizedCatIds[0] || categoryId;
    const extraCategoryIds = JSON.stringify(normalizedCatIds.length ? normalizedCatIds : [primaryCatId]);

    let displayOrder = v.int(req.body.displayOrder ?? req.body.display_order, { min: 1 });
    if (!displayOrder) {
      const maxOrderRes = await db.query('SELECT COALESCE(MAX(display_order), 0) + 1 AS next_order FROM Products');
      displayOrder = Number(maxOrderRes.recordset[0]?.next_order ?? 1) || 1;
    }

    const insertRes = await db.query(`
      INSERT INTO Products (
        Sku, CarNumber, Name, Slug, CategoryId, ExtraCategoryIds, Brand, Scale,
        PackagingType, PriceBox, PriceCard, DiscountPercent,
        Price, OldPrice, DepositAmount, DepositPercent, ExpectedDelivery, EditionNote,
        PreOrderDeadline, StockBox, StockCard, Stock, ImageUrl, CardImageUrl, Description, Status,
        IsFeatured, IsNew, IsActive, display_order,
        ribbon_label, ribbon_color, ribbon_rot, box_img_scale, card_img_scale, brand_logo_key, spec_attributes,
        CreatedAt, UpdatedAt
      )
      VALUES (
        @sku, @carNumber, @name, @slug, @categoryId, @extraCategoryIds, @brand, @scale,
        @packagingType, @priceBox, @priceCard, @discountPercent,
        @price, @oldPrice, @depositAmount, @depositPercent, @expectedDelivery, @editionNote,
        @preOrderDeadline, @stockBox, @stockCard, @stock, @imageUrl, @cardImageUrl, @description, @status,
        @isFeatured, @isNew, TRUE, @displayOrder,
        @ribbonLabel, @ribbonColor, @ribbonRot, @boxImgScale, @cardImgScale, @brandLogoKey, @specAttributes::jsonb,
        NOW(), NOW()
      )
      RETURNING ProductId
    `, {
      sku, carNumber, name, slug, categoryId: primaryCatId, extraCategoryIds, brand, scale,
      packagingType, priceBox, priceCard, discountPercent,
      price: mainPrice, oldPrice: mainOldPrice, depositAmount, depositPercent, expectedDelivery,
      editionNote, preOrderDeadline, stockBox, stockCard, stock, imageUrl, cardImageUrl, description,
      status, isFeatured, isNew, displayOrder,
      ribbonLabel: meta.ribbonLabel,
      ribbonColor: meta.ribbonColor,
      ribbonRot: meta.ribbonRot,
      boxImgScale: meta.boxImgScale,
      cardImgScale: meta.cardImgScale,
      brandLogoKey: meta.brandLogoKey,
      specAttributes: JSON.stringify(meta.specAttributes)
    });

    const newId = Number(insertRes.recordset[0].ProductId ?? insertRes.recordset[0].productid);
    await syncProductImages(newId, gallery.images);
    aiChatService.invalidateStoreCache();

    const product = await productService.getProductByIdOrSlug(newId, { includeInactive: true });
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'CREATE_PRODUCT',
      targetType: 'product',
      targetId: String(newId),
      summary: `Thêm sản phẩm mới #${sku} — ${name}`
    });
    return created(res, product, 'Thêm mô hình xe thành công!');
  } catch (error) {
    next(error);
  }
});

// SẮP XẾP THỨ TỰ HIỂN THỊ SẢN PHẨM TRANG CHỦ (DISPLAY ORDER)
// PHẢI ĐĂNG KÝ TRƯỚC PUT /products/:id
router.put('/products/display-order', async (req, res, next) => {
  try {
    let rawIds = null;
    if (Array.isArray(req.body?.orderedIds)) {
      rawIds = req.body.orderedIds;
    } else if (Array.isArray(req.body?.items)) {
      rawIds = [...req.body.items]
        .map((it, idx) => ({
          id: it?.productId ?? it?.ProductId ?? it?.id,
          order: Number(it?.displayOrder ?? it?.display_order ?? (idx + 1)),
          idx
        }))
        .sort((a, b) => (a.order - b.order) || (a.idx - b.idx))
        .map(x => x.id);
    }

    if (!Array.isArray(rawIds) || rawIds.length === 0) {
      throw badRequest('Vui lòng gửi danh sách orderedIds hoặc items không rỗng');
    }

    const parsedIds = [];
    for (const raw of rawIds) {
      const s = String(raw ?? '').trim();
      if (!/^\d+$/.test(s)) {
        throw badRequest(`Mã sản phẩm không hợp lệ trong orderedIds: "${raw}"`);
      }
      const n = parseInt(s, 10);
      if (!Number.isInteger(n) || n <= 0) {
        throw badRequest(`Mã sản phẩm phải là số nguyên dương: "${raw}"`);
      }
      parsedIds.push(n);
    }

    const txResult = await db.withTransaction(async (q) => {
      const allRes = await q('SELECT ProductId FROM Products ORDER BY display_order ASC NULLS LAST, ProductId ASC');
      const allIds = (allRes.recordset || []).map(r => Number(r.ProductId ?? r.productid)).filter(n => Number.isInteger(n) && n > 0);
      const validSet = new Set(allIds);

      const seen = new Set();
      const ordered = [];
      for (const pid of parsedIds) {
        if (validSet.has(pid) && !seen.has(pid)) {
          seen.add(pid);
          ordered.push(pid);
        }
      }

      if (ordered.length === 0) {
        throw badRequest('Không có mã sản phẩm hợp lệ nào khớp với dữ liệu hiện tại');
      }

      // Deterministic append for any products omitted from orderedIds
      for (const pid of allIds) {
        if (!seen.has(pid)) {
          seen.add(pid);
          ordered.push(pid);
        }
      }

      const ords = ordered.map((_, idx) => idx + 1);
      await q(`
        UPDATE Products AS p
        SET display_order = u.ord,
            UpdatedAt = NOW()
        FROM UNNEST(@pids::int[], @ords::int[]) AS u(pid, ord)
        WHERE p.ProductId = u.pid
      `, { pids: ordered, ords });

      const updatedRes = await q(`
        SELECT ProductId, Sku, Name, display_order, IsActive
        FROM Products
        ORDER BY display_order ASC NULLS LAST, ProductId ASC
      `);

      const items = (updatedRes.recordset || []).map(r => ({
        productId: Number(r.ProductId ?? r.productid),
        id: Number(r.ProductId ?? r.productid),
        sku: r.Sku ?? r.sku,
        name: r.Name ?? r.name,
        displayOrder: Number(r.display_order ?? r.DisplayOrder),
        isActive: Boolean(r.IsActive ?? r.isactive ?? true)
      }));

      return {
        updatedCount: items.length,
        items
      };
    });

    aiChatService.invalidateStoreCache();
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'UPDATE_DISPLAY_ORDER',
      targetType: 'product',
      targetId: 'display_order',
      summary: `Cập nhật thứ tự hiển thị Trang chủ (${txResult.updatedCount} sản phẩm)`
    });
    return ok(
      res,
      txResult,
      `Đã cập nhật thứ tự hiển thị cho ${txResult.updatedCount} sản phẩm!`,
      { updatedCount: txResult.updatedCount, items: txResult.items }
    );
  } catch (error) {
    next(error);
  }
});

// CẬP NHẬT HÀNG LOẠT DANH MỤC XE (MULTI-CATEGORY BULK ASSIGNMENT)
router.put('/products/bulk-categories', async (req, res, next) => {
  try {
    await productService.ensureProductImagesSchema();
    const rawProductIds = Array.isArray(req.body.productIds) ? req.body.productIds : [];
    const productIds = rawProductIds
      .map(id => parseInt(id, 10))
      .filter(id => !Number.isNaN(id) && id > 0);

    const normalizedCatIds = productService.normalizeCategoryIds(req.body.categoryId, req.body.categoryIds);
    const mode = req.body.mode === 'add' ? 'add' : 'replace';

    if (productIds.length === 0) {
      throw badRequest('Vui lòng tích chọn ít nhất 1 mẫu xe để đổi danh mục!');
    }
    if (normalizedCatIds.length === 0) {
      throw badRequest('Vui lòng tích chọn ít nhất 1 danh mục đích (Danh mục 1, 2, ...)!');
    }

    await db.withTransaction(async ({ query }) => {
      for (const pid of productIds) {
        if (mode === 'add') {
          const exRes = await query('SELECT CategoryId, ExtraCategoryIds FROM Products WHERE ProductId = @pid', { pid });
          if (exRes.recordset && exRes.recordset.length > 0) {
            const row = exRes.recordset[0];
            const existingCatIds = productService.normalizeCategoryIds(
              row.CategoryId ?? row.categoryid,
              row.ExtraCategoryIds ?? row.extracategoryids
            );
            const merged = productService.normalizeCategoryIds(existingCatIds[0] || normalizedCatIds[0], [...existingCatIds, ...normalizedCatIds]);
            await query(
              'UPDATE Products SET CategoryId = @primaryCatId, ExtraCategoryIds = @extraCategoryIds, UpdatedAt = NOW() WHERE ProductId = @pid',
              { pid, primaryCatId: merged[0], extraCategoryIds: JSON.stringify(merged) }
            );
          }
        } else {
          await query(
            'UPDATE Products SET CategoryId = @primaryCatId, ExtraCategoryIds = @extraCategoryIds, UpdatedAt = NOW() WHERE ProductId = @pid',
            { pid, primaryCatId: normalizedCatIds[0], extraCategoryIds: JSON.stringify(normalizedCatIds) }
          );
        }
      }
    });

    aiChatService.invalidateStoreCache();
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'BULK_UPDATE_CATEGORIES',
      targetType: 'product',
      targetId: productIds.join(',').slice(0, 120),
      summary: `Cập nhật danh mục hàng loạt (${mode}) cho ${productIds.length} mẫu xe`
    });
    return ok(
      res,
      { updatedCount: productIds.length, productIds, categoryIds: normalizedCatIds, mode },
      `Đã cập nhật danh mục thành công cho ${productIds.length} mẫu xe!`
    );
  } catch (error) {
    next(error);
  }
});

// THAO TÁC HÀNG LOẠT SẢN PHẨM (ẨN / HIỆN / ĐẶT % GIẢM GIÁ CHUNG)
router.put('/products/bulk-action', async (req, res, next) => {
  try {
    const rawIds = Array.isArray(req.body?.productIds) ? req.body.productIds : [];
    const productIds = [...new Set(rawIds.map(id => parseInt(id, 10)).filter(id => Number.isInteger(id) && id > 0))];
    if (!productIds.length) {
      throw badRequest('Vui lòng tích chọn ít nhất 1 mẫu xe!');
    }
    const action = String(req.body?.action || '').trim().toLowerCase();

    if (action === 'set_active') {
      const nextActive = Boolean(req.body?.isActive);
      await db.query(
        'UPDATE Products SET IsActive = @isActive, UpdatedAt = NOW() WHERE ProductId = ANY(@ids::int[])',
        { isActive: nextActive, ids: productIds }
      );
      aiChatService.invalidateStoreCache();
      await auditService.logAdminAction({
        req,
        adminUser: req.dbUser,
        action: nextActive ? 'BULK_SHOW_PRODUCTS' : 'BULK_HIDE_PRODUCTS',
        targetType: 'product',
        targetId: productIds.join(',').slice(0, 120),
        summary: `${nextActive ? 'Hiện lại' : 'Ẩn'} hàng loạt ${productIds.length} mẫu xe`
      });
      return ok(res, { updatedCount: productIds.length, isActive: nextActive }, `Đã ${nextActive ? 'hiển thị lại' : 'ẩn'} ${productIds.length} mẫu xe!`);
    }

    if (action === 'set_discount') {
      const disc = parseInt(req.body?.discountPercent, 10);
      if (!Number.isFinite(disc) || disc < 0 || disc > 80) {
        throw badRequest('Phần trăm giảm giá phải từ 0% đến 80%');
      }
      await db.query(`
        UPDATE Products
        SET
          DiscountPercent = @disc,
          Price = CASE
            WHEN @disc > 0 THEN ROUND(((COALESCE(NULLIF(PriceBox, 0), Price) * (100 - @disc)) / 100.0) / 1000.0) * 1000
            ELSE COALESCE(NULLIF(PriceBox, 0), Price)
          END,
          UpdatedAt = NOW()
        WHERE ProductId = ANY(@ids::int[])
      `, { disc, ids: productIds });
      aiChatService.invalidateStoreCache();
      await auditService.logAdminAction({
        req,
        adminUser: req.dbUser,
        action: 'BULK_SET_DISCOUNT',
        targetType: 'product',
        targetId: productIds.join(',').slice(0, 120),
        summary: `Áp mức giảm giá ${disc}% hàng loạt cho ${productIds.length} mẫu xe`
      });
      return ok(res, { updatedCount: productIds.length, discountPercent: disc }, `Đã áp mức giảm ${disc}% cho ${productIds.length} mẫu xe!`);
    }

    throw badRequest('Hành động hàng loạt không hợp lệ (hỗ trợ: set_active, set_discount)');
  } catch (error) {
    next(error);
  }
});

// CẬP NHẬT NHANH TỒN KHO BOX / CARD HOẶC ẨN/HIỆN NGAY TRÊN BẢNG SẢN PHẨM
router.patch('/products/:id/quick-stock', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!id) throw badRequest('Mã sản phẩm không hợp lệ');

    const curRes = await db.query(
      'SELECT ProductId, Sku, Name, PackagingType, StockBox, StockCard, Stock, Status, IsActive FROM Products WHERE ProductId = @id LIMIT 1',
      { id }
    );
    if (!curRes.recordset || curRes.recordset.length === 0) {
      throw notFound('Không tìm thấy sản phẩm');
    }
    const cur = curRes.recordset[0];
    const packType = String(cur.PackagingType ?? cur.packagingtype ?? 'both').toLowerCase();
    const curBox = Number(cur.StockBox ?? cur.stockbox ?? 0);
    const curCard = Number(cur.StockCard ?? cur.stockcard ?? 0);
    const curStatus = String(cur.Status ?? cur.status ?? 'in_stock').toLowerCase();
    const curActive = (cur.IsActive ?? cur.isactive) !== false;

    let nextBox = curBox;
    let nextCard = curCard;
    if (req.body?.stockBox !== undefined) nextBox = Math.max(0, parseInt(req.body.stockBox, 10) || 0);
    else if (req.body?.deltaBox !== undefined) nextBox = Math.max(0, curBox + (parseInt(req.body.deltaBox, 10) || 0));

    if (req.body?.stockCard !== undefined) nextCard = Math.max(0, parseInt(req.body.stockCard, 10) || 0);
    else if (req.body?.deltaCard !== undefined) nextCard = Math.max(0, curCard + (parseInt(req.body.deltaCard, 10) || 0));

    if (packType === 'box_only') nextCard = 0;
    if (packType === 'card_only') nextBox = 0;

    const nextStock = nextBox + nextCard;
    const nextActive = req.body?.isActive !== undefined ? Boolean(req.body.isActive) : curActive;
    let nextStatus = curStatus;
    if (curStatus !== 'pre_order') {
      if (nextStock <= 0) nextStatus = 'sold_out';
      else if (curStatus === 'sold_out') nextStatus = 'in_stock';
    }

    await db.query(`
      UPDATE Products
      SET StockBox = @nextBox, StockCard = @nextCard, Stock = @nextStock, Status = @nextStatus, IsActive = @nextActive, UpdatedAt = NOW()
      WHERE ProductId = @id
    `, { id, nextBox, nextCard, nextStock, nextStatus, nextActive });

    aiChatService.invalidateStoreCache();
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'QUICK_UPDATE_PRODUCT_STOCK',
      targetType: 'product',
      targetId: String(id),
      summary: `Cập nhật nhanh #${cur.Sku || cur.sku || id}: Box ${curBox}→${nextBox}, Card ${curCard}→${nextCard}, Active=${nextActive}`
    });

    return ok(res, {
      productId: id,
      stockBox: nextBox,
      stockCard: nextCard,
      stock: nextStock,
      status: nextStatus,
      isActive: nextActive
    }, 'Đã cập nhật tồn kho nhanh thành công!');
  } catch (error) {
    next(error);
  }
});

// CẬP NHẬT NHANH DANH MỤC CHO 1 XE TRỰC TIẾP TRÊN BẢNG QUẢN LÝ
router.put('/products/:id/categories', async (req, res, next) => {
  try {
    await productService.ensureProductImagesSchema();
    const productId = parseInt(req.params.id, 10);
    if (!productId) throw badRequest('Mã sản phẩm không hợp lệ');

    const normalizedCatIds = productService.normalizeCategoryIds(req.body.categoryId, req.body.categoryIds ?? req.body.extraCategoryIds);
    if (normalizedCatIds.length === 0) {
      throw badRequest('Vui lòng tích chọn ít nhất 1 danh mục cho mẫu xe này!');
    }

    const primaryCatId = normalizedCatIds[0];
    const extraCategoryIds = JSON.stringify(normalizedCatIds);

    await db.query(
      'UPDATE Products SET CategoryId = @primaryCatId, ExtraCategoryIds = @extraCategoryIds, UpdatedAt = NOW() WHERE ProductId = @productId',
      { productId, primaryCatId, extraCategoryIds }
    );

    aiChatService.invalidateStoreCache();
    const updated = await productService.getProductByIdOrSlug(productId, { includeInactive: true });
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'UPDATE_PRODUCT_CATEGORIES',
      targetType: 'product',
      targetId: String(productId),
      summary: `Cập nhật danh mục cho sản phẩm #${productId} (${updated?.sku || ''})`
    });
    return ok(res, updated, 'Đã cập nhật danh mục xe thành công!');
  } catch (error) {
    next(error);
  }
});

router.put('/products/:id', async (req, res, next) => {
  try {
    const productId = parseInt(req.params.id, 10);
    if (!productId) throw badRequest('Mã sản phẩm không hợp lệ');

    const existingRes = await db.query('SELECT * FROM Products WHERE ProductId = @id', { id: productId });
    if (existingRes.recordset.length === 0) throw notFound('Không tìm thấy sản phẩm');
    const existing = existingRes.recordset[0];

    const exSku = existing.Sku ?? existing.sku;
    const exCarNumber = existing.CarNumber ?? existing.carnumber;
    const exName = existing.Name ?? existing.name;
    const exCategoryId = existing.CategoryId ?? existing.categoryid;
    const exBrand = existing.Brand ?? existing.brand;
    const exScale = existing.Scale ?? existing.scale;
    const exPackType = existing.PackagingType ?? existing.packagingtype ?? 'both';
    const exPriceBox = existing.PriceBox ?? existing.pricebox ?? existing.Price ?? existing.price;
    const exPriceCard = existing.PriceCard ?? existing.pricecard;
    const exDisc = existing.DiscountPercent ?? existing.discountpercent ?? 0;
    const exOldPrice = existing.OldPrice ?? existing.oldprice ?? null;
    const exEditionNote = existing.EditionNote ?? existing.editionnote ?? null;
    const exStock = Number(existing.Stock ?? existing.stock ?? 0);
    const exImageUrl = existing.ImageUrl ?? existing.imageurl ?? 'image/hero-banner.jpg';
    const exCardImageUrl = existing.CardImageUrl ?? existing.cardimageurl ?? null;
    const exDescription = existing.Description ?? existing.description ?? null;
    const exStatus = existing.Status ?? existing.status ?? 'in_stock';
    const exDepositPercent = existing.DepositPercent ?? existing.depositpercent ?? 30;
    const exExpectedDelivery = existing.ExpectedDelivery ?? existing.expecteddelivery;
    const exPreOrderDeadline = existing.PreOrderDeadline ?? existing.preorderdeadline;
    const exIsFeatured = existing.IsFeatured ?? existing.isfeatured ?? false;
    const exIsNew = existing.IsNew ?? existing.isnew ?? false;

    const sku = req.body.sku !== undefined ? String(req.body.sku).trim() : exSku;
    const carNumber = req.body.carNumber !== undefined ? String(req.body.carNumber).trim() : exCarNumber;
    const name = req.body.name !== undefined ? String(req.body.name).trim() : exName;
    const categoryId = req.body.categoryId !== undefined ? parseInt(req.body.categoryId, 10) : exCategoryId;
    const brand = req.body.brand !== undefined ? String(req.body.brand).trim() : exBrand;
    const scale = req.body.scale !== undefined ? String(req.body.scale).trim() : exScale;

    const packagingType = req.body.packagingType !== undefined
      ? (['both', 'box_only', 'card_only'].includes(req.body.packagingType) ? req.body.packagingType : exPackType)
      : exPackType;

    let priceBox = req.body.priceBox !== undefined
      ? Number(req.body.priceBox)
      : Number(exPriceBox);
    let priceCard = req.body.priceCard !== undefined
      ? Number(req.body.priceCard)
      : Number(exPriceCard != null ? exPriceCard : priceBox);
    if (packagingType === 'card_only' && (priceBox <= 0 || req.body.priceBox === undefined)) priceBox = priceCard;
    if (packagingType === 'box_only' && (priceCard <= 0 || req.body.priceCard === undefined)) priceCard = priceBox;
    const discountPercent = req.body.discountPercent !== undefined
      ? Math.max(0, Math.min(80, parseInt(req.body.discountPercent, 10) || 0))
      : Number(exDisc || 0);

    const finalPriceBox = discountPercent > 0
      ? productService.calcDiscountedPrice(priceBox, discountPercent)
      : priceBox;
    const finalPriceCard = discountPercent > 0
      ? productService.calcDiscountedPrice(priceCard, discountPercent)
      : priceCard;

    const mainPrice = packagingType === 'card_only' ? finalPriceCard : finalPriceBox;
    const mainOldPrice = discountPercent > 0
      ? (packagingType === 'card_only' ? priceCard : priceBox)
      : (req.body.oldPrice !== undefined ? (req.body.oldPrice ? Number(req.body.oldPrice) : null) : exOldPrice);

    const editionNote = req.body.editionNote !== undefined
      ? (String(req.body.editionNote).trim() || null)
      : exEditionNote;

    let stockBox = req.body.stockBox !== undefined
      ? Math.max(0, parseInt(req.body.stockBox, 10) || 0)
      : (existing.StockBox != null ? Number(existing.StockBox) : (existing.stockbox != null ? Number(existing.stockbox) : null));
    let stockCard = req.body.stockCard !== undefined
      ? Math.max(0, parseInt(req.body.stockCard, 10) || 0)
      : (existing.StockCard != null ? Number(existing.StockCard) : (existing.stockcard != null ? Number(existing.stockcard) : null));

    if (packagingType === 'box_only') {
      stockCard = 0;
      if (req.body.stockBox !== undefined) stockBox = Math.max(0, parseInt(req.body.stockBox, 10) || 0);
      else if (req.body.stock !== undefined) stockBox = Math.max(0, parseInt(req.body.stock, 10) || 0);
      else if (stockBox == null) stockBox = exStock;
    } else if (packagingType === 'card_only') {
      stockBox = 0;
      if (req.body.stockCard !== undefined) stockCard = Math.max(0, parseInt(req.body.stockCard, 10) || 0);
      else if (req.body.stock !== undefined) stockCard = Math.max(0, parseInt(req.body.stock, 10) || 0);
      else if (stockCard == null) stockCard = exStock;
    } else {
      if (req.body.stockBox !== undefined || req.body.stockCard !== undefined) {
        stockBox = stockBox != null ? stockBox : 0;
        stockCard = stockCard != null ? stockCard : 0;
      } else if (req.body.stock !== undefined) {
        const raw = Math.max(0, parseInt(req.body.stock, 10) || 0);
        stockBox = Math.ceil(raw / 2);
        stockCard = Math.floor(raw / 2);
      } else {
        stockBox = stockBox != null ? stockBox : Math.ceil(exStock / 2);
        stockCard = stockCard != null ? stockCard : Math.floor(exStock / 2);
      }
    }
    const stock = stockBox + stockCard;

    const gallery = await prepareProductGalleryInput(req.body, exImageUrl, sku || exSku || 'car');
    const imageUrl = gallery.imageUrl;

    let cardImageUrl = exCardImageUrl;
    if (req.body.cardImageUrl !== undefined) {
      cardImageUrl = req.body.cardImageUrl
        ? ((await persistImageIfBase64(req.body.cardImageUrl, `${sku || exSku}_card`)) || req.body.cardImageUrl)
        : null;
    } else if (req.body.cardImage !== undefined) {
      cardImageUrl = req.body.cardImage
        ? ((await persistImageIfBase64(req.body.cardImage, `${sku || exSku}_card`)) || req.body.cardImage)
        : null;
    }
    const description = req.body.description !== undefined
      ? (String(req.body.description).trim() || null)
      : exDescription;
    let status = req.body.status !== undefined
      ? (['in_stock', 'pre_order', 'sold_out'].includes(req.body.status) ? req.body.status : exStatus)
      : exStatus;
    if (stock === 0 && status !== 'pre_order') status = 'sold_out';

    const isPreOrder = status === 'pre_order';
    const depositPercent = isPreOrder
      ? (req.body.depositPercent !== undefined ? Math.min(100, Math.max(10, parseInt(req.body.depositPercent, 10) || 30)) : (exDepositPercent || 30))
      : 0;
    const depositAmount = isPreOrder
      ? (req.body.depositAmount !== undefined && req.body.depositAmount !== null && Number(req.body.depositAmount) > 0
          ? Math.min(mainPrice, Number(req.body.depositAmount))
          : Math.round((mainPrice * (depositPercent / 100)) / 1000) * 1000)
      : 0;
    const expectedDelivery = isPreOrder
      ? (req.body.expectedDelivery !== undefined ? (String(req.body.expectedDelivery).trim() || null) : (exExpectedDelivery || 'Tháng 11/2026 (Có thể trễ hơn dự kiến)'))
      : null;
    const preOrderDeadline = req.body.preOrderDeadline !== undefined
      ? (req.body.preOrderDeadline ? String(req.body.preOrderDeadline).slice(0, 10) : null)
      : (exPreOrderDeadline ? (exPreOrderDeadline instanceof Date ? exPreOrderDeadline.toISOString().slice(0, 10) : String(exPreOrderDeadline).slice(0, 10)) : null);

    const isFeatured = req.body.isFeatured !== undefined ? Boolean(req.body.isFeatured) : Boolean(exIsFeatured);
    const isNew = req.body.isNew !== undefined ? Boolean(req.body.isNew) : Boolean(exIsNew);

    if (!sku) throw badRequest('Mã SKU không được để trống');
    if (!name || name.length < 3) throw badRequest('Tên sản phẩm tối thiểu 3 ký tự');
    if (priceBox <= 0) throw badRequest('Giá bán phải lớn hơn 0');

    if (sku !== exSku) {
      const skuCheck = await db.query('SELECT ProductId FROM Products WHERE Sku = @sku AND ProductId <> @id', { sku, id: productId });
      if (skuCheck.recordset.length > 0) throw conflict(`Mã SKU "${sku}" đã được sử dụng bởi sản phẩm khác`);
    }

    await productService.ensureProductImagesSchema();
    const meta = extractProductMetaInput(req.body, existing);
    const exExtraCats = existing.ExtraCategoryIds ?? existing.extracategoryids ?? null;
    let normalizedCatIds;
    if (req.body.categoryIds !== undefined || req.body.extraCategoryIds !== undefined) {
      normalizedCatIds = productService.normalizeCategoryIds(categoryId, req.body.categoryIds ?? req.body.extraCategoryIds);
    } else if (req.body.categoryId !== undefined && Number(req.body.categoryId) !== Number(exCategoryId)) {
      const prevIds = productService.normalizeCategoryIds(exCategoryId, exExtraCats);
      const restIds = prevIds.filter(id => Number(id) !== Number(exCategoryId));
      normalizedCatIds = productService.normalizeCategoryIds(categoryId, restIds);
    } else {
      normalizedCatIds = productService.normalizeCategoryIds(categoryId, exExtraCats);
    }
    const primaryCatId = normalizedCatIds[0] || categoryId;
    const extraCategoryIds = JSON.stringify(normalizedCatIds.length ? normalizedCatIds : [primaryCatId]);

    await db.query(`
      UPDATE Products SET
        Sku = @sku,
        CarNumber = @carNumber,
        Name = @name,
        CategoryId = @categoryId,
        ExtraCategoryIds = @extraCategoryIds,
        Brand = @brand,
        Scale = @scale,
        PackagingType = @packagingType,
        PriceBox = @priceBox,
        PriceCard = @priceCard,
        DiscountPercent = @discountPercent,
        Price = @price,
        OldPrice = @oldPrice,
        DepositAmount = @depositAmount,
        DepositPercent = @depositPercent,
        ExpectedDelivery = @expectedDelivery,
        EditionNote = @editionNote,
        PreOrderDeadline = @preOrderDeadline,
        StockBox = @stockBox,
        StockCard = @stockCard,
        Stock = @stock,
        ImageUrl = @imageUrl,
        CardImageUrl = @cardImageUrl,
        Description = @description,
        Status = @status,
        IsFeatured = @isFeatured,
        IsNew = @isNew,
        ribbon_label = @ribbonLabel,
        ribbon_color = @ribbonColor,
        ribbon_rot = @ribbonRot,
        box_img_scale = @boxImgScale,
        card_img_scale = @cardImgScale,
        brand_logo_key = @brandLogoKey,
        spec_attributes = @specAttributes::jsonb,
        UpdatedAt = NOW()
      WHERE ProductId = @productId
    `, {
      productId, sku, carNumber, name, categoryId: primaryCatId, extraCategoryIds, brand, scale,
      packagingType, priceBox, priceCard, discountPercent,
      price: mainPrice, oldPrice: mainOldPrice, depositAmount,
      depositPercent,
      expectedDelivery,
      editionNote, preOrderDeadline, stockBox, stockCard, stock, imageUrl, cardImageUrl, description,
      status, isFeatured, isNew,
      ribbonLabel: meta.ribbonLabel,
      ribbonColor: meta.ribbonColor,
      ribbonRot: meta.ribbonRot,
      boxImgScale: meta.boxImgScale,
      cardImgScale: meta.cardImgScale,
      brandLogoKey: meta.brandLogoKey,
      specAttributes: JSON.stringify(meta.specAttributes)
    });

    if (gallery.hasExplicitGallery) {
      await syncProductImages(productId, gallery.images);
    } else if (req.body.imageUrl !== undefined || req.body.image !== undefined) {
      const existingImgsRes = await db.query('SELECT ImageUrl FROM ProductImages WHERE ProductId = @productId ORDER BY SortOrder ASC, ImageId ASC', { productId });
      const existingImgs = (existingImgsRes.recordset || []).map(r => r.ImageUrl ?? r.imageurl).filter(Boolean);
      const nextImgs = existingImgs.length > 1 ? [imageUrl, ...existingImgs.slice(1)] : [imageUrl];
      await syncProductImages(productId, nextImgs);
    }

    aiChatService.invalidateStoreCache();
    const updated = await productService.getProductByIdOrSlug(productId, { includeInactive: true });
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'UPDATE_PRODUCT',
      targetType: 'product',
      targetId: String(productId),
      summary: `Cập nhật sản phẩm #${sku} — ${name} (giá: ${mainPrice}đ, tồn: ${stock})`
    });
    return ok(res, updated, 'Cập nhật sản phẩm thành công!');
  } catch (error) {
    next(error);
  }
});

router.delete('/products/:id', async (req, res, next) => {
  try {
    const productId = parseInt(req.params.id, 10);
    if (!productId) throw badRequest('Mã sản phẩm không hợp lệ');

    const orderCheck = await db.query('SELECT OrderId FROM OrderItems WHERE ProductId = @id LIMIT 1', { id: productId });

    if (orderCheck.recordset.length > 0) {
      await db.query('UPDATE Products SET IsActive = FALSE, UpdatedAt = NOW() WHERE ProductId = @id', { id: productId });
      aiChatService.invalidateStoreCache();
      await auditService.logAdminAction({
        req,
        adminUser: req.dbUser,
        action: 'DELETE_PRODUCT',
        targetType: 'product',
        targetId: String(productId),
        summary: `Ẩn sản phẩm #${productId} khỏi cửa hàng (đã có đơn hàng liên quan)`
      });
      return ok(res, { productId, softDeleted: true }, 'Sản phẩm đã có trong đơn hàng nên được chuyển sang trạng thái "Ẩn khỏi cửa hàng"');
    } else {
      await db.query('DELETE FROM ProductImages WHERE ProductId = @id', { id: productId });
      await db.query('DELETE FROM ProductReviews WHERE ProductId = @id', { id: productId });
      await db.query('DELETE FROM Products WHERE ProductId = @id', { id: productId });
      aiChatService.invalidateStoreCache();
      await auditService.logAdminAction({
        req,
        adminUser: req.dbUser,
        action: 'DELETE_PRODUCT',
        targetType: 'product',
        targetId: String(productId),
        summary: `Xóa hoàn toàn sản phẩm #${productId}`
      });
      return ok(res, { productId, hardDeleted: true }, 'Đã xóa hoàn toàn sản phẩm khỏi hệ thống');
    }
  } catch (error) {
    next(error);
  }
});

router.post('/products/:id/clone', async (req, res, next) => {
  try {
    const productId = parseInt(req.params.id, 10);
    const orig = await productService.getProductByIdOrSlug(productId, { includeInactive: true });
    if (!orig) throw notFound('Không tìm thấy sản phẩm nguồn để nhân bản');

    const newSku = orig.sku + '-C' + Math.floor(10 + Math.random() * 90);
    const newName = orig.name + ' (Bản Sao)';
    const newSlug = v.slugify(newName) + '-' + Date.now().toString().slice(-4);

    let cloneDisplayOrder = v.int(req.body?.displayOrder ?? req.body?.display_order, { min: 1 });
    if (!cloneDisplayOrder) {
      const maxOrderRes = await db.query('SELECT COALESCE(MAX(display_order), 0) + 1 AS next_order FROM Products');
      cloneDisplayOrder = Number(maxOrderRes.recordset[0]?.next_order ?? 1) || 1;
    }

    const insertRes = await db.query(`
      INSERT INTO Products (
        Sku, CarNumber, Name, Slug, CategoryId, Brand, Scale,
        PackagingType, PriceBox, PriceCard, DiscountPercent,
        Price, OldPrice, DepositAmount, DepositPercent, EditionNote,
        PreOrderDeadline, StockBox, StockCard, Stock, ImageUrl, Description, Status,
        IsFeatured, IsNew, IsActive, display_order,
        ribbon_label, ribbon_color, ribbon_rot, box_img_scale, card_img_scale, brand_logo_key, spec_attributes,
        CreatedAt, UpdatedAt
      )
      VALUES (
        @sku, @carNumber, @name, @slug, @categoryId, @brand, @scale,
        @packagingType, @priceBox, @priceCard, @discountPercent,
        @price, @oldPrice, @depositAmount, @depositPercent, @editionNote,
        @preOrderDeadline, @stockBox, @stockCard, @stock, @imageUrl, @description, @status,
        FALSE, TRUE, TRUE, @displayOrder,
        @ribbonLabel, @ribbonColor, @ribbonRot, @boxImgScale, @cardImgScale, @brandLogoKey, @specAttributes::jsonb,
        NOW(), NOW()
      )
      RETURNING ProductId
    `, {
      sku: newSku,
      carNumber: orig.carNumber,
      name: newName,
      slug: newSlug,
      categoryId: orig.categoryId,
      brand: orig.brand,
      scale: orig.scale,
      packagingType: orig.packagingType,
      priceBox: orig.priceBox,
      priceCard: orig.priceCard,
      discountPercent: orig.discountPercent,
      price: orig.price,
      oldPrice: orig.oldPrice,
      depositAmount: orig.depositAmount,
      depositPercent: orig.depositPercent || 30,
      editionNote: orig.editionNote,
      preOrderDeadline: orig.preOrderDeadline,
      stockBox: orig.stockBox || 0,
      stockCard: orig.stockCard || 0,
      stock: orig.stock,
      imageUrl: orig.imageUrl,
      description: orig.description,
      status: orig.status,
      displayOrder: cloneDisplayOrder,
      ribbonLabel: orig.ribbonLabel || null,
      ribbonColor: orig.ribbonColor || null,
      ribbonRot: orig.ribbonRot ?? 45,
      boxImgScale: orig.boxImgScale ?? 100,
      cardImgScale: orig.cardImgScale ?? 100,
      brandLogoKey: orig.brandLogoKey || null,
      specAttributes: JSON.stringify(orig.specAttributes || [])
    });

    const newId = Number(insertRes.recordset[0].ProductId ?? insertRes.recordset[0].productid);
    const clonedImages = Array.isArray(orig.images) && orig.images.length ? orig.images : [orig.imageUrl];
    await syncProductImages(newId, clonedImages);
    aiChatService.invalidateStoreCache();
    const cloned = await productService.getProductByIdOrSlug(newId, { includeInactive: true });
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'CLONE_PRODUCT',
      targetType: 'product',
      targetId: String(newId),
      summary: `Nhân bản sản phẩm #${productId} (${orig.sku}) -> #${newId} (${newSku})`
    });
    return created(res, cloned, `Đã nhân bản sản phẩm thành công với mã SKU mới: #${newSku}`);
  } catch (error) {
    next(error);
  }
});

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
        const chatOrderNotifyService = require('../services/chatOrderNotifyService');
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

// =====================================================================
// 4. QUẢN LÝ TÀI KHOẢN & PHÂN QUYỀN (CHỈ SUPER ADMIN)
// =====================================================================
function mapAdminUserRecord(u) {
  const totalSpent = Number(u.TotalSpent ?? u.totalspent ?? 0);
  const vip = orderService.getCustomerVipInfo(totalSpent);
  const addrType = String(u.address_type ?? u.AddressType ?? 'new').trim().toLowerCase() === 'old' ? 'old' : 'new';
  const email = String(u.Email ?? u.email ?? '').trim();
  const role = String(u.Role ?? u.role ?? 'customer').trim().toLowerCase();
  const superAdmin = isSuperAdmin({ Email: email, Role: role });
  const fixedSuperAdmin = isFixedSuperAdminEmail(email);
  const hasPin = Boolean(u.HasPin ?? u.haspin ?? u.hasPin ?? (u.admin_pin_hash ?? u.AdminPinHash));
  const userId = Number(u.UserId ?? u.userid);

  return {
    id: userId,
    userId,
    fullName: u.FullName ?? u.fullname ?? '',
    email,
    role,
    isSuperAdmin: superAdmin,
    is_super_admin: superAdmin,
    isFixedSuperAdmin: fixedSuperAdmin,
    avatarUrl: u.AvatarUrl ?? u.avatarurl ?? 'image/anh-clone.jpg',
    authProvider: u.AuthProvider ?? u.authprovider ?? 'local',
    phone: u.Phone ?? u.phone ?? '',
    address: u.Address ?? u.address ?? '',
    notes: u.admin_notes ?? u.AdminNotes ?? '',
    addressType: addrType,
    provinceCode: u.province_code ?? u.ProvinceCode ?? null,
    provinceName: u.province_name ?? u.ProvinceName ?? null,
    districtCode: addrType === 'old' ? (u.district_code ?? u.DistrictCode ?? null) : null,
    districtName: addrType === 'old' ? (u.district_name ?? u.DistrictName ?? null) : null,
    wardCode: u.ward_code ?? u.WardCode ?? null,
    wardName: u.ward_name ?? u.WardName ?? null,
    streetDetail: u.street_detail ?? u.StreetDetail ?? null,
    isActive: Boolean(u.IsActive ?? u.isactive ?? true),
    hasPin,
    pinLockedUntil: u.pin_locked_until ?? u.PinLockedUntil ?? null,
    totalOrders: Number(u.TotalOrders ?? u.totalorders ?? 0),
    totalSpent,
    points: Math.max(0, Number(u.loyalty_points ?? u.LoyaltyPoints ?? 0)),
    loyalty_points: Math.max(0, Number(u.loyalty_points ?? u.LoyaltyPoints ?? 0)),
    disable_seasonal_theme: Boolean(u.disable_seasonal_theme ?? u.DisableSeasonalTheme ?? false),
    lastActiveAt: u.last_active_at ?? u.LastActiveAt ?? null,
    vipLevel: vip.level,
    vipLabel: vip.label,
    createdAt: u.CreatedAt ?? u.createdat ?? null,
    lastLoginAt: u.LastLoginAt ?? u.lastloginat ?? null
  };
}

router.get('/users', requireSuperAdmin, async (req, res, next) => {
  try {
    const { search, role } = req.query;
    const conditions = [];
    const params = {};

    if (search && String(search).trim()) {
      conditions.push('(u.FullName ILIKE @search OR u.Email ILIKE @search OR u.Phone ILIKE @search)');
      params.search = `%${String(search).trim()}%`;
    }

    const cleanRole = String(role || 'all').trim().toLowerCase();
    if (cleanRole === 'admin' || cleanRole === 'customer') {
      conditions.push('LOWER(COALESCE(u.Role, \'customer\')) = @roleFilter');
      params.roleFilter = cleanRole;
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const result = await db.query(`
      SELECT u.UserId, u.FullName, u.Email, u.Role, u.AvatarUrl, u.AuthProvider, u.Phone, u.Address,
             u.admin_notes, u.is_super_admin, u.pin_locked_until,
             (u.admin_pin_hash IS NOT NULL AND TRIM(u.admin_pin_hash) <> '') AS "HasPin",
             u.address_type, u.province_code, u.province_name, u.district_code, u.district_name,
             u.ward_code, u.ward_name, u.street_detail,
             COALESCE(u.loyalty_points, 0)::int AS loyalty_points,
             u.disable_seasonal_theme, u.last_active_at,
             u.IsActive, u.CreatedAt, u.LastLoginAt,
             COALESCE(ord.total_orders, 0) AS "TotalOrders",
             COALESCE(ord.total_spent, 0) AS "TotalSpent"
      FROM Users u
      LEFT JOIN LATERAL (
        SELECT COUNT(o.OrderId) AS total_orders,
               COALESCE(SUM(
                 CASE WHEN UPPER(o.Status) = 'DELIVERED'
                      THEN GREATEST(0, COALESCE(o.Total, 0) - COALESCE(o.ShippingFee, 0))
                      ELSE 0
                 END
               ), 0) AS total_spent
        FROM Orders o
        WHERE o.UserId = u.UserId
      ) ord ON TRUE
      ${where}
      ORDER BY u.CreatedAt DESC
    `, params);

    const users = (result.recordset || []).map(mapAdminUserRecord);

    return ok(res, users, 'Lấy danh sách người dùng thành công', { count: users.length });
  } catch (error) {
    next(error);
  }
});

router.post('/users', requireSuperAdmin, async (req, res, next) => {
  try {
    const fullName = v.str(req.body?.fullName, 100);
    const email = v.str(req.body?.email, 150).toLowerCase();
    const password = String(req.body?.password || '');
    const phone = v.str(req.body?.phone, 20);
    const address = v.str(req.body?.address, 255);
    const notes = v.str(req.body?.notes ?? req.body?.adminNotes, 1000);
    const role = String(req.body?.role || 'customer').trim().toLowerCase();
    const pin = String(req.body?.pin ?? '').trim();

    if (fullName.length < 2) {
      throw badRequest('Họ tên tài khoản phải có ít nhất 2 ký tự');
    }
    if (!v.isEmail(email)) {
      throw badRequest('Địa chỉ Email không hợp lệ');
    }
    if (password.length < 6) {
      throw badRequest('Mật khẩu phải có ít nhất 6 ký tự');
    }
    if (phone && !v.isPhone(phone)) {
      throw badRequest('Số điện thoại không đúng định dạng Việt Nam');
    }
    if (!['customer', 'admin'].includes(role)) {
      throw badRequest('Vai trò chỉ chấp nhận "customer" hoặc "admin"');
    }
    if (role === 'admin' && !/^\d{6}$/.test(pin)) {
      throw badRequest('Tài khoản Admin bắt buộc có mã PIN gồm đúng 6 chữ số');
    }

    const dupCheck = await db.query('SELECT UserId FROM Users WHERE LOWER(TRIM(Email)) = @email LIMIT 1', { email });
    if (dupCheck.recordset && dupCheck.recordset.length > 0) {
      throw conflict(`Email "${email}" đã tồn tại trong hệ thống`);
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const adminPinHash = role === 'admin' ? await bcrypt.hash(pin, 10) : null;

    const insRes = await db.query(`
      INSERT INTO Users (
        FullName, Email, PasswordHash, Phone, Address, admin_notes,
        AuthProvider, Role, IsActive, is_super_admin, admin_pin_hash,
        pin_failed_attempts, pin_locked_until, AvatarUrl
      )
      VALUES (
        @fullName, @email, @passwordHash, @phone, @address, @notes,
        'local', @role, TRUE, FALSE, @adminPinHash,
        0, NULL, 'image/anh-clone.jpg'
      )
      RETURNING UserId, FullName, Email, Role, AvatarUrl, AuthProvider, Phone, Address,
                admin_notes, is_super_admin, pin_locked_until,
                (admin_pin_hash IS NOT NULL AND TRIM(admin_pin_hash) <> '') AS "HasPin",
                address_type, province_code, province_name, district_code, district_name,
                ward_code, ward_name, street_detail, IsActive, CreatedAt, LastLoginAt
    `, {
      fullName,
      email,
      passwordHash,
      phone: phone || null,
      address: address || null,
      notes: notes || null,
      role,
      adminPinHash
    });

    const sanitizedUser = mapAdminUserRecord(insRes.recordset[0]);
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: role === 'admin' ? 'CREATE_ADMIN' : 'CREATE_USER',
      targetType: 'user',
      targetId: String(sanitizedUser.userId),
      summary: `Tạo tài khoản ${role === 'admin' ? 'Admin' : 'Khách hàng'}: ${email} (${fullName})`
    });

    return created(
      res,
      sanitizedUser,
      role === 'admin'
        ? `Đã tạo tài khoản Admin "${fullName}" thành công!`
        : `Đã tạo tài khoản khách hàng "${fullName}" thành công!`
    );
  } catch (error) {
    next(error);
  }
});

router.put('/users/:id', requireSuperAdmin, async (req, res, next) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (!Number.isInteger(userId) || userId <= 0) throw badRequest('ID tài khoản không hợp lệ');

    const check = await db.query('SELECT * FROM Users WHERE UserId = @userId LIMIT 1', { userId });
    if (!check.recordset || check.recordset.length === 0) {
      throw notFound('Không tìm thấy tài khoản người dùng');
    }
    const existing = check.recordset[0];

    const fullName = req.body?.fullName !== undefined
      ? v.str(req.body.fullName, 100)
      : String(existing.FullName ?? existing.fullname ?? '').trim();
    const phone = req.body?.phone !== undefined
      ? v.str(req.body.phone, 20)
      : String(existing.Phone ?? existing.phone ?? '').trim();
    const address = req.body?.address !== undefined
      ? v.str(req.body.address, 255)
      : String(existing.Address ?? existing.address ?? '').trim();
    const notes = (req.body?.notes !== undefined || req.body?.adminNotes !== undefined)
      ? v.str(req.body.notes ?? req.body.adminNotes, 1000)
      : String(existing.admin_notes ?? existing.AdminNotes ?? '');

    if (fullName.length < 2) throw badRequest('Họ tên phải có ít nhất 2 ký tự');
    if (phone && !v.isPhone(phone)) throw badRequest('Số điện thoại không đúng định dạng Việt Nam');

    const targetEmail = String(existing.Email ?? existing.email ?? '').trim();
    const newPassword = req.body?.newPassword !== undefined ? String(req.body.newPassword || '') : '';
    const hasNewPassword = newPassword.length > 0;
    if (hasNewPassword) {
      if (isFixedSuperAdminEmail(targetEmail) && userId !== Number(req.dbUser.UserId)) {
        throw forbidden('Không thể đặt lại mật khẩu của Super Admin cố định khác.', 'PROTECTED_SUPER_ADMIN');
      }
      if (newPassword.length < 6) throw badRequest('Mật khẩu mới phải có ít nhất 6 ký tự');
    }

    const rawPoints = req.body?.loyaltyPoints !== undefined ? req.body.loyaltyPoints : req.body?.loyalty_points;
    const hasPointsUpdate = rawPoints !== undefined && rawPoints !== null && String(rawPoints).trim() !== '';
    let nextPoints = null;
    if (hasPointsUpdate) {
      const pNum = parseInt(rawPoints, 10);
      if (!Number.isFinite(pNum) || pNum < 0 || pNum > 10000000) {
        throw badRequest('Điểm tích lũy phải là số nguyên từ 0 đến 10.000.000');
      }
      nextPoints = pNum;
    }

    const unlockPin = Boolean(req.body?.unlockPin);
    const passwordHash = hasNewPassword ? await bcrypt.hash(newPassword, 10) : null;

    const setParts = [
      'FullName = @fullName',
      'Phone = @phone',
      'Address = @address',
      'admin_notes = @notes'
    ];
    const qParams = {
      userId,
      fullName,
      phone: phone || null,
      address: address || null,
      notes: notes || null
    };
    if (passwordHash) {
      setParts.push('PasswordHash = @passwordHash');
      qParams.passwordHash = passwordHash;
    }
    if (nextPoints !== null) {
      setParts.push('loyalty_points = @nextPoints');
      qParams.nextPoints = nextPoints;
    }
    if (unlockPin) {
      setParts.push('pin_failed_attempts = 0', 'pin_locked_until = NULL');
    }

    const updRes = await db.query(`
      UPDATE Users
      SET ${setParts.join(', ')}
      WHERE UserId = @userId
      RETURNING UserId, FullName, Email, Role, AvatarUrl, AuthProvider, Phone, Address,
                admin_notes, is_super_admin, pin_locked_until,
                COALESCE(loyalty_points, 0)::int AS loyalty_points,
                (admin_pin_hash IS NOT NULL AND TRIM(admin_pin_hash) <> '') AS "HasPin",
                address_type, province_code, province_name, district_code, district_name,
                ward_code, ward_name, street_detail, IsActive, CreatedAt, LastLoginAt
    `, qParams);

    const sanitizedUser = mapAdminUserRecord(updRes.recordset[0]);
    const extras = [];
    if (hasNewPassword) extras.push('đặt lại mật khẩu');
    if (nextPoints !== null) extras.push(`cập nhật điểm -> ${nextPoints}`);
    if (unlockPin) extras.push('mở khóa PIN');
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'UPDATE_USER',
      targetType: 'user',
      targetId: String(userId),
      summary: `Cập nhật tài khoản ${sanitizedUser.email} (${sanitizedUser.fullName})${extras.length ? ' [' + extras.join(', ') + ']' : ''}`
    });

    return ok(res, sanitizedUser, 'Đã cập nhật thông tin tài khoản thành công');
  } catch (error) {
    next(error);
  }
});

router.put('/users/:id/password', requireSuperAdmin, async (req, res, next) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (!Number.isInteger(userId) || userId <= 0) throw badRequest('ID tài khoản không hợp lệ');
    const password = String(req.body?.password ?? req.body?.newPassword ?? '');
    if (password.length < 6) throw badRequest('Mật khẩu mới phải có ít nhất 6 ký tự');

    const check = await db.query('SELECT UserId, FullName, Email FROM Users WHERE UserId = @userId LIMIT 1', { userId });
    if (!check.recordset || check.recordset.length === 0) throw notFound('Không tìm thấy tài khoản người dùng');
    const targetUser = check.recordset[0];
    const targetEmail = String(targetUser.Email ?? targetUser.email ?? '').trim();

    if (isFixedSuperAdminEmail(targetEmail) && userId !== Number(req.dbUser.UserId)) {
      throw forbidden('Không thể đặt lại mật khẩu của Super Admin cố định khác.', 'PROTECTED_SUPER_ADMIN');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    await db.query('UPDATE Users SET PasswordHash = @passwordHash WHERE UserId = @userId', { userId, passwordHash });

    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'RESET_USER_PASSWORD',
      targetType: 'user',
      targetId: String(userId),
      summary: `Super Admin đặt lại mật khẩu cho tài khoản ${targetEmail}`
    });

    return ok(res, { userId }, `Đã đặt lại mật khẩu mới cho "${targetUser.FullName || targetUser.fullname || targetEmail}" thành công!`);
  } catch (error) {
    next(error);
  }
});

router.put('/users/:id/role', requireSuperAdmin, async (req, res, next) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (!Number.isInteger(userId) || userId <= 0) throw badRequest('ID tài khoản không hợp lệ');

    const role = String(req.body?.role || '').trim().toLowerCase();
    const pin = String(req.body?.pin ?? '').trim();

    if (!role || !['admin', 'customer'].includes(role)) {
      throw badRequest('Vai trò không hợp lệ');
    }

    const check = await db.query('SELECT UserId, FullName, Email, Role, admin_pin_hash FROM Users WHERE UserId = @userId LIMIT 1', { userId });
    if (!check.recordset || check.recordset.length === 0) {
      throw notFound('Không tìm thấy tài khoản người dùng');
    }
    const targetUser = check.recordset[0];
    const targetEmail = String(targetUser.Email ?? targetUser.email ?? '').trim();
    const currentRole = String(targetUser.Role ?? targetUser.role ?? 'customer').trim().toLowerCase();

    if (isFixedSuperAdminEmail(targetEmail)) {
      throw forbidden('Không thể xóa, khóa hoặc hạ quyền tài khoản Super Admin cố định.', 'PROTECTED_SUPER_ADMIN');
    }

    if (userId === Number(req.dbUser.UserId) && role !== 'admin') {
      throw badRequest('Không thể tự hạ quyền Quản trị viên của chính tài khoản đang đăng nhập');
    }

    if (role === 'admin' && currentRole !== 'admin') {
      if (!/^\d{6}$/.test(pin)) {
        throw badRequest('Khi nâng quyền lên Admin, bắt buộc phải thiết lập mã PIN 6 chữ số');
      }
      const pinHash = await bcrypt.hash(pin, 10);
      await db.query(`
        UPDATE Users
        SET Role = 'admin',
            is_super_admin = FALSE,
            admin_pin_hash = @pinHash,
            pin_failed_attempts = 0,
            pin_locked_until = NULL
        WHERE UserId = @userId
      `, { userId, pinHash });

      await auditService.logAdminAction({
        req,
        adminUser: req.dbUser,
        action: 'PROMOTE_ADMIN',
        targetType: 'user',
        targetId: String(userId),
        summary: `Nâng quyền tài khoản ${targetEmail} lên Admin (đã cấp mã PIN 6 số)`
      });
      return ok(res, { userId, role: 'admin', hasPin: true }, 'Đã nâng quyền người dùng thành Admin');
    }

    if (role === 'customer' && currentRole === 'admin') {
      await db.query(`
        UPDATE Users
        SET Role = 'customer',
            is_super_admin = FALSE,
            admin_pin_hash = NULL,
            pin_failed_attempts = 0,
            pin_locked_until = NULL
        WHERE UserId = @userId
      `, { userId });

      await auditService.logAdminAction({
        req,
        adminUser: req.dbUser,
        action: 'DEMOTE_ADMIN',
        targetType: 'user',
        targetId: String(userId),
        summary: `Hạ quyền Admin ${targetEmail} về Khách hàng (đã xóa PIN quản trị)`
      });
      return ok(res, { userId, role: 'customer', hasPin: false }, 'Đã hạ quyền Admin về Khách hàng');
    }

    return ok(res, {
      userId,
      role: currentRole,
      hasPin: Boolean(targetUser.admin_pin_hash ?? targetUser.AdminPinHash)
    }, `Vai trò tài khoản hiện đang là "${currentRole.toUpperCase()}"`);
  } catch (error) {
    next(error);
  }
});

router.put('/users/:id/pin', requireSuperAdmin, async (req, res, next) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (!Number.isInteger(userId) || userId <= 0) throw badRequest('ID tài khoản không hợp lệ');

    const pin = String(req.body?.pin ?? '').trim();
    if (!/^\d{6}$/.test(pin)) {
      return res.status(400).json({
        success: false,
        error: 'Mã PIN mới phải gồm đúng 6 chữ số.',
        message: 'Mã PIN mới phải gồm đúng 6 chữ số.',
        code: 'INVALID_PIN_FORMAT',
        data: null
      });
    }

    const check = await db.query('SELECT UserId, FullName, Email, Role FROM Users WHERE UserId = @userId LIMIT 1', { userId });
    if (!check.recordset || check.recordset.length === 0) {
      throw notFound('Không tìm thấy tài khoản người dùng');
    }
    const targetUser = check.recordset[0];
    const targetRole = String(targetUser.Role ?? targetUser.role ?? 'customer').trim().toLowerCase();
    const targetEmail = String(targetUser.Email ?? targetUser.email ?? '').trim();

    if (targetRole !== 'admin') {
      throw badRequest('Chỉ có thể cài đặt hoặc đổi mã PIN cho tài khoản Quản trị viên (Admin)');
    }

    const pinHash = await bcrypt.hash(pin, 10);
    await db.query(`
      UPDATE Users
      SET admin_pin_hash = @pinHash,
          pin_failed_attempts = 0,
          pin_locked_until = NULL
      WHERE UserId = @userId
    `, { userId, pinHash });

    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'CHANGE_PIN',
      targetType: 'user',
      targetId: String(userId),
      summary: `Đặt lại / thay đổi mã PIN 6 số cho tài khoản ${targetEmail}`
    });

    return ok(res, { userId, hasPin: true }, `Đã cập nhật mã PIN 6 số cho "${targetUser.FullName || targetUser.fullname || targetEmail}" thành công!`);
  } catch (error) {
    next(error);
  }
});

router.put('/users/:id/status', requireSuperAdmin, async (req, res, next) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (!Number.isInteger(userId) || userId <= 0) throw badRequest('ID tài khoản không hợp lệ');

    const check = await db.query('SELECT UserId, FullName, Email, Role FROM Users WHERE UserId = @userId LIMIT 1', { userId });
    if (!check.recordset || check.recordset.length === 0) {
      throw notFound('Không tìm thấy tài khoản người dùng');
    }
    const targetUser = check.recordset[0];
    const targetEmail = String(targetUser.Email ?? targetUser.email ?? '').trim();

    if (isFixedSuperAdminEmail(targetEmail)) {
      throw forbidden('Không thể xóa, khóa hoặc hạ quyền tài khoản Super Admin cố định.', 'PROTECTED_SUPER_ADMIN');
    }

    if (userId === Number(req.dbUser.UserId)) {
      throw badRequest('Không thể tự khóa tài khoản của chính mình');
    }

    const { isActive } = req.body || {};
    const activeVal = Boolean(isActive);
    await db.query('UPDATE Users SET IsActive = @active WHERE UserId = @userId', { userId, active: activeVal });

    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: activeVal ? 'UNLOCK_USER' : 'LOCK_USER',
      targetType: 'user',
      targetId: String(userId),
      summary: `${activeVal ? 'Mở khóa' : 'Khóa'} tài khoản ${targetEmail}`
    });

    return ok(res, { userId, isActive: activeVal }, `Đã ${activeVal ? 'mở khóa' : 'khóa'} tài khoản người dùng thành công`);
  } catch (error) {
    next(error);
  }
});

router.delete('/users/:id', requireSuperAdmin, async (req, res, next) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (isNaN(userId) || userId <= 0) throw badRequest('ID tài khoản không hợp lệ');

    const check = await db.query('SELECT UserId, FullName, Email, Role FROM Users WHERE UserId = @userId LIMIT 1', { userId });
    if (!check.recordset || check.recordset.length === 0) {
      throw notFound('Không tìm thấy tài khoản người dùng');
    }
    const targetUser = check.recordset[0];
    const targetEmail = String(targetUser.Email ?? targetUser.email ?? '').trim();
    const targetRole = String(targetUser.Role ?? targetUser.role ?? 'customer').trim().toLowerCase();

    if (isFixedSuperAdminEmail(targetEmail)) {
      throw forbidden('Không thể xóa, khóa hoặc hạ quyền tài khoản Super Admin cố định.', 'PROTECTED_SUPER_ADMIN');
    }

    if (userId === Number(req.dbUser.UserId)) {
      throw badRequest('Không thể xóa tài khoản của chính mình đang đăng nhập');
    }

    // 1. Gỡ liên kết khóa ngoại tuần tự để bảo toàn hồ sơ đơn hàng & lịch sử chat
    try {
      await db.query('UPDATE Orders SET UserId = NULL WHERE UserId = @userId', { userId });
    } catch (_) {}
    try {
      await db.query('UPDATE OrderStatusHistory SET ChangedBy = NULL WHERE ChangedBy = @userId', { userId });
    } catch (_) {}
    try {
      await db.query('UPDATE chat_conversations SET user_id = NULL WHERE user_id = @userId', { userId });
    } catch (_) {}
    try {
      await db.query('UPDATE coupon_usages SET user_id = NULL WHERE user_id = @userId', { userId });
    } catch (_) {}

    // 2. Xóa các đánh giá và thông báo gắn riêng user
    try {
      await db.query('DELETE FROM ProductReviews WHERE UserId = @userId', { userId });
    } catch (_) {}
    try {
      await db.query('DELETE FROM notifications WHERE user_id = @userId', { userId });
    } catch (_) {}

    // 3. Xóa vĩnh viễn tài khoản khỏi bảng Users (cho phép xóa customer và subordinate admin)
    await db.query('DELETE FROM Users WHERE UserId = @userId', { userId });

    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'DELETE_USER',
      targetType: 'user',
      targetId: String(userId),
      summary: `Xóa tài khoản ${targetRole === 'admin' ? 'Admin phụ' : 'Khách hàng'}: ${targetEmail} (${targetUser.FullName || targetUser.fullname || ''})`
    });

    return ok(res, { userId }, `Đã xóa vĩnh viễn tài khoản "${targetUser.FullName || targetUser.fullname || targetEmail}" thành công`);
  } catch (error) {
    next(error);
  }
});

// Lấy Hồ sơ 360° đầy đủ: thông tin, đơn hàng (tách riêng theo UserId), lịch sử điểm VIP, hội thoại Chat AI & hành vi quan tâm
router.get('/users/:id/orders', requireSuperAdmin, async (req, res, next) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (isNaN(userId) || userId <= 0) throw badRequest('ID tài khoản không hợp lệ');

    const uCheck = await db.query(`
      SELECT UserId, FullName, Email, Phone, Address, Role, AvatarUrl, admin_notes, is_super_admin,
             address_type, province_name, district_name, ward_name, street_detail,
             COALESCE(loyalty_points, 0)::int AS loyalty_points,
             IsActive, CreatedAt, LastLoginAt, last_active_at
      FROM Users
      WHERE UserId = @userId
      LIMIT 1
    `, { userId });
    if (!uCheck.recordset || !uCheck.recordset.length) {
      throw notFound('Không tìm thấy tài khoản người dùng');
    }
    const user = uCheck.recordset[0];

    const [ordersRes, loyaltyRes, chatConvRes, interestsRes] = await Promise.all([
      orderService.listOrders({ userId, pageSize: 100 }),
      loyaltyService.getUserTransactions(userId, 30).catch(() => ({ balance: Number(user.loyalty_points || 0), transactions: [] })),
      db.query(`
        SELECT id, session_id, status, COALESCE(pending_admin_count, 0)::int AS pending_admin_count,
               COALESCE(unread_admin, 0)::int AS unread_admin, updated_at
        FROM chat_conversations
        WHERE user_id = @userId
        ORDER BY updated_at DESC NULLS LAST, id DESC
        LIMIT 1
      `, { userId }).catch(() => ({ recordset: [] })),
      db.query(`
        SELECT upc.product_id, upc.click_count, upc.last_clicked_at,
               p.SKU AS sku, p.Name AS name, p.ImageUrl AS image_url, p.Price AS price, p.Status AS status
        FROM user_product_clicks upc
        INNER JOIN Products p ON p.ProductId = upc.product_id
        WHERE upc.user_id = @userId
        ORDER BY upc.click_count DESC, upc.last_clicked_at DESC
        LIMIT 6
      `, { userId }).catch(() => ({ recordset: [] }))
    ]);

    const orders = ordersRes.items || [];
    let deliveredOrders = 0;
    let processingOrders = 0;
    let cancelledOrders = 0;
    let totalSpent = 0;
    let deliveredSpent = 0;
    let deliveredShippingTotal = 0;

    for (const o of orders) {
      const st = String(o.status || '').toUpperCase();
      const goods = Math.max(0, Number(o.total || 0) - Number(o.shippingFee || 0));
      if (st === 'CANCELLED') {
        cancelledOrders += 1;
      } else {
        totalSpent += goods;
        if (st === 'DELIVERED') {
          deliveredOrders += 1;
          deliveredSpent += goods;
          deliveredShippingTotal += Math.max(0, Number(o.shippingFee || 0));
        } else {
          processingOrders += 1;
        }
      }
    }

    const activeOrderCount = deliveredOrders + processingOrders;
    const avgOrderValue = activeOrderCount > 0 ? Math.round(totalSpent / activeOrderCount) : 0;
    const vip = orderService.getCustomerVipInfo(deliveredSpent);

    let chatData = { conversationId: null, status: null, pendingAdminCount: 0, recentMessages: [] };
    const convRow = chatConvRes.recordset?.[0];
    if (convRow && convRow.id) {
      const msgRes = await db.query(`
        SELECT id, sender_type, sender_name, message, is_escalation, created_at
        FROM chat_messages
        WHERE conversation_id = @cid
        ORDER BY id DESC
        LIMIT 15
      `, { cid: convRow.id }).catch(() => ({ recordset: [] }));
      chatData = {
        conversationId: Number(convRow.id),
        sessionId: convRow.session_id || null,
        status: convRow.status || 'bot_active',
        pendingAdminCount: Number(convRow.pending_admin_count || 0),
        updatedAt: convRow.updated_at || null,
        recentMessages: (msgRes.recordset || []).reverse().map(m => ({
          id: Number(m.id),
          senderType: m.sender_type,
          senderName: m.sender_name,
          message: m.message,
          isEscalation: Boolean(m.is_escalation),
          createdAt: m.created_at
        }))
      };
    }

    const topViewed = (interestsRes.recordset || []).map(r => ({
      productId: Number(r.product_id),
      sku: r.sku || '',
      name: r.name || '',
      imageUrl: r.image_url || '',
      price: Number(r.price || 0),
      status: r.status || 'in_stock',
      clickCount: Number(r.click_count || 0),
      lastClickedAt: r.last_clicked_at || null
    }));

    const loyaltyBalance = Number(loyaltyRes?.balance ?? user.loyalty_points ?? 0);
    const loyaltyTransactions = Array.isArray(loyaltyRes?.transactions) ? loyaltyRes.transactions : [];

    return ok(res, {
      user: {
        id: Number(user.UserId ?? user.userid),
        userId: Number(user.UserId ?? user.userid),
        fullName: user.FullName ?? user.fullname,
        email: user.Email ?? user.email,
        phone: user.Phone ?? user.phone,
        address: user.Address ?? user.address,
        addressType: user.address_type || 'new',
        role: user.Role ?? user.role ?? 'customer',
        avatarUrl: user.AvatarUrl ?? user.avatarurl ?? null,
        adminNotes: user.admin_notes || '',
        isSuperAdmin: Boolean(user.is_super_admin),
        loyaltyPoints: loyaltyBalance,
        isActive: Boolean(user.IsActive ?? user.isactive ?? true),
        createdAt: user.CreatedAt ?? user.createdat,
        lastLoginAt: user.LastLoginAt ?? user.lastloginat ?? null,
        lastActiveAt: user.last_active_at || null,
        totalOrders: orders.length,
        totalSpent: deliveredSpent,
        deliveredSpent,
        vipLevel: vip.level,
        vipLabel: vip.label
      },
      stats: {
        totalOrders: orders.length,
        deliveredOrders,
        processingOrders,
        cancelledOrders,
        totalSpent: deliveredSpent,
        deliveredSpent,
        goodsTotal: deliveredSpent,
        shippingFee: deliveredShippingTotal,
        allSpent: totalSpent,
        avgOrderValue,
        vipLevel: vip.level,
        vipLabel: vip.label
      },
      orders,
      loyalty: {
        balance: loyaltyBalance,
        transactions: loyaltyTransactions
      },
      chat: chatData,
      interests: {
        topViewed
      }
    }, 'Lấy hồ sơ 360° khách hàng thành công');
  } catch (error) {
    next(error);
  }
});

// =====================================================================
// 4B. NHẬT KÝ HOẠT ĐỘNG QUẢN TRỊ BẤT BIẾN ("HỘP ĐEN" — CHỈ SUPER ADMIN, CHỈ ĐỌC)
// =====================================================================
router.get('/audit-logs', requireSuperAdmin, async (req, res, next) => {
  try {
    const adminEmail = String(req.query.adminEmail || '').trim();
    const action = String(req.query.action || '').trim();
    const fromDate = String(req.query.fromDate || '').trim();
    const toDate = String(req.query.toDate || '').trim();
    const search = String(req.query.search || '').trim();
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const offset = (page - 1) * limit;

    if (fromDate && !/^\d{4}-\d{2}-\d{2}$/.test(fromDate)) {
      throw badRequest('Định dạng fromDate phải là YYYY-MM-DD');
    }
    if (toDate && !/^\d{4}-\d{2}-\d{2}$/.test(toDate)) {
      throw badRequest('Định dạng toDate phải là YYYY-MM-DD');
    }

    const conditions = [];
    const params = { limit, offset };

    if (adminEmail && adminEmail.toLowerCase() !== 'all') {
      conditions.push('LOWER(admin_email) = LOWER(@adminEmail)');
      params.adminEmail = adminEmail;
    }
    if (action && action.toLowerCase() !== 'all') {
      conditions.push('UPPER(action) = UPPER(@action)');
      params.action = action;
    }
    if (fromDate) {
      conditions.push("(created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date >= @fromDate::date");
      params.fromDate = fromDate;
    }
    if (toDate) {
      conditions.push("(created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date <= @toDate::date");
      params.toDate = toDate;
    }
    if (search) {
      conditions.push(`(
        admin_email ILIKE @search
        OR admin_name ILIKE @search
        OR action ILIKE @search
        OR COALESCE(target_type, '') ILIKE @search
        OR COALESCE(target_id, '') ILIKE @search
        OR summary ILIKE @search
      )`);
      params.search = `%${search}%`;
    }

    const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const countRes = await db.query(`SELECT COUNT(*)::int AS total FROM admin_audit_logs ${whereSql}`, params);
    const total = Number(countRes.recordset?.[0]?.total || 0);
    const totalPages = Math.max(1, Math.ceil(total / limit));

    const logsRes = await db.query(`
      SELECT id, admin_id, admin_email, admin_name, admin_role,
             action, target_type, target_id, summary, ip_address, created_at
      FROM admin_audit_logs
      ${whereSql}
      ORDER BY created_at DESC, id DESC
      LIMIT @limit OFFSET @offset
    `, params);

    const actorsRes = await db.query(`
      SELECT DISTINCT ON (LOWER(admin_email))
        admin_email, admin_name, admin_role
      FROM admin_audit_logs
      ORDER BY LOWER(admin_email), created_at DESC
    `);

    const actionsRes = await db.query(`
      SELECT DISTINCT action
      FROM admin_audit_logs
      ORDER BY action ASC
    `);

    const items = (logsRes.recordset || []).map(row => ({
      id: Number(row.id),
      adminId: row.admin_id != null ? Number(row.admin_id) : null,
      admin_id: row.admin_id != null ? Number(row.admin_id) : null,
      adminEmail: row.admin_email || '',
      admin_email: row.admin_email || '',
      adminName: row.admin_name || '',
      admin_name: row.admin_name || '',
      adminRole: row.admin_role || 'admin',
      admin_role: row.admin_role || 'admin',
      action: row.action || '',
      targetType: row.target_type || null,
      target_type: row.target_type || null,
      targetId: row.target_id || null,
      target_id: row.target_id || null,
      summary: row.summary || '',
      ipAddress: row.ip_address || '',
      ip_address: row.ip_address || '',
      createdAt: row.created_at,
      created_at: row.created_at
    }));

    const actors = (actorsRes.recordset || []).map(a => ({
      email: a.admin_email,
      name: a.admin_name || a.admin_email,
      role: a.admin_role || 'admin'
    }));

    const actions = (actionsRes.recordset || []).map(a => a.action).filter(Boolean);

    return ok(res, items, 'Lấy nhật ký hoạt động quản trị thành công', {
      pagination: { page, limit, total, totalPages },
      filters: { actors, actions }
    });
  } catch (error) {
    next(error);
  }
});

// =====================================================================
// 5. QUẢN LÝ BẢN TIN (NEWSLETTER SUBSCRIBERS — PHÂN CHỦ ĐỀ, CHỈNH SỬA & GỬI HÀNG LOẠT)
// =====================================================================
function parseNlJsonArr(raw, fallback = []) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    try { const p = JSON.parse(raw); return Array.isArray(p) ? p : fallback; } catch (_) { return fallback; }
  }
  return fallback;
}

function sanitizeNlTopics(raw) {
  const allowed = settingsService.NEWSLETTER_TOPIC_KEYS || ['preorder', 'lbwk', 'f1', 'ao_racing', 'promo'];
  const arr = Array.isArray(raw) ? raw : (typeof raw === 'string' && raw.trim() ? raw.split(',') : []);
  const out = [];
  for (const item of arr) {
    const k = String(item || '').trim().toLowerCase();
    if (allowed.includes(k) && !out.includes(k)) out.push(k);
  }
  return out.length ? out : ['preorder'];
}

function formatSubscriberRow(row) {
  const topics = sanitizeNlTopics(parseNlJsonArr(row.Topics ?? row.topics, ['preorder']));
  const waveHistory = parseNlJsonArr(row.WaveHistory ?? row.wavehistory, []);
  return {
    SubscriberId: row.SubscriberId ?? row.subscriberid,
    Email: row.Email ?? row.email,
    CreatedAt: row.CreatedAt ?? row.createdat,
    UpdatedAt: row.UpdatedAt ?? row.updatedat ?? row.CreatedAt ?? row.createdat,
    LastMailSentAt: row.LastMailSentAt ?? row.lastmailsentat ?? null,
    MailStatus: row.MailStatus ?? row.mailstatus ?? 'pending',
    Topics: topics,
    LastWave: row.LastWave ?? row.lastwave ?? '',
    WaveHistory: waveHistory,
    Note: row.Note ?? row.note ?? ''
  };
}

router.get('/subscribers', async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const topicFilter = String(req.query.topic || '').trim().toLowerCase();
    const clauses = [];
    const params = {};
    if (search) {
      clauses.push('(Email ILIKE @search OR COALESCE(LastWave, \'\') ILIKE @search OR COALESCE(Note, \'\') ILIKE @search)');
      params.search = `%${search}%`;
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const result = await db.query(`SELECT * FROM Newsletter ${where} ORDER BY COALESCE(UpdatedAt, CreatedAt) DESC, SubscriberId DESC`, params);
    const allRows = (result.recordset || []).map(formatSubscriberRow);

    const topicCounts = { all: allRows.length };
    for (const t of (settingsService.NEWSLETTER_TOPICS || [])) topicCounts[t.key] = 0;
    for (const s of allRows) {
      for (const k of s.Topics) {
        if (topicCounts[k] !== undefined) topicCounts[k] += 1;
      }
    }

    const filtered = (topicFilter && topicFilter !== 'all')
      ? allRows.filter(s => s.Topics.includes(topicFilter))
      : allRows;

    return ok(res, filtered, 'Lấy danh sách bản tin thành công', {
      count: filtered.length,
      totalAll: allRows.length,
      topicCounts
    });
  } catch (error) {
    next(error);
  }
});

router.put('/subscribers/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw badRequest('ID người đăng ký không hợp lệ');

    const existingRes = await db.query('SELECT * FROM Newsletter WHERE SubscriberId = @id LIMIT 1', { id });
    if (!existingRes.recordset || existingRes.recordset.length === 0) {
      throw notFound('Không tìm thấy email đăng ký bản tin');
    }
    const prev = formatSubscriberRow(existingRes.recordset[0]);

    const nextEmail = req.body.email !== undefined ? v.str(req.body.email, 150).toLowerCase() : prev.Email;
    if (!v.isEmail(nextEmail)) throw badRequest('Địa chỉ email không hợp lệ');
    const nextTopics = req.body.topics !== undefined ? sanitizeNlTopics(req.body.topics) : prev.Topics;
    const nextWave = req.body.lastWave !== undefined ? v.str(req.body.lastWave, 200) : prev.LastWave;
    const nextNote = req.body.note !== undefined ? v.str(req.body.note, 500) : prev.Note;

    if (nextEmail !== prev.Email.toLowerCase()) {
      const dup = await db.query('SELECT SubscriberId FROM Newsletter WHERE LOWER(Email) = @email AND SubscriberId <> @id LIMIT 1', { email: nextEmail, id });
      if (dup.recordset && dup.recordset.length > 0) {
        throw badRequest(`Email ${nextEmail} đã tồn tại trong danh sách đăng ký`);
      }
    }

    const nextHistory = [...prev.WaveHistory];
    if (nextWave && nextWave !== prev.LastWave) {
      const labelMap = new Map((settingsService.NEWSLETTER_TOPICS || []).map(t => [t.key, t.label]));
      nextHistory.unshift({
        wave: nextWave,
        primaryTopic: nextTopics[0],
        topics: nextTopics,
        topicLabels: nextTopics.map(k => labelMap.get(k) || k),
        subscribedAt: new Date().toISOString(),
        editedByAdmin: true
      });
      if (nextHistory.length > 20) nextHistory.length = 20;
    }

    const upd = await db.query(`
      UPDATE Newsletter
      SET Email = @email,
          Topics = CAST(@topics AS JSONB),
          LastWave = @lastWave,
          WaveHistory = CAST(@history AS JSONB),
          Note = @note,
          UpdatedAt = NOW()
      WHERE SubscriberId = @id
      RETURNING *
    `, {
      id,
      email: nextEmail,
      topics: JSON.stringify(nextTopics),
      lastWave: nextWave || null,
      history: JSON.stringify(nextHistory),
      note: nextNote || null
    });

    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'UPDATE_SUBSCRIBER',
      targetType: 'subscriber',
      targetId: String(id),
      summary: `Cập nhật đăng ký bản tin ${nextEmail} (Chủ đề: ${nextTopics.join(', ')})`
    });

    return ok(res, formatSubscriberRow(upd.recordset[0]), 'Đã cập nhật thông tin đăng ký nhận tin');
  } catch (error) {
    next(error);
  }
});

router.post('/subscribers/bulk-send', async (req, res, next) => {
  try {
    const rawIds = Array.isArray(req.body.subscriberIds) ? req.body.subscriberIds : [];
    const ids = [...new Set(rawIds.map(x => parseInt(x, 10)).filter(n => Number.isInteger(n) && n > 0))];
    if (!ids.length) throw badRequest('Vui lòng chọn ít nhất 1 email để gửi');
    if (ids.length > 100) throw badRequest('Mỗi lần gửi tối đa 100 email để đảm bảo ổn định SMTP');

    const mode = req.body.mode === 'specific_topic' ? 'specific_topic' : 'match_topic';
    const topicKeys = settingsService.NEWSLETTER_TOPIC_KEYS || ['preorder', 'lbwk', 'f1', 'ao_racing', 'promo'];
    const specificKey = topicKeys.includes(String(req.body.topicKey || '').toLowerCase())
      ? String(req.body.topicKey).toLowerCase()
      : 'preorder';

    const settings = await settingsService.getAll(true);
    const topicsCfg = settingsService.normalizeNewsletterTopicsConfig(settings.newsletter_topics_config, settings);
    const topicLabelMap = new Map((settingsService.NEWSLETTER_TOPICS || []).map(t => [t.key, t.label]));

    const override = req.body.customOverride && typeof req.body.customOverride === 'object' ? req.body.customOverride : null;
    const rowsRes = await db.query(
      `SELECT * FROM Newsletter WHERE SubscriberId = ANY($1::int[]) ORDER BY SubscriberId DESC`,
      [ids]
    );
    const targets = (rowsRes.recordset || []).map(formatSubscriberRow);
    if (!targets.length) throw badRequest('Không tìm thấy email hợp lệ nào trong danh sách đã chọn');

    const results = [];
    let sentCount = 0;
    let failedCount = 0;
    let smtpNotConfigured = false;

    const CONCURRENCY = 3;
    for (let i = 0; i < targets.length; i += CONCURRENCY) {
      const chunk = targets.slice(i, i + CONCURRENCY);
      const chunkRes = await Promise.all(chunk.map(async (sub) => {
        const chosenTopicKey = mode === 'specific_topic' ? specificKey : (sub.Topics[0] || 'preorder');
        const baseTpl = topicsCfg[chosenTopicKey] || topicsCfg.preorder;
        const batchName = (mode === 'specific_topic' && override?.batchName)
          ? v.str(override.batchName, 200)
          : baseTpl.batchName;
        const subject = (mode === 'specific_topic' && override?.subject)
          ? v.str(override.subject, 250)
          : baseTpl.subject;
        const body = (mode === 'specific_topic' && override?.body)
          ? v.str(override.body, 10000)
          : baseTpl.body;
        const topicName = mode === 'specific_topic'
          ? (topicLabelMap.get(chosenTopicKey) || chosenTopicKey)
          : sub.Topics.map(k => topicLabelMap.get(k) || k).join(', ');

        const mailRes = await mailService.sendNewsletterWelcomeEmail(sub.Email, {
          ...settings,
          newsletter_batch_name: batchName,
          newsletter_mail_subject: subject,
          newsletter_mail_body: body,
          topicName
        });

        const okSent = Boolean(mailRes.sent);
        if (okSent) sentCount += 1;
        else {
          failedCount += 1;
          if (mailRes.error === 'SMTP_NOT_CONFIGURED') smtpNotConfigured = true;
        }

        const nextStatus = okSent ? 'sent' : (mailRes.error === 'SMTP_NOT_CONFIGURED' ? 'pending_smtp' : 'failed');
        const nextHistory = [...sub.WaveHistory];
        if (okSent) {
          nextHistory.unshift({
            wave: batchName,
            primaryTopic: chosenTopicKey,
            topics: mode === 'specific_topic' ? [chosenTopicKey] : sub.Topics,
            topicLabels: [topicName],
            subscribedAt: new Date().toISOString(),
            sentByAdminCampaign: true
          });
          if (nextHistory.length > 20) nextHistory.length = 20;
        }

        await db.query(`
          UPDATE Newsletter
          SET LastMailSentAt = CASE WHEN @sent THEN NOW() ELSE LastMailSentAt END,
              MailStatus = @status,
              LastWave = CASE WHEN @sent THEN @lastWave ELSE LastWave END,
              WaveHistory = CAST(@history AS JSONB),
              UpdatedAt = NOW()
          WHERE SubscriberId = @id
        `, {
          id: sub.SubscriberId,
          sent: okSent,
          status: nextStatus,
          lastWave: batchName,
          history: JSON.stringify(nextHistory)
        }).catch(() => {});

        return {
          subscriberId: sub.SubscriberId,
          email: sub.Email,
          topicKey: chosenTopicKey,
          batchName,
          sent: okSent,
          error: mailRes.error || null
        };
      }));
      results.push(...chunkRes);
    }

    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'BULK_SEND_NEWSLETTER',
      targetType: 'newsletter_campaign',
      targetId: mode === 'specific_topic' ? specificKey : 'match_topic',
      summary: `Gửi chiến dịch email (${mode === 'specific_topic' ? specificKey : 'đúng chủ đề từng khách'}): thành công ${sentCount}/${targets.length}`
    });

    const msg = smtpNotConfigured
      ? 'Máy chủ chưa cấu hình EMAIL_USER / EMAIL_PASS để gửi SMTP'
      : `Đã gửi thành công ${sentCount}/${targets.length} email${failedCount > 0 ? ` (${failedCount} lỗi)` : ''}!`;

    return ok(res, { total: targets.length, sentCount, failedCount, smtpNotConfigured, results }, msg);
  } catch (error) {
    next(error);
  }
});

router.delete('/subscribers/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const existing = await db.query('SELECT Email FROM Newsletter WHERE SubscriberId = @id LIMIT 1', { id });
    const subEmail = existing.recordset?.[0]?.Email || existing.recordset?.[0]?.email || '';
    await db.query('DELETE FROM Newsletter WHERE SubscriberId = @id', { id });
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'DELETE_SUBSCRIBER',
      targetType: 'subscriber',
      targetId: String(id),
      summary: `Xóa email đăng ký nhận tin ${subEmail || `#${id}`}`
    });
    return ok(res, { subscriberId: id }, 'Đã xóa email khỏi danh sách đăng ký nhận tin');
  } catch (error) {
    next(error);
  }
});

// Lấy mẫu email bản tin mở cọc (hỗ trợ đa chủ đề)
router.get('/newsletter-template', async (req, res, next) => {
  try {
    const settings = settingsService.getAll ? await settingsService.getAll(true) : {};
    const templates = settingsService.normalizeNewsletterTopicsConfig(settings.newsletter_topics_config, settings);
    return ok(res, {
      topics: settingsService.NEWSLETTER_TOPICS,
      templates,
      batchName: templates.preorder.batchName,
      subject: templates.preorder.subject,
      body: templates.preorder.body
    }, 'Lấy mẫu email bản tin thành công');
  } catch (error) {
    next(error);
  }
});

// Lưu mẫu email bản tin theo từng chủ đề
router.put('/newsletter-template', async (req, res, next) => {
  try {
    const topicKeys = settingsService.NEWSLETTER_TOPIC_KEYS || ['preorder', 'lbwk', 'f1', 'ao_racing', 'promo'];
    const rawKey = String(req.body.topicKey || 'preorder').trim().toLowerCase();
    const topicKey = topicKeys.includes(rawKey) ? rawKey : 'preorder';

    const batchName = v.str(req.body.batchName ?? req.body.newsletter_batch_name, 200);
    const subject = v.str(req.body.subject ?? req.body.newsletter_mail_subject, 250);
    const body = v.str(req.body.body ?? req.body.newsletter_mail_body, 10000);

    if (!subject) throw badRequest('Vui lòng nhập tiêu đề email (Subject)');
    if (!body) throw badRequest('Vui lòng nhập nội dung email');

    const currentSettings = await settingsService.getAll(true);
    const templates = settingsService.normalizeNewsletterTopicsConfig(currentSettings.newsletter_topics_config, currentSettings);
    templates[topicKey] = {
      batchName: batchName || templates[topicKey].batchName,
      subject,
      body
    };

    const updatePayload = {
      newsletter_topics_config: templates
    };
    if (topicKey === 'preorder') {
      updatePayload.newsletter_batch_name = templates.preorder.batchName;
      updatePayload.newsletter_mail_subject = templates.preorder.subject;
      updatePayload.newsletter_mail_body = templates.preorder.body;
    }

    const updated = await settingsService.update(updatePayload);
    const savedTemplates = settingsService.normalizeNewsletterTopicsConfig(updated.newsletter_topics_config, updated);

    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'UPDATE_NEWSLETTER_TEMPLATE',
      targetType: 'newsletter_template',
      targetId: topicKey,
      summary: `Cập nhật mẫu email bản tin [${topicKey}]: "${subject.slice(0, 80)}"`
    });
    return ok(res, {
      topicKey,
      topics: settingsService.NEWSLETTER_TOPICS,
      templates: savedTemplates,
      batchName: savedTemplates[topicKey].batchName,
      subject: savedTemplates[topicKey].subject,
      body: savedTemplates[topicKey].body
    }, `Đã lưu mẫu email cho chủ đề thành công`);
  } catch (error) {
    next(error);
  }
});

// Gửi thử mẫu email bản tin theo chủ đề
router.post('/newsletter-template/test', async (req, res, next) => {
  try {
    const testEmail = v.str(req.body.testEmail || req.body.email, 150).toLowerCase();
    if (!v.isEmail(testEmail)) {
      throw badRequest('Vui lòng nhập địa chỉ email nhận thử hợp lệ');
    }
    const topicKeys = settingsService.NEWSLETTER_TOPIC_KEYS || ['preorder', 'lbwk', 'f1', 'ao_racing', 'promo'];
    const rawKey = String(req.body.topicKey || 'preorder').trim().toLowerCase();
    const topicKey = topicKeys.includes(rawKey) ? rawKey : 'preorder';
    const topicMeta = (settingsService.NEWSLETTER_TOPICS || []).find(t => t.key === topicKey);

    const settings = settingsService.getAll ? await settingsService.getAll() : {};
    const templates = settingsService.normalizeNewsletterTopicsConfig(settings.newsletter_topics_config, settings);
    const tpl = templates[topicKey] || templates.preorder;

    const merged = {
      ...settings,
      newsletter_batch_name: v.str(req.body.batchName, 200) || tpl.batchName,
      newsletter_mail_subject: v.str(req.body.subject, 250) || tpl.subject,
      newsletter_mail_body: v.str(req.body.body, 10000) || tpl.body,
      topicName: topicMeta ? topicMeta.label : topicKey
    };
    const result = await mailService.sendNewsletterWelcomeEmail(testEmail, merged);
    if (!result.sent) {
      return res.status(502).json({
        success: false,
        message: result.error === 'SMTP_NOT_CONFIGURED'
          ? 'Máy chủ chưa cấu hình EMAIL_USER / EMAIL_PASS để gửi SMTP'
          : `Không gửi được email thử: ${result.error || 'Lỗi SMTP'}`,
        data: result
      });
    }
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'TEST_NEWSLETTER_TEMPLATE',
      targetType: 'newsletter_template',
      targetId: `${topicKey}:${testEmail}`,
      summary: `Gửi thử email bản tin [${topicKey}] tới ${testEmail}`
    });
    return ok(res, result, `Đã gửi thử email chủ đề "${merged.topicName}" tới ${testEmail}`);
  } catch (error) {
    next(error);
  }
});

// =====================================================================
// 6. THIẾT LẬP CỬA HÀNG (STORE SETTINGS — CHỈ SUPER ADMIN)
// =====================================================================
router.get('/settings', requireSuperAdmin, async (req, res, next) => {
  try {
    const settings = settingsService.getAll ? await settingsService.getAll() : {};
    return ok(res, settings, 'Lấy thiết lập hệ thống thành công');
  } catch (error) {
    next(error);
  }
});

router.put('/settings', requireSuperAdmin, async (req, res, next) => {
  try {
    const updated = settingsService.update ? await settingsService.update(req.body) : req.body;
    aiChatService.invalidateStoreCache();
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'UPDATE_SETTINGS',
      targetType: 'settings',
      targetId: 'store',
      summary: `Cập nhật thiết lập cửa hàng (${Object.keys(req.body || {}).join(', ') || 'store'})`
    });
    return ok(res, updated, 'Đã cập nhật thiết lập cửa hàng thành công!');
  } catch (error) {
    next(error);
  }
});

// =====================================================================
// 6A. MẪU RIBBON & LOGO TÙY CHỈNH (ĐỒNG BỘ GIỮA MỌI MÁY ADMIN QUA SETTINGS)
// =====================================================================
router.get('/ribbon-presets', async (req, res, next) => {
  try {
    const all = await settingsService.getAll(true);
    return ok(res, {
      custom_ribbon_presets: Array.isArray(all.custom_ribbon_presets) ? all.custom_ribbon_presets : [],
      custom_ribbon_logos: Array.isArray(all.custom_ribbon_logos) ? all.custom_ribbon_logos : []
    }, 'Lấy danh sách mẫu Ribbon & Logo thành công');
  } catch (error) {
    next(error);
  }
});

router.put('/ribbon-presets', async (req, res, next) => {
  try {
    const patch = {};
    if (req.body?.custom_ribbon_presets !== undefined) patch.custom_ribbon_presets = req.body.custom_ribbon_presets;
    if (req.body?.custom_ribbon_logos !== undefined) patch.custom_ribbon_logos = req.body.custom_ribbon_logos;
    const updated = await settingsService.update(patch);
    return ok(res, {
      custom_ribbon_presets: Array.isArray(updated.custom_ribbon_presets) ? updated.custom_ribbon_presets : [],
      custom_ribbon_logos: Array.isArray(updated.custom_ribbon_logos) ? updated.custom_ribbon_logos : []
    }, 'Đã lưu mẫu Ribbon & Logo lên máy chủ!');
  } catch (error) {
    next(error);
  }
});

// =====================================================================
// 6B. CHỦ ĐỀ GIAO DIỆN (KÈM CHATBOX) & MENU / BANNER CMS
// =====================================================================
router.get('/settings/appearance', async (req, res, next) => {
  try {
    const all = await settingsService.getAll();
    return ok(res, {
      store_theme_config: all.store_theme_config,
      store_menu_config: all.store_menu_config,
      hero_banners_config: all.hero_banners_config
    }, 'Lấy cấu hình giao diện & menu CMS thành công');
  } catch (error) {
    next(error);
  }
});

router.put('/settings/appearance', async (req, res, next) => {
  try {
    const isReset = Boolean(req.body?.reset) || String(req.body?.action || '').toLowerCase() === 'reset';
    const isHeroOnly = req.body?.hero_banners_config !== undefined || req.body?.resetHeroBanners === true;
    const updated = await settingsService.updateAppearance(req.body);
    aiChatService.invalidateStoreCache();
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: isReset ? 'RESET_THEME_DEFAULT' : (isHeroOnly ? 'UPDATE_HERO_BANNERS' : 'UPDATE_APPEARANCE'),
      targetType: 'appearance',
      targetId: isHeroOnly ? 'hero_banners' : (updated.store_theme_config?.theme_key || 'default'),
      summary: isReset
        ? 'Khôi phục giao diện Storefront & Chatbox về mặc định (default)'
        : (isHeroOnly
          ? `Cập nhật Hero Banners (${updated.hero_banners_config?.slides?.length || 0} slide, autoplay=${updated.hero_banners_config?.autoplay_seconds ?? 6}s)`
          : `Cập nhật giao diện/menu CMS (theme=${updated.store_theme_config?.theme_key}, effects=${updated.store_theme_config?.enable_effects}, theme_chatbot=${updated.store_theme_config?.theme_chatbot})`)
    });
    return ok(res, updated, isReset ? 'Đã khôi phục giao diện & Chatbox về mặc định!' : 'Cập nhật giao diện & Hero Banner thành công!');
  } catch (error) {
    next(error);
  }
});

// =====================================================================
// 6C. QUẢN LÝ QUẢNG CÁO THEO THỨ TỰ & THỜI HẠN (store_ads)
// =====================================================================
router.get('/ads', async (req, res, next) => {
  try {
    const ads = await adService.listAdminAds();
    return ok(res, ads, 'Lấy danh sách quảng cáo thành công');
  } catch (error) {
    next(error);
  }
});

router.post('/ads', async (req, res, next) => {
  try {
    const body = { ...(req.body || {}) };
    const rawImg = body.image_url ?? body.imageUrl;
    if (rawImg) {
      const persisted = await persistImageIfBase64(rawImg, 'ad');
      body.image_url = persisted || rawImg;
    }
    const createdAd = await adService.createAd(body);
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'CREATE_AD',
      targetType: 'store_ad',
      targetId: String(createdAd?.id || ''),
      summary: `Tạo quảng cáo "${createdAd?.title}" (sort=${createdAd?.sort_order}, end=${createdAd?.end_at_vn || 'không giới hạn'})`
    });
    return created(res, createdAd, 'Tạo quảng cáo thành công!');
  } catch (error) {
    next(error);
  }
});

router.put('/ads/reorder', async (req, res, next) => {
  try {
    const orderedIds = req.body?.orderedIds || req.body?.ordered_ids || req.body?.ids;
    const ads = await adService.reorderAds(orderedIds);
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'REORDER_ADS',
      targetType: 'store_ad',
      targetId: 'reorder',
      summary: `Sắp xếp thứ tự ${ads.length} quảng cáo`
    });
    return ok(res, ads, 'Cập nhật thứ tự quảng cáo thành công!');
  } catch (error) {
    next(error);
  }
});

router.put('/ads/:id', async (req, res, next) => {
  try {
    const body = { ...(req.body || {}) };
    const rawImg = body.image_url ?? body.imageUrl;
    if (rawImg !== undefined && rawImg) {
      const persisted = await persistImageIfBase64(rawImg, `ad_${req.params.id}`);
      body.image_url = persisted || rawImg;
    }
    const updatedAd = await adService.updateAd(req.params.id, body);
    if (!updatedAd) throw notFound('Không tìm thấy quảng cáo');
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'UPDATE_AD',
      targetType: 'store_ad',
      targetId: String(updatedAd.id),
      summary: `Cập nhật quảng cáo #${updatedAd.id} "${updatedAd.title}" (active=${updatedAd.is_active})`
    });
    return ok(res, updatedAd, 'Cập nhật quảng cáo thành công!');
  } catch (error) {
    next(error);
  }
});

router.delete('/ads/:id', async (req, res, next) => {
  try {
    const deletedAd = await adService.deleteAd(req.params.id);
    if (!deletedAd) throw notFound('Không tìm thấy quảng cáo để xóa');
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'DELETE_AD',
      targetType: 'store_ad',
      targetId: String(req.params.id),
      summary: `Xóa quảng cáo #${req.params.id} "${deletedAd.title || ''}"`
    });
    return ok(res, { id: Number(req.params.id) }, 'Đã xóa quảng cáo thành công!');
  } catch (error) {
    next(error);
  }
});

// =====================================================================
// 7. QUẢN LÝ MÃ GIẢM GIÁ & VOUCHER (COUPON MANAGEMENT)
// =====================================================================
router.get('/coupons', async (req, res, next) => {
  try {
    const [list, vipCountsRes] = await Promise.all([
      couponService.listAdminCoupons(),
      db.query(`
        SELECT
          COUNT(*) FILTER (WHERE spent <= 200000)::int AS vip1,
          COUNT(*) FILTER (WHERE spent > 200000 AND spent <= 500000)::int AS vip2,
          COUNT(*) FILTER (WHERE spent > 500000 AND spent <= 1000000)::int AS vip3,
          COUNT(*) FILTER (WHERE spent > 1000000 AND spent <= 5000000)::int AS vip4,
          COUNT(*) FILTER (WHERE spent > 5000000)::int AS vip5
        FROM (
          SELECT
            u.UserId,
            COALESCE(SUM(CASE WHEN o.Status IN ('DELIVERED', 'COMPLETED') THEN GREATEST(0, COALESCE(o.Total, 0) - COALESCE(o.ShippingFee, 0)) ELSE 0 END), 0)::numeric AS spent
          FROM Users u
          LEFT JOIN Orders o ON o.UserId = u.UserId
          WHERE LOWER(COALESCE(u.Role, 'customer')) = 'customer'
          GROUP BY u.UserId
        ) t
      `).catch(() => ({ recordset: [] }))
    ]);
    const vc = vipCountsRes.recordset?.[0] || {};
    return res.status(200).json({
      success: true,
      data: list,
      vipTiers: couponService.VIP_TIER_COUPONS,
      vipTierCounts: {
        1: Number(vc.vip1 || 0),
        2: Number(vc.vip2 || 0),
        3: Number(vc.vip3 || 0),
        4: Number(vc.vip4 || 0),
        5: Number(vc.vip5 || 0)
      }
    });
  } catch (error) {
    next(error);
  }
});

router.post('/coupons', async (req, res, next) => {
  try {
    const coupon = await couponService.createCoupon(req.body);
    aiChatService.invalidateStoreCache();
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'CREATE_VOUCHER',
      targetType: 'coupon',
      targetId: String(coupon.couponId || coupon.id || coupon.code),
      summary: `Tạo voucher "${coupon.code}" (${coupon.discountType === 'percent' ? `${coupon.discountValue}%` : `${coupon.discountValue}đ`})`
    });
    return res.status(201).json({
      success: true,
      message: `Tạo mã giảm giá "${coupon.code}" thành công!`,
      data: coupon
    });
  } catch (error) {
    next(error);
  }
});

router.put('/coupons/:id', async (req, res, next) => {
  try {
    const coupon = await couponService.updateCoupon(req.params.id, req.body);
    if (!coupon) throw notFound('Không tìm thấy mã giảm giá để cập nhật');
    aiChatService.invalidateStoreCache();
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'UPDATE_VOUCHER',
      targetType: 'coupon',
      targetId: String(coupon.couponId || coupon.id || req.params.id),
      summary: `Cập nhật voucher "${coupon.code}" (${coupon.isActive ? 'kích hoạt' : 'tạm tắt'})`
    });
    return res.status(200).json({
      success: true,
      message: 'Cập nhật mã giảm giá thành công!',
      data: coupon
    });
  } catch (error) {
    next(error);
  }
});

router.delete('/coupons/:id', async (req, res, next) => {
  try {
    const existing = await couponService.listAdminCoupons().then(
      list => list.find(c => Number(c.couponId || c.id) === Number(req.params.id))
    ).catch(() => null);
    await couponService.deleteCoupon(req.params.id);
    aiChatService.invalidateStoreCache();
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'DELETE_VOUCHER',
      targetType: 'coupon',
      targetId: String(req.params.id),
      summary: `Xóa voucher ${existing ? `"${existing.code}"` : `#${req.params.id}`}`
    });
    return res.status(200).json({
      success: true,
      message: 'Đã xóa mã giảm giá thành công!'
    });
  } catch (error) {
    next(error);
  }
});

// =====================================================================
// 8. THEO DÕI HÀNH VI KHÁCH HÀNG NHẸ (CHỈ SUPER ADMIN)
// =====================================================================
router.get('/user-insights', requireSuperAdmin, async (req, res, next) => {
  try {
    const data = await trackingService.getSuperAdminUserInsights({
      search: req.query.search,
      page: req.query.page,
      limit: req.query.limit,
      topLimit: req.query.topLimit,
      productFilter: req.query.productFilter,
      productSearch: req.query.productSearch,
      productSort: req.query.productSort,
      customerSegment: req.query.customerSegment
    });
    return ok(res, data, 'Lấy thống kê hành vi khách hàng thành công');
  } catch (error) {
    next(error);
  }
});

// =====================================================================
// 9. QUẢN LÝ ĐIỂM TÍCH LŨY, NHIỆM VỤ & QUÀ ĐỔI (ADMIN + AUDIT LOG)
// =====================================================================
router.get('/loyalty/dashboard', async (req, res, next) => {
  try {
    const data = await loyaltyService.getAdminDashboard();
    return ok(res, data, 'OK');
  } catch (error) {
    next(error);
  }
});

router.put('/loyalty/config', async (req, res, next) => {
  try {
    const cfg = await loyaltyService.updateConfig(req.body || {});
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'UPDATE_LOYALTY_CONFIG',
      targetType: 'loyalty_config',
      targetId: 'loyalty_config',
      summary: `Cập nhật cấu hình điểm tích lũy: welcome=${cfg.welcome_first_login_points}, login=${cfg.daily_login_points}, browse15s=${cfg.daily_browse_15s_points}, order=${cfg.order_placed_points}, delivered=${cfg.order_delivered_points}`
    });
    return ok(res, cfg, 'Cập nhật cấu hình điểm thưởng thành công!');
  } catch (error) {
    next(error);
  }
});

router.post('/loyalty/missions', async (req, res, next) => {
  try {
    const createdMission = await loyaltyService.createMission(req.body || {});
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'CREATE_LOYALTY_MISSION',
      targetType: 'loyalty_mission',
      targetId: String(createdMission.id),
      summary: `Tạo nhiệm vụ "${createdMission.title}" (${createdMission.code}, +${createdMission.points_reward} điểm)`
    });
    return created(res, createdMission, 'Tạo nhiệm vụ tích điểm thành công!');
  } catch (error) {
    next(error);
  }
});

router.put('/loyalty/missions/:id', async (req, res, next) => {
  try {
    const updated = await loyaltyService.updateMission(req.params.id, req.body || {});
    if (!updated) throw notFound('Không tìm thấy nhiệm vụ');
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'UPDATE_LOYALTY_MISSION',
      targetType: 'loyalty_mission',
      targetId: String(updated.id),
      summary: `Cập nhật nhiệm vụ "${updated.title}" (${updated.code}, ${updated.points_reward} điểm, active=${updated.is_active})`
    });
    return ok(res, updated, 'Cập nhật nhiệm vụ thành công!');
  } catch (error) {
    next(error);
  }
});

router.delete('/loyalty/missions/:id', async (req, res, next) => {
  try {
    const deleted = await loyaltyService.deleteMission(req.params.id);
    if (!deleted) throw notFound('Không tìm thấy nhiệm vụ để xóa');
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'DELETE_LOYALTY_MISSION',
      targetType: 'loyalty_mission',
      targetId: String(req.params.id),
      summary: `Xóa nhiệm vụ "${deleted.title || ''}" (${deleted.code || ''})`
    });
    return ok(res, deleted, 'Đã xóa nhiệm vụ thành công!');
  } catch (error) {
    next(error);
  }
});

router.post('/loyalty/rewards', async (req, res, next) => {
  try {
    const createdItem = await loyaltyService.createReward(req.body || {});
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'CREATE_LOYALTY_REWARD',
      targetType: 'loyalty_reward',
      targetId: String(createdItem.id),
      summary: `Tạo quà đổi điểm "${createdItem.title}" (${createdItem.reward_type}, ${createdItem.points_cost} điểm)`
    });
    return created(res, createdItem, 'Tạo quà đổi điểm thành công!');
  } catch (error) {
    next(error);
  }
});

router.put('/loyalty/rewards/:id', async (req, res, next) => {
  try {
    const updated = await loyaltyService.updateReward(req.params.id, req.body || {});
    if (!updated) throw notFound('Không tìm thấy quà đổi điểm');
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'UPDATE_LOYALTY_REWARD',
      targetType: 'loyalty_reward',
      targetId: String(updated.id),
      summary: `Cập nhật quà đổi "${updated.title}" (${updated.points_cost} điểm, active=${updated.is_active})`
    });
    return ok(res, updated, 'Cập nhật quà đổi điểm thành công!');
  } catch (error) {
    next(error);
  }
});

router.delete('/loyalty/rewards/:id', async (req, res, next) => {
  try {
    const deleted = await loyaltyService.deleteReward(req.params.id);
    if (!deleted) throw notFound('Không tìm thấy quà đổi điểm để xóa');
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'DELETE_LOYALTY_REWARD',
      targetType: 'loyalty_reward',
      targetId: String(req.params.id),
      summary: `Xóa quà đổi điểm #${req.params.id} "${deleted.title || ''}"`
    });
    return ok(res, deleted, 'Đã xóa quà đổi điểm thành công!');
  } catch (error) {
    next(error);
  }
});

router.post('/loyalty/adjust-points', async (req, res, next) => {
  try {
    const targetUserId = req.body?.user_id ?? req.body?.userId;
    const deltaPoints = req.body?.delta_points ?? req.body?.deltaPoints;
    const reason = req.body?.reason ?? req.body?.note ?? '';
    const result = await loyaltyService.adjustUserPoints({
      targetUserId,
      deltaPoints,
      reason,
      adminEmail: req.dbUser?.Email || ''
    });
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'ADJUST_LOYALTY_POINTS',
      targetType: 'user',
      targetId: String(result.user_id),
      summary: `Điều chỉnh điểm user #${result.user_id}: ${result.delta_points > 0 ? `+${result.delta_points}` : result.delta_points} điểm (${result.previous_balance} -> ${result.balance_after}). Lý do: ${reason}`
    });
    return ok(res, result, 'Điều chỉnh điểm tích lũy thành công!');
  } catch (error) {
    next(error);
  }
});

router.get('/loyalty/users/:id/transactions', async (req, res, next) => {
  try {
    const data = await loyaltyService.getUserTransactions(req.params.id, req.query.limit);
    return ok(res, data, 'OK');
  } catch (error) {
    next(error);
  }
});

router.put('/loyalty/redemptions/:id/status', async (req, res, next) => {
  try {
    const updated = await loyaltyService.updateRedemptionStatus(req.params.id, req.body?.status);
    if (!updated) throw notFound('Không tìm thấy lượt đổi quà');
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'UPDATE_LOYALTY_REDEMPTION',
      targetType: 'loyalty_redemption',
      targetId: String(updated.id),
      summary: `Cập nhật trạng thái đổi quà #${updated.id} (${updated.redemption_code || updated.order_code || updated.reward_title}) -> ${updated.status}`
    });
    return ok(res, updated, 'Đã cập nhật trạng thái xử lý đổi quà!');
  } catch (error) {
    next(error);
  }
});

// =====================================================================
// AI CHATBOX ENGINE HEALTH & DAILY QUOTA MONITOR (UTC+7)
// =====================================================================
router.get('/ai-usage', async (req, res, next) => {
  try {
    const data = await aiAgentService.getAiUsageDashboard();
    return ok(res, data, 'Lấy thống kê hạn mức AI thành công');
  } catch (error) {
    next(error);
  }
});

router.put('/ai-usage/quota', requireSuperAdmin, async (req, res, next) => {
  try {
    const geminiDailyLimit = Math.max(10, Math.min(100000, parseInt(req.body?.geminiDailyLimit, 10) || 500));
    const groqDailyLimit = Math.max(10, Math.min(100000, parseInt(req.body?.groqDailyLimit, 10) || 1000));
    const cloudflareDailyLimit = Math.max(10, Math.min(100000, parseInt(req.body?.cloudflareDailyLimit, 10) || 250));

    await settingsService.update({
      ai_daily_quota_limit: geminiDailyLimit,
      ai_groq_daily_quota_limit: groqDailyLimit,
      ai_cf_daily_quota_limit: cloudflareDailyLimit
    });

    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'UPDATE_AI_QUOTA_CONFIG',
      targetType: 'settings',
      targetId: 'ai_quota',
      summary: `Cập nhật ngưỡng theo dõi hạn mức AI ngày: Gemini=${geminiDailyLimit}, Groq=${groqDailyLimit}, Cloudflare=${cloudflareDailyLimit} lượt`
    });

    const data = await aiAgentService.getAiUsageDashboard();
    return ok(res, data, 'Đã lưu cấu hình hạn mức theo dõi AI!');
  } catch (error) {
    next(error);
  }
});

module.exports = router;