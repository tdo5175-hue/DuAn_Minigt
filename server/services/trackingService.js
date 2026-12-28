/**
 * TRACKING SERVICE — THEO DÕI HÀNH VI KHÁCH HÀNG NHẸ (AGGREGATED CLICK STATS)
 * Không lưu raw click logs gây phình DB; cộng dồn trực tiếp trên product_click_stats & user_product_clicks.
 */
const db = require('../config/db');
const { badRequest, notFound } = require('../utils/http');

// Chống spam flood nhẹ theo (actorKey, productId) trong bộ nhớ (tối đa 15 lần / 10 giây)
const burstBucket = new Map();
function isBurstThrottled(actorKey, productId) {
  const key = `${actorKey}:${productId}`;
  const now = Date.now();
  let entry = burstBucket.get(key);
  if (!entry || now - entry.windowStart > 10000) {
    entry = { windowStart: now, count: 1 };
    burstBucket.set(key, entry);
    if (burstBucket.size > 5000) {
      const oldest = burstBucket.keys().next().value;
      if (oldest) burstBucket.delete(oldest);
    }
    return false;
  }
  entry.count += 1;
  return entry.count > 15;
}

async function trackProductClick({ productId, userId = null, userRole = null, sessionKey = '' } = {}) {
  const pid = parseInt(productId, 10);
  if (!Number.isInteger(pid) || pid <= 0) {
    throw badRequest('product_id không hợp lệ');
  }

  // Không cộng lượt xem ảo khi chính Admin/Super Admin tự bấm kiểm tra sản phẩm trên Storefront
  if (String(userRole || '').toLowerCase() === 'admin') {
    return { recorded: false, ignored: 'admin_actor', product_id: pid };
  }

  const prodRes = await db.query('SELECT ProductId FROM Products WHERE ProductId = @pid LIMIT 1', { pid });
  if (!prodRes.recordset || prodRes.recordset.length === 0) {
    throw notFound('Không tìm thấy mô hình sản phẩm');
  }

  const uid = Number(userId) > 0 ? parseInt(userId, 10) : null;
  const actorKey = uid ? `u:${uid}` : `g:${String(sessionKey || 'anon').slice(0, 64)}`;
  if (isBurstThrottled(actorKey, pid)) {
    return { recorded: false, throttled: true, product_id: pid };
  }

  if (uid) {
    const out = await db.withTransaction(async (q) => {
      const upcRes = await q(`
        INSERT INTO user_product_clicks (user_id, product_id, click_count, last_clicked_at)
        VALUES (@uid, @pid, 1, NOW())
        ON CONFLICT (user_id, product_id) DO UPDATE
        SET click_count = user_product_clicks.click_count + 1,
            last_clicked_at = NOW()
        RETURNING click_count, last_clicked_at
      `, { uid, pid });

      const userClicks = Number(upcRes.recordset?.[0]?.click_count || 1);
      const uniqueDelta = userClicks === 1 ? 1 : 0;

      const pcsRes = await q(`
        INSERT INTO product_click_stats (product_id, total_clicks, unique_user_clicks, last_clicked_at)
        VALUES (@pid, 1, @uniqueDelta, NOW())
        ON CONFLICT (product_id) DO UPDATE
        SET total_clicks = product_click_stats.total_clicks + 1,
            unique_user_clicks = product_click_stats.unique_user_clicks + @uniqueDelta,
            last_clicked_at = NOW()
        RETURNING total_clicks, unique_user_clicks, last_clicked_at
      `, { pid, uniqueDelta });

      await q('UPDATE Users SET last_active_at = NOW() WHERE UserId = @uid', { uid });

      return {
        recorded: true,
        product_id: pid,
        user_click_count: userClicks,
        total_clicks: Number(pcsRes.recordset?.[0]?.total_clicks || 1),
        unique_user_clicks: Number(pcsRes.recordset?.[0]?.unique_user_clicks || uniqueDelta),
        last_clicked_at: pcsRes.recordset?.[0]?.last_clicked_at || null
      };
    });
    return out;
  }

  const pcsRes = await db.query(`
    INSERT INTO product_click_stats (product_id, total_clicks, unique_user_clicks, last_clicked_at)
    VALUES (@pid, 1, 0, NOW())
    ON CONFLICT (product_id) DO UPDATE
    SET total_clicks = product_click_stats.total_clicks + 1,
        last_clicked_at = NOW()
    RETURNING total_clicks, unique_user_clicks, last_clicked_at
  `, { pid });

  return {
    recorded: true,
    product_id: pid,
    user_click_count: null,
    total_clicks: Number(pcsRes.recordset?.[0]?.total_clicks || 1),
    unique_user_clicks: Number(pcsRes.recordset?.[0]?.unique_user_clicks || 0),
    last_clicked_at: pcsRes.recordset?.[0]?.last_clicked_at || null
  };
}

function computeProductInterestSignal({ totalClicks, soldCount, stock, status }) {
  const clicks = Number(totalClicks || 0);
  const sold = Number(soldCount || 0);
  const qty = Number(stock || 0);
  const st = String(status || '').toLowerCase();

  if (clicks >= 5 && (st === 'sold_out' || qty <= 0)) return 'out_of_stock_demand';
  if (clicks >= 5 && qty > 0 && qty <= 2) return 'low_stock_hot';
  if (clicks >= 8 && sold === 0) return 'high_view_no_sale';
  if (clicks >= 5 && sold > 0) return 'hot_seller';
  return 'normal';
}

async function getSuperAdminUserInsights({
  search = '',
  page = 1,
  limit = 20,
  topLimit = 25,
  productFilter = 'all',
  productSearch = '',
  productSort = 'clicks_desc',
  customerSegment = 'all'
} = {}) {
  const cleanPage = Math.max(1, parseInt(page, 10) || 1);
  const cleanLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const cleanTopLimit = Math.min(50, Math.max(1, parseInt(topLimit, 10) || 25));
  const offset = (cleanPage - 1) * cleanLimit;
  const qSearch = String(search || '').trim();
  const qProdSearch = String(productSearch || '').trim();
  const pFilter = String(productFilter || 'all').toLowerCase();
  const pSort = String(productSort || 'clicks_desc').toLowerCase();
  const cSeg = String(customerSegment || 'all').toLowerCase();

  const soldStatsJoinSql = `
    LEFT JOIN (
      SELECT
        oi.ProductId AS product_id,
        COALESCE(SUM(oi.Quantity), 0)::int AS sold_count
      FROM OrderItems oi
      INNER JOIN Orders o ON o.OrderId = oi.OrderId
        AND UPPER(COALESCE(o.Status, '')) <> 'CANCELLED'
        AND UPPER(COALESCE(o.PaymentStatus, '')) <> 'REFUNDED'
      GROUP BY oi.ProductId
    ) sold_stats ON sold_stats.product_id = p.ProductId
  `;

  // 1. KPI Summary toàn cục (độc lập với bộ lọc đang chọn)
  const [prodSummaryRes, custSummaryRes] = await Promise.all([
    db.query(`
      SELECT
        COALESCE(SUM(pcs.total_clicks), 0)::int AS total_clicks,
        COUNT(*) FILTER (WHERE pcs.total_clicks > 0)::int AS viewed_products,
        COALESCE(SUM(COALESCE(sold_stats.sold_count, 0)) FILTER (WHERE pcs.total_clicks > 0), 0)::int AS viewed_products_sold,
        COUNT(*) FILTER (WHERE pcs.total_clicks >= 5 AND (LOWER(COALESCE(p.Status, '')) = 'sold_out' OR COALESCE(p.Stock, 0) <= 2))::int AS hot_low_stock_count,
        COUNT(*) FILTER (WHERE pcs.total_clicks >= 8 AND COALESCE(sold_stats.sold_count, 0) = 0)::int AS high_interest_no_sale_count
      FROM product_click_stats pcs
      INNER JOIN Products p ON p.ProductId = pcs.product_id
      ${soldStatsJoinSql}
      WHERE pcs.total_clicks > 0 AND COALESCE(p.IsActive, TRUE) = TRUE
    `),
    db.query(`
      SELECT
        COUNT(*) FILTER (WHERE COALESCE(clk.total_clicks, 0) > 0)::int AS engaged_accounts,
        COUNT(*) FILTER (WHERE COALESCE(clk.total_clicks, 0) >= 3 AND COALESCE(ord.total_orders, 0) = 0)::int AS hot_leads_count
      FROM Users u
      LEFT JOIN (
        SELECT user_id, SUM(click_count)::int AS total_clicks
        FROM user_product_clicks
        GROUP BY user_id
      ) clk ON clk.user_id = u.UserId
      LEFT JOIN (
        SELECT UserId, COUNT(*)::int AS total_orders
        FROM Orders
        WHERE UserId IS NOT NULL
        GROUP BY UserId
      ) ord ON ord.UserId = u.UserId
      WHERE LOWER(COALESCE(u.Role, 'customer')) = 'customer'
    `)
  ]);

  const psRow = prodSummaryRes.recordset?.[0] || {};
  const csRow = custSummaryRes.recordset?.[0] || {};
  const sumTotalClicks = Number(psRow.total_clicks || 0);
  const sumViewedSold = Number(psRow.viewed_products_sold || 0);

  // 2. Top sản phẩm được quan tâm (kèm tồn kho, đã bán, CVR%, phân tách khách lẻ vs tài khoản)
  const prodWhere = ['pcs.total_clicks > 0', 'COALESCE(p.IsActive, TRUE) = TRUE'];
  const prodParams = { topLimit: cleanTopLimit };
  if (qProdSearch) {
    prodWhere.push('(p.Name ILIKE @pSearch OR p.SKU ILIKE @pSearch OR COALESCE(p.Brand, \'\') ILIKE @pSearch)');
    prodParams.pSearch = `%${qProdSearch}%`;
  }
  if (pFilter === 'in_stock') {
    prodWhere.push("LOWER(COALESCE(p.Status, 'in_stock')) = 'in_stock' AND COALESCE(p.Stock, 0) > 0");
  } else if (pFilter === 'pre_order') {
    prodWhere.push("LOWER(COALESCE(p.Status, '')) = 'pre_order'");
  } else if (pFilter === 'low_or_out') {
    prodWhere.push("(LOWER(COALESCE(p.Status, '')) = 'sold_out' OR COALESCE(p.Stock, 0) <= 2)");
  } else if (pFilter === 'no_sale') {
    prodWhere.push('pcs.total_clicks >= 5 AND COALESCE(sold_stats.sold_count, 0) = 0');
  }

  let prodOrderSql = 'pcs.total_clicks DESC, pcs.unique_user_clicks DESC, pcs.last_clicked_at DESC';
  if (pSort === 'accounts_desc') {
    prodOrderSql = 'COALESCE(ac.customer_accounts, pcs.unique_user_clicks) DESC, pcs.total_clicks DESC';
  } else if (pSort === 'sold_desc') {
    prodOrderSql = 'COALESCE(sold_stats.sold_count, 0) DESC, pcs.total_clicks DESC';
  } else if (pSort === 'stock_asc') {
    prodOrderSql = 'COALESCE(p.Stock, 0) ASC, pcs.total_clicks DESC';
  } else if (pSort === 'recent') {
    prodOrderSql = 'pcs.last_clicked_at DESC NULLS LAST, pcs.total_clicks DESC';
  }

  const topProductsRes = await db.query(`
    SELECT
      pcs.product_id,
      p.SKU AS sku,
      p.Name AS name,
      p.Brand AS brand,
      p.ImageUrl AS image_url,
      COALESCE(p.Price, 0) AS price,
      COALESCE(p.PriceBox, p.Price, 0) AS price_box,
      COALESCE(p.PriceCard, 0) AS price_card,
      COALESCE(p.DiscountPercent, 0)::int AS discount_percent,
      COALESCE(p.Stock, 0)::int AS stock,
      COALESCE(p.StockBox, 0)::int AS stock_box,
      COALESCE(p.StockCard, 0)::int AS stock_card,
      COALESCE(sold_stats.sold_count, 0)::int AS sold_count,
      COALESCE(p.Status, 'in_stock') AS status,
      pcs.total_clicks,
      pcs.unique_user_clicks,
      COALESCE(ac.customer_accounts, 0)::int AS customer_accounts,
      COALESCE(ac.account_clicks, 0)::int AS account_clicks,
      pcs.last_clicked_at
    FROM product_click_stats pcs
    INNER JOIN Products p ON p.ProductId = pcs.product_id
    ${soldStatsJoinSql}
    LEFT JOIN (
      SELECT
        upc.product_id,
        COUNT(DISTINCT upc.user_id)::int AS customer_accounts,
        COALESCE(SUM(upc.click_count), 0)::int AS account_clicks
      FROM user_product_clicks upc
      INNER JOIN Users u ON u.UserId = upc.user_id
      WHERE LOWER(COALESCE(u.Role, 'customer')) = 'customer'
      GROUP BY upc.product_id
    ) ac ON ac.product_id = pcs.product_id
    WHERE ${prodWhere.join(' AND ')}
    ORDER BY ${prodOrderSql}
    LIMIT @topLimit
  `, prodParams);

  // 3. Phân tích quan tâm theo tài khoản (kèm Hạng VIP, chi tiêu đơn hoàn tất, số đơn, phân khúc hành vi)
  const whereParts = ["LOWER(COALESCE(u.Role, 'customer')) = 'customer'"];
  const params = { lim: cleanLimit, off: offset };
  if (qSearch) {
    whereParts.push('(u.FullName ILIKE @search OR u.Email ILIKE @search OR u.Phone ILIKE @search)');
    params.search = `%${qSearch}%`;
  }
  if (cSeg === 'hot_leads') {
    whereParts.push('COALESCE(clk.total_clicks, 0) > 0 AND COALESCE(ord.total_orders, 0) = 0');
  } else if (cSeg === 'repeat_buyers') {
    whereParts.push('COALESCE(ord.total_orders, 0) > 0');
  } else if (cSeg === 'active_viewers') {
    whereParts.push('COALESCE(clk.total_clicks, 0) > 0');
  }
  const whereSql = `WHERE ${whereParts.join(' AND ')}`;

  const baseFromSql = `
    FROM Users u
    LEFT JOIN LATERAL (
      SELECT
        COALESCE(SUM(t.click_count), 0)::int AS total_clicks,
        COALESCE(
          (
            SELECT jsonb_agg(
              jsonb_build_object(
                'product_id', sub.product_id,
                'sku', sub.sku,
                'name', sub.name,
                'click_count', sub.click_count,
                'stock', sub.stock,
                'status', sub.status,
                'discount_percent', sub.discount_percent,
                'last_clicked_at', sub.last_clicked_at
              )
              ORDER BY sub.click_count DESC, sub.last_clicked_at DESC
            )
            FROM (
              SELECT
                upc.product_id,
                p.SKU AS sku,
                p.Name AS name,
                upc.click_count,
                COALESCE(p.Stock, 0)::int AS stock,
                COALESCE(p.Status, 'in_stock') AS status,
                COALESCE(p.DiscountPercent, 0)::int AS discount_percent,
                upc.last_clicked_at
              FROM user_product_clicks upc
              INNER JOIN Products p ON p.ProductId = upc.product_id
              WHERE upc.user_id = u.UserId
              ORDER BY upc.click_count DESC, upc.last_clicked_at DESC
              LIMIT 3
            ) sub
          ),
          '[]'::jsonb
        ) AS top_models
      FROM user_product_clicks t
      WHERE t.user_id = u.UserId
    ) clk ON TRUE
    LEFT JOIN LATERAL (
      SELECT
        COUNT(*)::int AS total_orders,
        COALESCE(SUM(CASE WHEN o.Status IN ('DELIVERED', 'COMPLETED') THEN GREATEST(0, COALESCE(o.Total, 0) - COALESCE(o.ShippingFee, 0)) ELSE 0 END), 0)::numeric AS delivered_spent
      FROM Orders o
      WHERE o.UserId = u.UserId
    ) ord ON TRUE
  `;

  const countRes = await db.query(`SELECT COUNT(*)::int AS total ${baseFromSql} ${whereSql}`, params);
  const totalCustomers = Number(countRes.recordset?.[0]?.total || 0);

  const customersRes = await db.query(`
    SELECT
      u.UserId AS user_id,
      u.FullName AS full_name,
      u.Email AS email,
      u.Phone AS phone,
      u.AvatarUrl AS avatar_url,
      COALESCE(u.loyalty_points, 0)::int AS loyalty_points,
      COALESCE(u.last_active_at, u.LastLoginAt, u.CreatedAt) AS last_active_at,
      COALESCE(clk.total_clicks, 0)::int AS total_clicks,
      COALESCE(clk.top_models, '[]'::jsonb) AS top_clicked_models,
      COALESCE(ord.total_orders, 0)::int AS total_orders,
      COALESCE(ord.delivered_spent, 0)::numeric AS delivered_spent
    ${baseFromSql}
    ${whereSql}
    ORDER BY total_clicks DESC, delivered_spent DESC, last_active_at DESC NULLS LAST, u.UserId DESC
    LIMIT @lim OFFSET @off
  `, params);

  const customers = (customersRes.recordset || []).map((row) => {
    let topModels = row.top_clicked_models;
    if (typeof topModels === 'string') {
      try { topModels = JSON.parse(topModels); } catch (_) { topModels = []; }
    }
    return {
      user_id: Number(row.user_id),
      full_name: row.full_name || '',
      email: row.email || '',
      phone: row.phone || '',
      avatar_url: row.avatar_url || 'image/anh-clone.jpg',
      total_clicks: Number(row.total_clicks || 0),
      top_clicked_models: Array.isArray(topModels) ? topModels : [],
      total_orders: Number(row.total_orders || 0),
      delivered_spent: Number(row.delivered_spent || 0),
      loyalty_points: Number(row.loyalty_points || 0),
      last_active_at: row.last_active_at || null
    };
  });

  const topProducts = (topProductsRes.recordset || []).map((r) => {
    const totalClicks = Number(r.total_clicks || 0);
    const soldCount = Number(r.sold_count || 0);
    const stock = Number(r.stock || 0);
    const accountClicks = Number(r.account_clicks || 0);
    const guestClicks = Math.max(0, totalClicks - accountClicks);
    const uniqueAccounts = Number(r.customer_accounts || r.unique_user_clicks || 0);
    const conversionRate = totalClicks > 0
      ? Math.min(100, Number(((soldCount / totalClicks) * 100).toFixed(1)))
      : 0;
    return {
      product_id: Number(r.product_id),
      sku: r.sku || '',
      name: r.name || '',
      brand: r.brand || '',
      image_url: r.image_url || 'image/logo-minigt.webp',
      price: Number(r.price || 0),
      price_box: Number(r.price_box || r.price || 0),
      price_card: Number(r.price_card || 0),
      discount_percent: Number(r.discount_percent || 0),
      stock,
      stock_box: Number(r.stock_box || 0),
      stock_card: Number(r.stock_card || 0),
      sold_count: soldCount,
      status: r.status || 'in_stock',
      total_clicks: totalClicks,
      unique_user_clicks: uniqueAccounts,
      account_clicks: accountClicks,
      guest_clicks: guestClicks,
      conversion_rate: conversionRate,
      signal: computeProductInterestSignal({ totalClicks, soldCount, stock, status: r.status }),
      last_clicked_at: r.last_clicked_at || null
    };
  });

  return {
    summary: {
      total_clicks: sumTotalClicks,
      viewed_products: Number(psRow.viewed_products || 0),
      engaged_accounts: Number(csRow.engaged_accounts || 0),
      hot_low_stock_count: Number(psRow.hot_low_stock_count || 0),
      high_interest_no_sale_count: Number(psRow.high_interest_no_sale_count || 0),
      hot_leads_count: Number(csRow.hot_leads_count || 0),
      avg_conversion_pct: sumTotalClicks > 0
        ? Math.min(100, Number(((sumViewedSold / sumTotalClicks) * 100).toFixed(1)))
        : 0
    },
    top_products: topProducts,
    customers,
    pagination: {
      page: cleanPage,
      limit: cleanLimit,
      total: totalCustomers,
      totalPages: Math.max(1, Math.ceil(totalCustomers / cleanLimit))
    }
  };
}

module.exports = {
  trackProductClick,
  getSuperAdminUserInsights
};
