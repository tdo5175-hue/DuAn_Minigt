/**
 * ADMIN CATEGORIES & PRODUCTS ROUTES
 */
const express = require('express');
const router = express.Router();
const db = require('../../config/db');
const auditService = require('../../services/auditService');
const aiChatService = require('../../services/aiChatService');
const { ok, created, badRequest, notFound, conflict, forbidden } = require('../../utils/http');
const v = require('../../utils/validators');
const path = require('path');
const fs = require('fs');
const productService = require('../../services/productService');
const notificationService = require('../../services/notificationService');
const { requireSuperAdmin } = require('../../middleware/auth');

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

// Nhận diện định dạng ảnh raster hợp lệ bằng Magic Bytes (chặn tuyệt đối .svg/.html/.js giả mạo đuôi)
function detectSafeRasterImage(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47) {
    return { mime: 'image/png', ext: 'png' };
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xFF && buf[1] === 0xD8 && buf[2] === 0xFF) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  // GIF: GIF87a / GIF89a
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) {
    return { mime: 'image/gif', ext: 'gif' };
  }
  // WEBP: RIFF....WEBP
  if (
    buf.slice(0, 4).toString('ascii') === 'RIFF' &&
    buf.slice(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }
  return null;
}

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
    if (typeof rawData === 'string' && rawData.startsWith('data:')) {
      const matches = rawData.match(/^data:([a-zA-Z0-9\/+.-]+);base64,(.+)$/);
      if (matches) {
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

    if (fileBuffer.length > 8 * 1024 * 1024) {
      throw badRequest('Dung lượng tệp hình ảnh vượt quá 8MB. Vui lòng nén hoặc chọn ảnh nhỏ hơn!');
    }

    const detected = detectSafeRasterImage(fileBuffer);
    if (!detected) {
      throw badRequest('Chỉ cho phép tải lên ảnh định dạng JPG, PNG, WEBP hoặc GIF hợp lệ (chặn tệp SVG/HTML/JS giả mạo)!');
    }
    const { mime: mimeType, ext } = detected;

    const cleanName = (filename ? filename.replace(/\.[^/.]+$/, '') : 'product')
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '_')
      .slice(0, 40);
    const safeFilename = `${cleanName}_${Date.now()}.${ext}`;
    const safeDataUri = `data:${mimeType};base64,${fileBuffer.toString('base64')}`;

    // Lưu vào bảng UploadedImages trong database Supabase và trả về URL ổn định /api/images/:id
    let imageId = null;
    try {
      const dbRes = await db.query(`
        INSERT INTO UploadedImages (Filename, MimeType, Data, FileSize, CreatedAt)
        VALUES (@fn, @mime, @data, @sz, NOW())
        RETURNING ImageId
      `, {
        fn: safeFilename,
        mime: mimeType,
        data: safeDataUri,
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

  const matches = clean.match(/^data:([a-zA-Z0-9\/+.-]+);base64,(.+)$/);
  if (!matches) {
    throw badRequest('Định dạng dữ liệu ảnh tải lên không hợp lệ.');
  }
  const buf = Buffer.from(matches[2], 'base64');
  if (buf.length > 8 * 1024 * 1024) {
    throw badRequest('Dung lượng ảnh tải lên vượt quá 8MB. Vui lòng chọn ảnh nhỏ hơn.');
  }
  const detected = detectSafeRasterImage(buf);
  if (!detected) {
    throw badRequest('Ảnh nhúng không hợp lệ — chỉ chấp nhận JPG, PNG, WEBP, GIF.');
  }
  const safeDataUri = `data:${detected.mime};base64,${buf.toString('base64')}`;

  try {
    const dbRes = await db.query(`
      INSERT INTO UploadedImages (Filename, MimeType, Data, FileSize, CreatedAt)
      VALUES (@fn, @mime, @data, @sz, NOW())
      RETURNING ImageId
    `, {
      fn: `${skuPrefix || 'car'}_${Date.now()}_${Math.floor(Math.random() * 1000)}.${detected.ext}`,
      mime: detected.mime,
      data: safeDataUri,
      sz: buf.length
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


module.exports = router;
