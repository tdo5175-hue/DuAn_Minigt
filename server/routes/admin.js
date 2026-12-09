/**
 * ADMIN API ROUTES - QUẢN TRỊ TOÀN DIỆN MINI GT STORE (SUPABASE POSTGRESQL)
 */
const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const db = require('../config/db');
const productService = require('../services/productService');
const orderService = require('../services/orderService');
const settingsService = require('../services/settingsService');
const couponService = require('../services/couponService');
const aiChatService = require('../services/aiChatService');
const notificationService = require('../services/notificationService');
const mailService = require('../services/mailService');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { ok, created, badRequest, notFound, conflict } = require('../utils/http');
const v = require('../utils/validators');

// Tất cả route admin đều yêu cầu quyền admin
router.use(authenticate, requireAdmin);

// =====================================================================
// 1. DASHBOARD & THỐNG KÊ (REAL-TIME METRICS)
// =====================================================================
router.get(['/stats', '/dashboard'], async (req, res, next) => {
  try {
    const rawPeriod = String(req.query.period || '7d').trim().toLowerCase();
    const period = ['7d', '30d', '12m'].includes(rawPeriod) ? rawPeriod : '7d';

    let lowStockThreshold = 5;
    try {
      const settings = settingsService.getAll ? await settingsService.getAll() : {};
      lowStockThreshold = Number(settings.low_stock_threshold) || 5;
    } catch (_) {}

    const chartQuery = period === '12m'
      ? db.query(`
          WITH bounds AS (
            SELECT DATE_TRUNC('month', NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS this_month_vn
          ),
          series AS (
            SELECT generate_series(this_month_vn - INTERVAL '11 months', this_month_vn, INTERVAL '1 month')::date AS bucket_month
            FROM bounds
          ),
          agg AS (
            SELECT
              DATE_TRUNC('month', o.CreatedAt AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS bucket_month,
              COALESCE(SUM(CASE WHEN o.PaymentStatus = 'PAID' THEN o.Total
                                WHEN o.PaymentStatus = 'PARTIALLY_PAID' THEN o.DepositAmount
                                ELSE 0 END), 0) AS revenue,
              COUNT(*)::int AS orders,
              COUNT(*) FILTER (WHERE UPPER(COALESCE(o.Status, '')) = 'DELIVERED')::int AS delivered_orders
            FROM Orders o, bounds b
            WHERE DATE_TRUNC('month', o.CreatedAt AT TIME ZONE 'Asia/Ho_Chi_Minh')::date >= (b.this_month_vn - INTERVAL '11 months')
              AND DATE_TRUNC('month', o.CreatedAt AT TIME ZONE 'Asia/Ho_Chi_Minh')::date <= b.this_month_vn
            GROUP BY 1
          )
          SELECT
            TO_CHAR(s.bucket_month, 'MM/YYYY') AS label,
            COALESCE(a.revenue, 0) AS revenue,
            COALESCE(a.orders, 0)::int AS orders,
            COALESCE(a.delivered_orders, 0)::int AS delivered_orders
          FROM series s
          LEFT JOIN agg a ON a.bucket_month = s.bucket_month
          ORDER BY s.bucket_month ASC
        `)
      : db.query(`
          WITH bounds AS (
            SELECT (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS today_vn
          ),
          series AS (
            SELECT generate_series(today_vn - (@days - 1) * INTERVAL '1 day', today_vn, INTERVAL '1 day')::date AS bucket_date
            FROM bounds
          ),
          agg AS (
            SELECT
              (o.CreatedAt AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS bucket_date,
              COALESCE(SUM(CASE WHEN o.PaymentStatus = 'PAID' THEN o.Total
                                WHEN o.PaymentStatus = 'PARTIALLY_PAID' THEN o.DepositAmount
                                ELSE 0 END), 0) AS revenue,
              COUNT(*)::int AS orders,
              COUNT(*) FILTER (WHERE UPPER(COALESCE(o.Status, '')) = 'DELIVERED')::int AS delivered_orders
            FROM Orders o, bounds b
            WHERE (o.CreatedAt AT TIME ZONE 'Asia/Ho_Chi_Minh')::date >= b.today_vn - (@days - 1)
              AND (o.CreatedAt AT TIME ZONE 'Asia/Ho_Chi_Minh')::date <= b.today_vn
            GROUP BY 1
          )
          SELECT
            TO_CHAR(s.bucket_date, 'DD/MM') AS label,
            COALESCE(a.revenue, 0) AS revenue,
            COALESCE(a.orders, 0)::int AS orders,
            COALESCE(a.delivered_orders, 0)::int AS delivered_orders
          FROM series s
          LEFT JOIN agg a ON a.bucket_date = s.bucket_date
          ORDER BY s.bucket_date ASC
        `, { days: period === '30d' ? 30 : 7 });

    // 1-6. Thực thi song song toàn bộ truy vấn thống kê Dashboard để tối ưu tốc độ phản hồi
    const [
      productsRes,
      ordersRes,
      usersCountRes,
      subscribersCountRes,
      recentOrdersList,
      bestSellersRes,
      chartRes
    ] = await Promise.all([
      db.query(`
        SELECT 
          COUNT(*) AS "totalProducts",
          COALESCE(SUM(CASE WHEN Stock <= @lowStock AND Stock > 0 THEN 1 ELSE 0 END), 0) AS "lowStockCount",
          COALESCE(SUM(CASE WHEN Stock = 0 OR Status = 'sold_out' THEN 1 ELSE 0 END), 0) AS "outOfStockCount"
        FROM Products WHERE IsActive = TRUE`,
        { lowStock: lowStockThreshold }
      ),
      db.query(`
        SELECT 
          COUNT(*) AS "totalOrders",
          COALESCE(SUM(CASE WHEN PaymentStatus = 'PAID' THEN Total 
                            WHEN PaymentStatus = 'PARTIALLY_PAID' THEN DepositAmount 
                            ELSE 0 END), 0) AS "totalRevenue",
          COALESCE(SUM(CASE WHEN UPPER(COALESCE(Status, '')) <> 'CANCELLED'
                             AND UPPER(COALESCE(PaymentStatus, '')) <> 'REFUNDED'
                            THEN Total ELSE 0 END), 0) AS "grossOrderRevenue",
          COALESCE(SUM(CASE WHEN PaymentStatus = 'PARTIALLY_PAID' THEN DepositAmount ELSE 0 END), 0) AS "totalDeposits",
          COALESCE(SUM(CASE WHEN Status = 'PENDING' THEN 1 ELSE 0 END), 0) AS "pendingOrders",
          COALESCE(SUM(CASE WHEN Status = 'CONFIRMED' THEN 1 ELSE 0 END), 0) AS "confirmedOrders",
          COALESCE(SUM(CASE WHEN Status = 'PREPARING' THEN 1 ELSE 0 END), 0) AS "preparingOrders",
          COALESCE(SUM(CASE WHEN Status = 'SHIPPING' THEN 1 ELSE 0 END), 0) AS "shippingOrders",
          COALESCE(SUM(CASE WHEN Status = 'DELIVERED' THEN 1 ELSE 0 END), 0) AS "deliveredOrders",
          COALESCE(SUM(CASE WHEN Status = 'CANCELLED' THEN 1 ELSE 0 END), 0) AS "cancelledOrders"
        FROM Orders
      `),
      db.query(`SELECT COUNT(*) AS "total" FROM Users WHERE Role != 'admin'`),
      db.query(`SELECT COUNT(*) AS "total" FROM Newsletter`),
      orderService.listOrders({ pageSize: 15, skipAutoCancel: true }),
      db.query(`
        SELECT p.ProductId, p.Sku, p.Name, p.ImageUrl, p.Price, p.Stock, COALESCE(SUM(oi.Quantity), 0) AS "UnitsSold"
        FROM OrderItems oi
        JOIN Orders o ON o.OrderId = oi.OrderId
          AND UPPER(COALESCE(o.Status, '')) <> 'CANCELLED'
          AND UPPER(COALESCE(o.PaymentStatus, '')) <> 'REFUNDED'
        JOIN Products p ON p.ProductId = oi.ProductId
        GROUP BY p.ProductId, p.Sku, p.Name, p.ImageUrl, p.Price, p.Stock
        ORDER BY "UnitsSold" DESC
        LIMIT 5
      `),
      chartQuery
    ]);

    const p = productsRes.recordset[0] || {};
    const o = ordersRes.recordset[0] || {};

    const totalRevenueVal = Number(o.totalRevenue ?? o.totalrevenue ?? 0);
    const grossOrderRevenueVal = Number(o.grossOrderRevenue ?? o.grossorderrevenue ?? 0);
    const totalOrdersVal = Number(o.totalOrders ?? o.totalorders ?? 0);
    const pendingOrdersVal = Number(o.pendingOrders ?? o.pendingorders ?? 0);
    const deliveredOrdersVal = Number(o.deliveredOrders ?? o.deliveredorders ?? 0);
    const cancelledOrdersVal = Number(o.cancelledOrders ?? o.cancelledorders ?? 0);
    const completionRate = totalOrdersVal > 0 ? Number(((deliveredOrdersVal / totalOrdersVal) * 100).toFixed(1)) : 0;
    const nonCancelledOrdersVal = Math.max(0, totalOrdersVal - cancelledOrdersVal);
    const nonCancelledCompletionRate = nonCancelledOrdersVal > 0
      ? Number(((deliveredOrdersVal / nonCancelledOrdersVal) * 100).toFixed(1))
      : 0;
    const totalProductsVal = Number(p.totalProducts ?? p.totalproducts ?? 0);
    const lowStockVal = Number(p.lowStockCount ?? p.lowstockcount ?? 0);
    const outOfStockVal = Number(p.outOfStockCount ?? p.outofstockcount ?? 0);
    const totalCustVal = Number(usersCountRes.recordset[0]?.total ?? 0);
    const totalSubVal = Number(subscribersCountRes.recordset[0]?.total ?? 0);

    const chartRows = chartRes.recordset || [];
    const chartSeries = {
      period,
      labels: chartRows.map(r => r.label),
      revenue: chartRows.map(r => Number(r.revenue || 0)),
      orders: chartRows.map(r => Number(r.orders || 0)),
      deliveredOrders: chartRows.map(r => Number(r.delivered_orders || 0))
    };

    const kpis = {
      revenue: {
        total: totalRevenueVal,
        totalFormatted: new Intl.NumberFormat('vi-VN').format(Math.round(totalRevenueVal)) + 'đ'
      },
      orders: {
        total: totalOrdersVal,
        pending: pendingOrdersVal,
        delivered: deliveredOrdersVal,
        completionRate
      },
      products: {
        total: totalProductsVal,
        lowStock: lowStockVal
      },
      customers: {
        total: totalCustVal
      }
    };

    return ok(res, {
      stats: {
        totalRevenue: totalRevenueVal,
        grossOrderRevenue: grossOrderRevenueVal,
        totalDeposits: Number(o.totalDeposits ?? o.totaldeposits ?? 0),
        totalOrders: totalOrdersVal,
        totalProducts: totalProductsVal,
        lowStockProducts: lowStockVal,
        outOfStockProducts: outOfStockVal,
        totalCustomers: totalCustVal,
        totalSubscribers: totalSubVal,
        pendingOrders: pendingOrdersVal,
        confirmedOrders: Number(o.confirmedOrders ?? o.confirmedorders ?? 0),
        preparingOrders: Number(o.preparingOrders ?? o.preparingorders ?? 0),
        shippingOrders: Number(o.shippingOrders ?? o.shippingorders ?? 0),
        deliveredOrders: deliveredOrdersVal,
        cancelledOrders: cancelledOrdersVal,
        completionRate,
        nonCancelledCompletionRate
      },
      kpis,
      chartSeries,
      recentOrders: recentOrdersList.items || [],
      bestSellers: (bestSellersRes.recordset || []).map(b => ({
        id: Number(b.ProductId ?? b.productid),
        sku: b.Sku ?? b.sku,
        name: b.Name ?? b.name,
        image: b.ImageUrl ?? b.imageurl,
        imageUrl: b.ImageUrl ?? b.imageurl,
        price: Number(b.Price ?? b.price ?? 0),
        stock: Number(b.Stock ?? b.stock ?? 0),
        unitsSold: Number(b.UnitsSold ?? b.unitssold ?? 0),
        soldCount: Number(b.UnitsSold ?? b.unitssold ?? 0)
      }))
    }, 'Lấy dữ liệu thống kê thành công');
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
      q: search,
      sort: sort || 'display_order',
      adminAll: isAdminAll,
      page: parseInt(page, 10) || 1,
      pageSize: isAdminAll ? 'all' : (parseInt(limit, 10) || 20)
    };
    if (stock === 'out_of_stock') filter.status = 'sold_out';

    // Admin mặc định chỉ lấy sản phẩm ACTIVE (IsActive=true).
    // Chỉ khi admin chủ động bật showHidden=1 mới lấy cả sản phẩm đã ẩn.
    const includeInactive = (showHidden === '1' || showHidden === 'true');
    if (!includeInactive) {
      filter.active = 'true';
    }

    const result = await productService.listProducts(filter, { includeInactive });

    return ok(res, result.items, 'Lấy danh sách sản phẩm thành công', {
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
        IsFeatured, IsNew, IsActive, display_order, CreatedAt, UpdatedAt
      )
      VALUES (
        @sku, @carNumber, @name, @slug, @categoryId, @extraCategoryIds, @brand, @scale,
        @packagingType, @priceBox, @priceCard, @discountPercent,
        @price, @oldPrice, @depositAmount, @depositPercent, @expectedDelivery, @editionNote,
        @preOrderDeadline, @stockBox, @stockCard, @stock, @imageUrl, @cardImageUrl, @description, @status,
        @isFeatured, @isNew, TRUE, @displayOrder, NOW(), NOW()
      )
      RETURNING ProductId
    `, {
      sku, carNumber, name, slug, categoryId: primaryCatId, extraCategoryIds, brand, scale,
      packagingType, priceBox, priceCard, discountPercent,
      price: mainPrice, oldPrice: mainOldPrice, depositAmount, depositPercent, expectedDelivery,
      editionNote, preOrderDeadline, stockBox, stockCard, stock, imageUrl, cardImageUrl, description,
      status, isFeatured, isNew, displayOrder
    });

    const newId = Number(insertRes.recordset[0].ProductId ?? insertRes.recordset[0].productid);
    await syncProductImages(newId, gallery.images);
    aiChatService.invalidateStoreCache();

    const product = await productService.getProductByIdOrSlug(newId, { includeInactive: true });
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
    return ok(
      res,
      { updatedCount: productIds.length, productIds, categoryIds: normalizedCatIds, mode },
      `Đã cập nhật danh mục thành công cho ${productIds.length} mẫu xe!`
    );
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
        UpdatedAt = NOW()
      WHERE ProductId = @productId
    `, {
      productId, sku, carNumber, name, categoryId: primaryCatId, extraCategoryIds, brand, scale,
      packagingType, priceBox, priceCard, discountPercent,
      price: mainPrice, oldPrice: mainOldPrice, depositAmount,
      depositPercent,
      expectedDelivery,
      editionNote, preOrderDeadline, stockBox, stockCard, stock, imageUrl, cardImageUrl, description,
      status, isFeatured, isNew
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
      return ok(res, { productId, softDeleted: true }, 'Sản phẩm đã có trong đơn hàng nên được chuyển sang trạng thái "Ẩn khỏi cửa hàng"');
    } else {
      await db.query('DELETE FROM ProductImages WHERE ProductId = @id', { id: productId });
      await db.query('DELETE FROM ProductReviews WHERE ProductId = @id', { id: productId });
      await db.query('DELETE FROM Products WHERE ProductId = @id', { id: productId });
      aiChatService.invalidateStoreCache();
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
        IsFeatured, IsNew, IsActive, display_order, CreatedAt, UpdatedAt
      )
      VALUES (
        @sku, @carNumber, @name, @slug, @categoryId, @brand, @scale,
        @packagingType, @priceBox, @priceCard, @discountPercent,
        @price, @oldPrice, @depositAmount, @depositPercent, @editionNote,
        @preOrderDeadline, @stockBox, @stockCard, @stock, @imageUrl, @description, @status,
        FALSE, TRUE, TRUE, @displayOrder, NOW(), NOW()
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
      displayOrder: cloneDisplayOrder
    });

    const newId = Number(insertRes.recordset[0].ProductId ?? insertRes.recordset[0].productid);
    const clonedImages = Array.isArray(orig.images) && orig.images.length ? orig.images : [orig.imageUrl];
    await syncProductImages(newId, clonedImages);
    aiChatService.invalidateStoreCache();
    const cloned = await productService.getProductByIdOrSlug(newId, { includeInactive: true });
    return created(res, cloned, `Đã nhân bản sản phẩm thành công với mã SKU mới: #${newSku}`);
  } catch (error) {
    next(error);
  }
});

// =====================================================================
// 3. QUẢN LÝ ĐƠN HÀNG (ADMIN ORDERS)
// =====================================================================

router.get('/orders', async (req, res, next) => {
  try {
    const { status, paymentStatus, paymentMethod, addressType, search, spxStatus, userId, preStage, sortBy, dateRange, page = 1, limit = 50 } = req.query;

    await orderService.autoCancelExpiredUnpaidOrders().catch(() => {});

    const [result, countsRes] = await Promise.all([
      orderService.listOrders({
        status,
        paymentStatus,
        paymentMethod,
        addressType,
        spxStatus,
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
      `)
    ]);
    const c = countsRes.recordset[0] || {};

    return ok(res, result.items, 'Lấy danh sách đơn hàng thành công', {
      counts: {
        all: Number(c.totalAll ?? c.totalall ?? 0),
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
  try {
    const payload = (req.body && req.body.items !== undefined) ? req.body.items : req.body;
    const updated = await orderService.updateOrderItemQuantities(req.params.id, payload, {
      actorId: req.user ? req.user.userId : null,
      isAdmin: true
    });
    aiChatService.invalidateStoreCache();
    return ok(res, updated, 'Đã cập nhật số lượng và tính lại giá đơn hàng');
  } catch (error) {
    next(error);
  }
});

router.put('/orders/:id/status', async (req, res, next) => {
  try {
    const orderId = req.params.id;
    const { status, note, trackingCode, carrier, cancelReason } = req.body;

    const existing = await orderService.getOrderByCodeOrId(orderId);
    if (existing && (existing.status === 'DELIVERED' || existing.status === 'COMPLETED')) {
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

    const updated = await orderService.getOrderByCodeOrId(oid);
    if (updated) {
      await notificationService.notifyOrderStatusChanged(updated, {
        fromStatus: o.status,
        toStatus: nextStatus,
        trackingCode: cleanTracking,
        trackingCarrier: carrier || 'SPX Express',
        isAdminActor: true
      }).catch(() => {});
    }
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

    return ok(res, updated, `Đã xác nhận hoàn tiền cho đơn hàng #${updated.code}`);
  } catch (error) {
    next(error);
  }
});

// =====================================================================
// 4. QUẢN LÝ KHÁCH HÀNG (CUSTOMERS)
// =====================================================================
router.get('/users', async (req, res, next) => {
  try {
    const { search } = req.query;
    let where = '';
    const params = {};

    if (search && search.trim()) {
      where = 'WHERE u.FullName ILIKE @search OR u.Email ILIKE @search OR u.Phone ILIKE @search';
      params.search = `%${search.trim()}%`;
    }

    const result = await db.query(`
      SELECT u.UserId, u.FullName, u.Email, u.Role, u.AuthProvider, u.Phone, u.Address,
             u.address_type, u.province_code, u.province_name, u.district_code, u.district_name,
             u.ward_code, u.ward_name, u.street_detail,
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
           OR (
             (o.UserId IS NULL OR o.UserId = 0)
             AND (
               (u.Email IS NOT NULL AND TRIM(u.Email) <> '' AND o.Email IS NOT NULL AND LOWER(TRIM(o.Email)) = LOWER(TRIM(u.Email)))
               OR (u.Phone IS NOT NULL AND REGEXP_REPLACE(u.Phone, '[\\s.\\-()]', '', 'g') <> '' AND o.Phone IS NOT NULL AND REGEXP_REPLACE(o.Phone, '[\\s.\\-()]', '', 'g') = REGEXP_REPLACE(u.Phone, '[\\s.\\-()]', '', 'g'))
             )
           )
      ) ord ON TRUE
      ${where}
      ORDER BY u.CreatedAt DESC
    `, params);

    const users = (result.recordset || []).map(u => {
      const totalSpent = Number(u.TotalSpent ?? u.totalspent ?? 0);
      const vip = orderService.getCustomerVipInfo(totalSpent);
      const addrType = String(u.address_type ?? u.AddressType ?? 'new').trim().toLowerCase() === 'old' ? 'old' : 'new';
      return {
        userId: Number(u.UserId ?? u.userid),
        fullName: u.FullName ?? u.fullname,
        email: u.Email ?? u.email,
        role: u.Role ?? u.role,
        authProvider: u.AuthProvider ?? u.authprovider,
        phone: u.Phone ?? u.phone,
        address: u.Address ?? u.address,
        addressType: addrType,
        provinceCode: u.province_code ?? u.ProvinceCode ?? null,
        provinceName: u.province_name ?? u.ProvinceName ?? null,
        districtCode: addrType === 'old' ? (u.district_code ?? u.DistrictCode ?? null) : null,
        districtName: addrType === 'old' ? (u.district_name ?? u.DistrictName ?? null) : null,
        wardCode: u.ward_code ?? u.WardCode ?? null,
        wardName: u.ward_name ?? u.WardName ?? null,
        streetDetail: u.street_detail ?? u.StreetDetail ?? null,
        isActive: Boolean(u.IsActive ?? u.isactive ?? true),
        totalOrders: Number(u.TotalOrders ?? u.totalorders ?? 0),
        totalSpent,
        vipLevel: vip.level,
        vipLabel: vip.label,
        createdAt: u.CreatedAt ?? u.createdat,
        lastLoginAt: u.LastLoginAt ?? u.lastloginat
      };
    });

    return ok(res, users, 'Lấy danh sách người dùng thành công', { count: users.length });
  } catch (error) {
    next(error);
  }
});

router.put('/users/:id/role', async (req, res, next) => {
  try {
    const userId = parseInt(req.params.id, 10);
    const { role } = req.body;

    if (!role || !['admin', 'customer'].includes(role)) {
      throw badRequest('Vai trò không hợp lệ');
    }
    if (userId === req.user.userId && role !== 'admin') {
      throw badRequest('Không thể tự hạ quyền Quản trị viên của chính tài khoản đang đăng nhập');
    }

    await db.query('UPDATE Users SET Role = @role WHERE UserId = @userId', { userId, role });
    return ok(res, { userId, role }, `Đã cập nhật vai trò người dùng thành "${role.toUpperCase()}"`);
  } catch (error) {
    next(error);
  }
});

router.put('/users/:id/status', async (req, res, next) => {
  try {
    const userId = parseInt(req.params.id, 10);
    const { isActive } = req.body;

    if (userId === req.user.userId) {
      throw badRequest('Không thể tự khóa tài khoản của chính mình');
    }

    const activeVal = Boolean(isActive);
    await db.query('UPDATE Users SET IsActive = @active WHERE UserId = @userId', { userId, active: activeVal });
    return ok(res, { userId, isActive: activeVal }, `Đã ${activeVal ? 'mở khóa' : 'khóa'} tài khoản người dùng thành công`);
  } catch (error) {
    next(error);
  }
});

router.delete('/users/:id', async (req, res, next) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (isNaN(userId)) throw badRequest('ID tài khoản không hợp lệ');

    if (userId === req.user.userId) {
      throw badRequest('Không thể xóa tài khoản của chính mình đang đăng nhập');
    }

    const check = await db.query('SELECT UserId, FullName, Email, Role FROM Users WHERE UserId = @userId', { userId });
    if (!check.recordset || check.recordset.length === 0) {
      throw notFound('Không tìm thấy tài khoản người dùng');
    }
    const targetUser = check.recordset[0];
    if (targetUser.Role === 'admin' || targetUser.role === 'admin') {
      throw badRequest('Không thể xóa tài khoản Quản trị viên (Admin). Vui lòng hạ quyền về Khách hàng trước khi xóa.');
    }

    // 1. Kiểm tra đơn hàng & lịch sử liên quan: Unlink UserId để bảo toàn hồ sơ kế toán / lịch sử đơn
    try {
      await db.query('UPDATE Orders SET UserId = NULL WHERE UserId = @userId', { userId });
    } catch (_) {}
    try {
      await db.query('UPDATE OrderStatusHistory SET ChangedBy = NULL WHERE ChangedBy = @userId', { userId });
    } catch (_) {}
    try {
      await db.query('UPDATE chat_conversations SET user_id = NULL WHERE user_id = @userId', { userId });
    } catch (_) {}

    // 2. Xóa các đánh giá hoặc dữ liệu phụ nếu có
    try {
      await db.query('DELETE FROM ProductReviews WHERE UserId = @userId', { userId });
    } catch (_) {}

    // 3. Xóa vĩnh viễn tài khoản khỏi bảng Users
    await db.query('DELETE FROM Users WHERE UserId = @userId', { userId });

    return ok(res, { userId }, `Đã xóa vĩnh viễn tài khoản "${targetUser.FullName || targetUser.fullname || targetUser.Email}" thành công`);
  } catch (error) {
    next(error);
  }
});

// Lấy toàn bộ lịch sử đơn hàng của một khách hàng cụ thể
router.get('/users/:id/orders', async (req, res, next) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (isNaN(userId)) throw badRequest('ID tài khoản không hợp lệ');

    // Lấy thông tin tóm tắt của user
    const uCheck = await db.query('SELECT UserId, FullName, Email, Phone, Address, Role, CreatedAt FROM Users WHERE UserId = @userId', { userId });
    if (!uCheck.recordset || !uCheck.recordset.length) {
      throw notFound('Không tìm thấy tài khoản người dùng');
    }
    const user = uCheck.recordset[0];

    const result = await orderService.listOrders({
      userId,
      userEmail: user.Email || user.email,
      userPhone: user.Phone || user.phone,
      pageSize: 100
    });

    const orders = result.items || [];
    const totalSpent = orders.reduce((sum, o) => {
      if (String(o.status || '').toUpperCase() === 'CANCELLED') return sum;
      return sum + Math.max(0, Number(o.total || 0) - Number(o.shippingFee || 0));
    }, 0);
    const deliveredSpent = orders.reduce((sum, o) => {
      if (String(o.status || '').toUpperCase() !== 'DELIVERED') return sum;
      return sum + Math.max(0, Number(o.total || 0) - Number(o.shippingFee || 0));
    }, 0);
    const deliveredShippingTotal = orders.reduce((sum, o) => {
      if (String(o.status || '').toUpperCase() !== 'DELIVERED') return sum;
      return sum + Math.max(0, Number(o.shippingFee || 0));
    }, 0);
    const vip = orderService.getCustomerVipInfo(deliveredSpent);

    return ok(res, {
      user: {
        userId: Number(user.UserId ?? user.userid),
        fullName: user.FullName ?? user.fullname,
        email: user.Email ?? user.email,
        phone: user.Phone ?? user.phone,
        address: user.Address ?? user.address,
        createdAt: user.CreatedAt ?? user.createdat,
        totalOrders: orders.length,
        totalSpent: deliveredSpent,
        deliveredSpent,
        vipLevel: vip.level,
        vipLabel: vip.label
      },
      stats: {
        totalOrders: orders.length,
        totalSpent: deliveredSpent,
        deliveredSpent,
        goodsTotal: deliveredSpent,
        shippingFee: deliveredShippingTotal,
        allSpent: totalSpent,
        vipLevel: vip.level,
        vipLabel: vip.label
      },
      orders
    }, 'Lấy lịch sử đơn hàng của khách thành công');
  } catch (error) {
    next(error);
  }
});

// =====================================================================
// 5. QUẢN LÝ BẢN TIN (NEWSLETTER SUBSCRIBERS)
// =====================================================================
router.get('/subscribers', async (req, res, next) => {
  try {
    const { search } = req.query;
    let where = '';
    const params = {};
    if (search && search.trim()) {
      where = 'WHERE Email ILIKE @search';
      params.search = `%${search.trim()}%`;
    }

    const result = await db.query(`SELECT * FROM Newsletter ${where} ORDER BY CreatedAt DESC`, params);
    return ok(res, result.recordset || [], 'Lấy danh sách bản tin thành công', { count: (result.recordset || []).length });
  } catch (error) {
    next(error);
  }
});

router.delete('/subscribers/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    await db.query('DELETE FROM Newsletter WHERE SubscriberId = @id', { id });
    return ok(res, { subscriberId: id }, 'Đã xóa email khỏi danh sách đăng ký nhận tin');
  } catch (error) {
    next(error);
  }
});

// Lấy mẫu email bản tin mở cọc
router.get('/newsletter-template', async (req, res, next) => {
  try {
    const settings = settingsService.getAll ? await settingsService.getAll(true) : {};
    return ok(res, {
      batchName: settings.newsletter_batch_name || '',
      subject: settings.newsletter_mail_subject || '',
      body: settings.newsletter_mail_body || ''
    }, 'Lấy mẫu email bản tin thành công');
  } catch (error) {
    next(error);
  }
});

// Lưu mẫu email bản tin mở cọc
router.put('/newsletter-template', async (req, res, next) => {
  try {
    const batchName = v.str(req.body.batchName ?? req.body.newsletter_batch_name, 200);
    const subject = v.str(req.body.subject ?? req.body.newsletter_mail_subject, 250);
    const body = v.str(req.body.body ?? req.body.newsletter_mail_body, 10000);

    if (!subject) throw badRequest('Vui lòng nhập tiêu đề email (Subject)');
    if (!body) throw badRequest('Vui lòng nhập nội dung email');

    const updated = await settingsService.update({
      newsletter_batch_name: batchName || 'Đợt mở cọc sắp tới',
      newsletter_mail_subject: subject,
      newsletter_mail_body: body
    });
    return ok(res, {
      batchName: updated.newsletter_batch_name,
      subject: updated.newsletter_mail_subject,
      body: updated.newsletter_mail_body
    }, 'Đã lưu mẫu email bản tin mở cọc thành công');
  } catch (error) {
    next(error);
  }
});

// Gửi thử mẫu email bản tin mở cọc
router.post('/newsletter-template/test', async (req, res, next) => {
  try {
    const testEmail = v.str(req.body.testEmail || req.body.email, 150).toLowerCase();
    if (!v.isEmail(testEmail)) {
      throw badRequest('Vui lòng nhập địa chỉ email nhận thử hợp lệ');
    }
    const settings = settingsService.getAll ? await settingsService.getAll() : {};
    const merged = {
      ...settings,
      newsletter_batch_name: v.str(req.body.batchName, 200) || settings.newsletter_batch_name,
      newsletter_mail_subject: v.str(req.body.subject, 250) || settings.newsletter_mail_subject,
      newsletter_mail_body: v.str(req.body.body, 10000) || settings.newsletter_mail_body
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
    return ok(res, result, `Đã gửi thử email bản tin tới ${testEmail}`);
  } catch (error) {
    next(error);
  }
});

// =====================================================================
// 6. THIẾT LẬP CỬA HÀNG (STORE SETTINGS)
// =====================================================================
router.get('/settings', async (req, res, next) => {
  try {
    const settings = settingsService.getAll ? await settingsService.getAll() : {};
    return ok(res, settings, 'Lấy thiết lập hệ thống thành công');
  } catch (error) {
    next(error);
  }
});

router.put('/settings', async (req, res, next) => {
  try {
    const updated = settingsService.update ? await settingsService.update(req.body) : req.body;
    aiChatService.invalidateStoreCache();
    return ok(res, updated, 'Đã cập nhật thiết lập cửa hàng thành công!');
  } catch (error) {
    next(error);
  }
});

// =====================================================================
// 7. QUẢN LÝ MÃ GIẢM GIÁ & VOUCHER (COUPON MANAGEMENT)
// =====================================================================
router.get('/coupons', async (req, res, next) => {
  try {
    const list = await couponService.listAdminCoupons();
    return res.status(200).json({
      success: true,
      data: list,
      vipTiers: couponService.VIP_TIER_COUPONS
    });
  } catch (error) {
    next(error);
  }
});

router.post('/coupons', async (req, res, next) => {
  try {
    const coupon = await couponService.createCoupon(req.body);
    aiChatService.invalidateStoreCache();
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
    aiChatService.invalidateStoreCache();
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
    await couponService.deleteCoupon(req.params.id);
    aiChatService.invalidateStoreCache();
    return res.status(200).json({
      success: true,
      message: 'Đã xóa mã giảm giá thành công!'
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;