/**
 * PRODUCTS & CATEGORIES PUBLIC API ROUTES — ĐỒNG BỘ SUPABASE POSTGRESQL
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const productService = require('../services/productService');
const { authenticate } = require('../middleware/auth');
const { ok, notFound, badRequest, created } = require('../utils/http');
const v = require('../utils/validators');

// 1. LẤY DANH SÁCH TẤT CẢ SẢN PHẨM (Luôn đọc trực tiếp dữ liệu mới nhất từ PostgreSQL, không dùng HTTP cache cũ để đồng bộ 0ms khi Admin thêm/sửa/xóa)
router.get('/', async (req, res, next) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    const { category, brand, status, search, tag, sort, minPrice, maxPrice, inStockOnly } = req.query;

    let queryStr = productService.BASE_SELECT + ' WHERE p.IsActive = TRUE';
    const params = {};

    if (category && category !== 'all') {
      const catNum = Number(category);
      if (!Number.isNaN(catNum) && String(catNum) === String(category).trim()) {
        queryStr += " AND (c.Slug = @category OR c.CategoryId = @catId OR COALESCE(p.ExtraCategoryIds, '') ~ ('(^|\\[|,|\\s)' || CAST(@catId AS TEXT) || '(\\]|,|\\s|$)'))";
        params.category = String(category);
        params.catId = catNum;
      } else {
        queryStr += " AND (c.Slug = @category OR EXISTS (SELECT 1 FROM Categories c2 WHERE c2.Slug = @category AND COALESCE(p.ExtraCategoryIds, '') ~ ('(^|\\[|,|\\s)' || CAST(c2.CategoryId AS TEXT) || '(\\]|,|\\s|$)')))";
        params.category = String(category);
      }
    }

    if (brand && brand !== 'all') {
      queryStr += ' AND p.Brand = @brand';
      params.brand = brand;
    }

    if (status && status !== 'all') {
      queryStr += ' AND p.Status = @status';
      params.status = status;
    }

    if (inStockOnly === 'true' || inStockOnly === '1') {
      queryStr += ' AND p.Stock > 0 AND p.Status <> \'sold_out\'';
    }

    if (minPrice != null && minPrice !== '') {
      queryStr += ' AND p.Price >= @minPrice';
      params.minPrice = Number(minPrice);
    }

    if (maxPrice != null && maxPrice !== '') {
      queryStr += ' AND p.Price <= @maxPrice';
      params.maxPrice = Number(maxPrice);
    }

    if (search && search.trim()) {
      queryStr += ' AND (p.Name ILIKE @search OR p.Sku ILIKE @search OR p.Brand ILIKE @search OR c.Name ILIKE @search OR p.Description ILIKE @search)';
      params.search = v.likeParam(search.trim());
    }

    if (tag) {
      if (tag === 'pre_order') {
        queryStr += ' AND p.Status = \'pre_order\'';
      } else if (tag === 'in_stock') {
        queryStr += ' AND p.Status = \'in_stock\' AND p.Stock > 0';
      } else if (tag === 'f1') {
        queryStr += ' AND (c.Slug = \'f1-racing\' OR p.Name ILIKE \'%F1%\' OR p.Name ILIKE \'%AMR24%\' OR p.Name ILIKE \'%RB18%\')';
      } else if (tag === 'lbwk') {
        queryStr += ' AND (c.Slug = \'liberty-walk\' OR p.Name ILIKE \'%LB%\' OR p.Name ILIKE \'%Liberty%\')';
      } else if (tag === 'chase') {
        queryStr += ' AND (c.Slug = \'partner\' OR p.Name ILIKE \'%Secret%\' OR p.Sku ILIKE \'PR%\' OR p.Sku ILIKE \'TH%\' OR p.Name ILIKE \'%Chase%\')';
      } else if (tag === 'box_sets') {
        queryStr += ' AND (c.Slug = \'box-sets\' OR p.Name ILIKE \'%Set%\' OR p.Name ILIKE \'%Combo%\')';
      } else if (tag === 'ao_racing') {
        queryStr += ' AND (p.Name ILIKE \'%AO Racing%\' OR p.Name ILIKE \'%Rexy%\' OR p.Name ILIKE \'%Roxy%\' OR p.Name ILIKE \'%Skeleton%\')';
      }
    }

    switch (sort) {
      case 'price_asc':
        queryStr += ' ORDER BY p.Price ASC, p.ProductId ASC';
        break;
      case 'price_desc':
        queryStr += ' ORDER BY p.Price DESC, p.ProductId ASC';
        break;
      case 'name_asc':
        queryStr += ' ORDER BY p.Name ASC';
        break;
      case 'name_desc':
        queryStr += ' ORDER BY p.Name DESC';
        break;
      case 'best_selling':
        queryStr += ' ORDER BY SoldCount DESC, p.ProductId DESC';
        break;
      case 'newest':
        queryStr += ' ORDER BY p.IsNew DESC, p.CreatedAt DESC';
        break;
      case 'display_order':
      case 'default':
      default:
        queryStr += ' ORDER BY p.display_order ASC NULLS LAST, p.ProductId ASC';
        break;
    }

    let result;
    try {
      result = await db.query(queryStr, params);
    } catch (queryErr) {
      const msg = String(queryErr?.message || '');
      const isMissingColumn = queryErr?.code === '42703' || /column .* does not exist/i.test(msg);
      if (!isMissingColumn) throw queryErr;

      await productService.ensureProductImagesSchema();
      try {
        result = await db.query(queryStr, params);
      } catch (_retryErr) {
        const legacyQuery = `
          SELECT
            p.ProductId, p.Sku, p.CarNumber, p.Name, p.Slug, p.Brand, p.Scale,
            p.PackagingType, p.PriceBox, p.PriceCard, p.DiscountPercent,
            p.Price, p.OldPrice, p.DepositAmount, p.DepositPercent, p.EditionNote,
            p.PreOrderDeadline, p.StockBox, p.StockCard, p.Stock, p.ImageUrl, p.Description, p.Status,
            p.ReleaseDate, p.ExpectedDelivery,
            p.IsFeatured, p.IsNew, p.IsActive,
            NULL::INTEGER AS display_order,
            NULL::TEXT AS ribbon_label,
            NULL::TEXT AS ribbon_color,
            NULL::INTEGER AS ribbon_rot,
            NULL::INTEGER AS box_img_scale,
            NULL::INTEGER AS card_img_scale,
            NULL::TEXT AS brand_logo_key,
            '[]'::jsonb AS spec_attributes,
            p.CreatedAt, p.UpdatedAt,
            c.CategoryId, c.Name AS CategoryName, c.Slug AS CategorySlug,
            0 AS SoldCount, 0 AS SoldBox, 0 AS SoldCard,
            '[]'::json AS ImagesJson
          FROM Products p
          INNER JOIN Categories c ON p.CategoryId = c.CategoryId
          WHERE p.IsActive = TRUE
          ORDER BY p.ProductId ASC
        `;
        result = await db.query(legacyQuery);
      }
    }
    const products = (result.recordset || []).map(productService.mapProduct).filter(Boolean);

    return ok(res, products, 'Lấy danh sách sản phẩm thành công', { count: products.length });
  } catch (error) {
    next(error);
  }
});

// 2. LẤY DANH MỤC SẢN PHẨM
router.get('/categories', async (req, res, next) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    const categories = await productService.listCategories();
    return ok(res, categories, 'Lấy danh mục thành công');
  } catch (error) {
    next(error);
  }
});

// 3. CHI TIẾT SẢN PHẨM THEO ID HOẶC SLUG
router.get('/:idOrSlug', async (req, res, next) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    const { idOrSlug } = req.params;
    const product = await productService.findPublic(idOrSlug);

    if (!product) {
      throw notFound('Không tìm thấy sản phẩm yêu cầu');
    }

    return ok(res, product, 'Chi tiết sản phẩm');
  } catch (error) {
    next(error);
  }
});

// 4. GỬI ĐÁNH GIÁ SẢN PHẨM
router.post('/:id/reviews', authenticate, async (req, res, next) => {
  try {
    const productId = v.int(req.params.id, { min: 1 });
    const rating = v.int(req.body.rating, { min: 1, max: 5 });
    const comment = v.str(req.body.comment, 1000);

    if (!productId) throw badRequest('Mã sản phẩm không hợp lệ');
    if (!rating) throw badRequest('Vui lòng chọn số sao đánh giá (1 đến 5 sao)');

    const prodCheck = await db.query('SELECT ProductId FROM Products WHERE ProductId = @id AND IsActive = TRUE', { id: productId });
    if (prodCheck.recordset.length === 0) throw notFound('Sản phẩm không tồn tại');

    await db.query(
      `INSERT INTO ProductReviews (ProductId, UserId, Rating, Comment, CreatedAt)
       VALUES (@productId, @userId, @rating, @comment, NOW())
       ON CONFLICT (ProductId, UserId)
       DO UPDATE SET Rating = EXCLUDED.Rating, Comment = EXCLUDED.Comment, CreatedAt = NOW();`,
      {
        productId,
        userId: req.user.userId,
        rating,
        comment: comment || null
      }
    );

    return created(res, { productId, rating, comment }, 'Cảm ơn bạn đã gửi đánh giá cho sản phẩm!');
  } catch (error) {
    next(error);
  }
});

module.exports = router;