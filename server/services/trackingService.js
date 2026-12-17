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

async function trackProductClick({ productId, userId = null, sessionKey = '' } = {}) {
  const pid = parseInt(productId, 10);
  if (!Number.isInteger(pid) || pid <= 0) {
    throw badRequest('product_id không hợp lệ');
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

async function getSuperAdminUserInsights({ search = '', page = 1, limit = 20, topLimit = 10 } = {}) {
  const cleanPage = Math.max(1, parseInt(page, 10) || 1);
  const cleanLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const cleanTopLimit = Math.min(50, Math.max(1, parseInt(topLimit, 10) || 10));
  const offset = (cleanPage - 1) * cleanLimit;
  const qSearch = String(search || '').trim();

  const topProductsRes = await db.query(`
    SELECT
      pcs.product_id,
      p.SKU AS sku,
      p.Name AS name,
      pcs.total_clicks,
      pcs.unique_user_clicks,
      pcs.last_clicked_at
    FROM product_click_stats pcs
    INNER JOIN Products p ON p.ProductId = pcs.product_id
    WHERE pcs.total_clicks > 0
    ORDER BY pcs.total_clicks DESC, pcs.unique_user_clicks DESC, pcs.last_clicked_at DESC
    LIMIT @topLimit
  `, { topLimit: cleanTopLimit });

  const whereParts = ["LOWER(COALESCE(u.Role, 'customer')) = 'customer'"];
  const params = { lim: cleanLimit, off: offset };
  if (qSearch) {
    whereParts.push('(u.FullName ILIKE @search OR u.Email ILIKE @search OR u.Phone ILIKE @search)');
    params.search = `%${qSearch}%`;
  }
  const whereSql = `WHERE ${whereParts.join(' AND ')}`;

  const countRes = await db.query(`SELECT COUNT(*)::int AS total FROM Users u ${whereSql}`, params);
  const totalCustomers = Number(countRes.recordset?.[0]?.total || 0);

  const customersRes = await db.query(`
    SELECT
      u.UserId AS user_id,
      u.FullName AS full_name,
      u.Email AS email,
      u.Phone AS phone,
      COALESCE(u.loyalty_points, 0)::int AS loyalty_points,
      COALESCE(u.last_active_at, u.LastLoginAt, u.CreatedAt) AS last_active_at,
      COALESCE(clk.total_clicks, 0)::int AS total_clicks,
      COALESCE(clk.top_models, '[]'::jsonb) AS top_clicked_models,
      COALESCE(ord.total_orders, 0)::int AS total_orders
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
      SELECT COUNT(*)::int AS total_orders
      FROM Orders o
      WHERE o.UserId = u.UserId
    ) ord ON TRUE
    ${whereSql}
    ORDER BY total_clicks DESC, last_active_at DESC NULLS LAST, u.UserId DESC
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
      total_clicks: Number(row.total_clicks || 0),
      top_clicked_models: Array.isArray(topModels) ? topModels : [],
      total_orders: Number(row.total_orders || 0),
      loyalty_points: Number(row.loyalty_points || 0),
      last_active_at: row.last_active_at || null
    };
  });

  return {
    top_products: (topProductsRes.recordset || []).map((r) => ({
      product_id: Number(r.product_id),
      sku: r.sku || '',
      name: r.name || '',
      total_clicks: Number(r.total_clicks || 0),
      unique_user_clicks: Number(r.unique_user_clicks || 0),
      last_clicked_at: r.last_clicked_at || null
    })),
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
