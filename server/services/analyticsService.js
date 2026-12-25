/**
 * ANALYTICS SERVICE — THỐNG KÊ SUPER ADMIN CHUẨN MÚI GIỜ VIỆT NAM (Asia/Ho_Chi_Minh)
 * - Tách bạch doanh thu tiền hàng / phí ship / cọc Pre-Order, tỉ lệ hoàn tất & hủy, chuỗi ngày liên tục zero-fill.
 * - Strip sạch mọi trường tiền/doanh thu nếu người gọi không phải Super Admin.
 */
const db = require('../config/db');
const orderService = require('./orderService');
const settingsService = require('./settingsService');
const { badRequest } = require('../utils/http');

const VALID_RANGES = ['today', '7d', '30d', '12m', 'custom'];

function getTodayVnYmd() {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

function addDaysYmd(ymd, deltaDays) {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function addMonthsFirstYmd(ymd, deltaMonths) {
  const [y, m] = ymd.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + deltaMonths, 1));
  return d.toISOString().slice(0, 10);
}

function diffDaysInclusive(startYmd, endYmd) {
  const a = new Date(`${startYmd}T00:00:00Z`).getTime();
  const b = new Date(`${endYmd}T00:00:00Z`).getTime();
  return Math.round((b - a) / 86400000) + 1;
}

function parseIsoYmd(raw, fieldName) {
  const s = String(raw || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    throw badRequest(`Tham số ${fieldName} phải đúng định dạng YYYY-MM-DD`);
  }
  const d = new Date(`${s}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) {
    throw badRequest(`Ngày ${fieldName}="${s}" không tồn tại`);
  }
  return s;
}

function resolveAnalyticsRange(query = {}) {
  const explicit = query.range ?? query.period;
  const range = explicit ? String(explicit).trim().toLowerCase() : '7d';
  if (!VALID_RANGES.includes(range)) {
    throw badRequest(`Tham số range không hợp lệ (hỗ trợ: ${VALID_RANGES.join(', ')})`);
  }

  const todayVn = getTodayVnYmd();
  let startDate = todayVn;
  let endDate = todayVn;
  let prevStartDate = todayVn;
  let prevEndDate = todayVn;
  let granularity = 'day';

  if (range === 'today') {
    startDate = todayVn;
    endDate = todayVn;
    prevStartDate = addDaysYmd(todayVn, -1);
    prevEndDate = prevStartDate;
  } else if (range === '7d') {
    startDate = addDaysYmd(todayVn, -6);
    endDate = todayVn;
    prevStartDate = addDaysYmd(todayVn, -13);
    prevEndDate = addDaysYmd(todayVn, -7);
  } else if (range === '30d') {
    startDate = addDaysYmd(todayVn, -29);
    endDate = todayVn;
    prevStartDate = addDaysYmd(todayVn, -59);
    prevEndDate = addDaysYmd(todayVn, -30);
  } else if (range === '12m') {
    const thisMonthStart = `${todayVn.slice(0, 7)}-01`;
    startDate = addMonthsFirstYmd(thisMonthStart, -11);
    endDate = todayVn;
    prevStartDate = addMonthsFirstYmd(startDate, -12);
    prevEndDate = addDaysYmd(startDate, -1);
    granularity = 'month';
  } else {
    startDate = parseIsoYmd(query.from, 'from');
    endDate = parseIsoYmd(query.to, 'to');
    if (startDate > endDate) {
      throw badRequest('Ngày bắt đầu (from) phải nhỏ hơn hoặc bằng ngày kết thúc (to)');
    }
    const span = diffDaysInclusive(startDate, endDate);
    if (span > 731) {
      throw badRequest('Khoảng lọc tối đa 731 ngày');
    }
    prevStartDate = addDaysYmd(startDate, -span);
    prevEndDate = addDaysYmd(startDate, -1);
    granularity = span > 92 ? 'month' : 'day';
  }

  return { range, startDate, endDate, prevStartDate, prevEndDate, granularity, timezone: 'Asia/Ho_Chi_Minh' };
}

function calcGrowthPct(curr, prev) {
  const c = Number(curr || 0);
  const p = Number(prev || 0);
  if (p <= 0) return c > 0 ? 100 : 0;
  return Number((((c - p) / p) * 100).toFixed(1));
}

function formatVnd(amount) {
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(Number(amount) || 0))}đ`;
}

async function getAnalyticsData({ query = {}, isSuperAdmin = false, stripMonetaryOrderFn = (o) => o } = {}) {
  const rangeInfo = resolveAnalyticsRange(query);

  let lowStockThreshold = 5;
  try {
    const settings = await settingsService.getAll();
    lowStockThreshold = Math.max(1, Number(settings.low_stock_threshold) || 5);
  } catch (_) {}

  const rangeParams = {
    startDate: rangeInfo.startDate,
    endDate: rangeInfo.endDate,
    prevStartDate: rangeInfo.prevStartDate,
    prevEndDate: rangeInfo.prevEndDate
  };

  const timeseriesQuery = rangeInfo.granularity === 'month'
    ? db.query(`
        WITH series AS (
          SELECT generate_series(
            DATE_TRUNC('month', @startDate::date),
            DATE_TRUNC('month', @endDate::date),
            INTERVAL '1 month'
          )::date AS bucket_date
        ),
        agg AS (
          SELECT
            DATE_TRUNC('month', o.CreatedAt AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS bucket_date,
            COALESCE(SUM(CASE
              WHEN UPPER(COALESCE(o.Status,'')) <> 'CANCELLED' AND UPPER(COALESCE(o.PaymentStatus,'')) = 'PAID'
                THEN GREATEST(0, COALESCE(o.Total, 0) - COALESCE(o.ShippingFee, 0))
              WHEN UPPER(COALESCE(o.Status,'')) <> 'CANCELLED' AND UPPER(COALESCE(o.PaymentStatus,'')) = 'PARTIALLY_PAID'
                THEN COALESCE(o.DepositAmount, 0)
              ELSE 0 END), 0) AS product_revenue,
            COALESCE(SUM(CASE
              WHEN UPPER(COALESCE(o.Status,'')) <> 'CANCELLED' AND UPPER(COALESCE(o.PaymentStatus,'')) = 'PAID'
                THEN COALESCE(o.ShippingFee, 0)
              ELSE 0 END), 0) AS shipping_revenue,
            COALESCE(SUM(CASE
              WHEN UPPER(COALESCE(o.Status,'')) <> 'CANCELLED' AND UPPER(COALESCE(o.PaymentStatus,'')) = 'PAID'
                THEN COALESCE(o.Total, 0)
              WHEN UPPER(COALESCE(o.Status,'')) <> 'CANCELLED' AND UPPER(COALESCE(o.PaymentStatus,'')) = 'PARTIALLY_PAID'
                THEN COALESCE(o.DepositAmount, 0)
              ELSE 0 END), 0) AS revenue,
            COUNT(*)::int AS order_count,
            COUNT(*) FILTER (WHERE UPPER(COALESCE(o.Status, '')) = 'DELIVERED')::int AS completed_count,
            COUNT(*) FILTER (WHERE UPPER(COALESCE(o.Status, '')) = 'CANCELLED')::int AS cancelled_count
          FROM Orders o
          WHERE (o.CreatedAt AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN @startDate::date AND @endDate::date
          GROUP BY 1
        )
        SELECT
          TO_CHAR(s.bucket_date, 'YYYY-MM') AS date,
          TO_CHAR(s.bucket_date, 'MM/YYYY') AS label,
          COALESCE(a.revenue, 0) AS revenue,
          COALESCE(a.product_revenue, 0) AS product_revenue,
          COALESCE(a.shipping_revenue, 0) AS shipping_revenue,
          COALESCE(a.order_count, 0)::int AS order_count,
          COALESCE(a.completed_count, 0)::int AS completed_count,
          COALESCE(a.cancelled_count, 0)::int AS cancelled_count
        FROM series s
        LEFT JOIN agg a ON a.bucket_date = s.bucket_date
        ORDER BY s.bucket_date ASC
      `, rangeParams)
    : db.query(`
        WITH series AS (
          SELECT generate_series(@startDate::date, @endDate::date, INTERVAL '1 day')::date AS bucket_date
        ),
        agg AS (
          SELECT
            (o.CreatedAt AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS bucket_date,
            COALESCE(SUM(CASE
              WHEN UPPER(COALESCE(o.Status,'')) <> 'CANCELLED' AND UPPER(COALESCE(o.PaymentStatus,'')) = 'PAID'
                THEN GREATEST(0, COALESCE(o.Total, 0) - COALESCE(o.ShippingFee, 0))
              WHEN UPPER(COALESCE(o.Status,'')) <> 'CANCELLED' AND UPPER(COALESCE(o.PaymentStatus,'')) = 'PARTIALLY_PAID'
                THEN COALESCE(o.DepositAmount, 0)
              ELSE 0 END), 0) AS product_revenue,
            COALESCE(SUM(CASE
              WHEN UPPER(COALESCE(o.Status,'')) <> 'CANCELLED' AND UPPER(COALESCE(o.PaymentStatus,'')) = 'PAID'
                THEN COALESCE(o.ShippingFee, 0)
              ELSE 0 END), 0) AS shipping_revenue,
            COALESCE(SUM(CASE
              WHEN UPPER(COALESCE(o.Status,'')) <> 'CANCELLED' AND UPPER(COALESCE(o.PaymentStatus,'')) = 'PAID'
                THEN COALESCE(o.Total, 0)
              WHEN UPPER(COALESCE(o.Status,'')) <> 'CANCELLED' AND UPPER(COALESCE(o.PaymentStatus,'')) = 'PARTIALLY_PAID'
                THEN COALESCE(o.DepositAmount, 0)
              ELSE 0 END), 0) AS revenue,
            COUNT(*)::int AS order_count,
            COUNT(*) FILTER (WHERE UPPER(COALESCE(o.Status, '')) = 'DELIVERED')::int AS completed_count,
            COUNT(*) FILTER (WHERE UPPER(COALESCE(o.Status, '')) = 'CANCELLED')::int AS cancelled_count
          FROM Orders o
          WHERE (o.CreatedAt AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN @startDate::date AND @endDate::date
          GROUP BY 1
        )
        SELECT
          TO_CHAR(s.bucket_date, 'YYYY-MM-DD') AS date,
          TO_CHAR(s.bucket_date, 'DD/MM') AS label,
          COALESCE(a.revenue, 0) AS revenue,
          COALESCE(a.product_revenue, 0) AS product_revenue,
          COALESCE(a.shipping_revenue, 0) AS shipping_revenue,
          COALESCE(a.order_count, 0)::int AS order_count,
          COALESCE(a.completed_count, 0)::int AS completed_count,
          COALESCE(a.cancelled_count, 0)::int AS cancelled_count
        FROM series s
        LEFT JOIN agg a ON a.bucket_date = s.bucket_date
        ORDER BY s.bucket_date ASC
      `, rangeParams);

  const [
    productsRes,
    allOrdersAggRes,
    rangeAggRes,
    prevAggRes,
    payBreakdownRes,
    usersCountRes,
    subscribersCountRes,
    waitingChatsRes,
    topProductsRes,
    lowStockRes,
    tsRes
  ] = await Promise.all([
    db.query(`
      SELECT
        COUNT(*) AS "totalProducts",
        COALESCE(SUM(CASE
          WHEN COALESCE(Status, 'in_stock') <> 'pre_order'
           AND (
             (COALESCE(PackagingType, 'both') <> 'card_only' AND COALESCE(StockBox, 0) <= @lowStock)
             OR (COALESCE(PackagingType, 'both') <> 'box_only' AND COALESCE(StockCard, 0) <= @lowStock)
             OR COALESCE(Stock, 0) <= @lowStock
           )
          THEN 1 ELSE 0 END), 0) AS "lowStockCount",
        COALESCE(SUM(CASE WHEN Stock = 0 OR Status = 'sold_out' THEN 1 ELSE 0 END), 0) AS "outOfStockCount"
      FROM Products WHERE IsActive = TRUE
    `, { lowStock: lowStockThreshold }),

    db.query(`
      SELECT
        COUNT(*)::int AS total_orders,
        COALESCE(SUM(CASE WHEN UPPER(COALESCE(Status,'')) <> 'CANCELLED' AND UPPER(COALESCE(PaymentStatus,'')) = 'PAID' THEN Total
                          WHEN UPPER(COALESCE(Status,'')) <> 'CANCELLED' AND UPPER(COALESCE(PaymentStatus,'')) = 'PARTIALLY_PAID' THEN DepositAmount
                          ELSE 0 END), 0) AS total_revenue,
        COALESCE(SUM(CASE WHEN UPPER(COALESCE(Status,'')) <> 'CANCELLED' AND UPPER(COALESCE(PaymentStatus,'')) <> 'REFUNDED'
                          THEN Total ELSE 0 END), 0) AS gross_order_revenue,
        COALESCE(SUM(CASE WHEN UPPER(COALESCE(Status,'')) <> 'CANCELLED' AND UPPER(COALESCE(PaymentStatus,'')) = 'PARTIALLY_PAID' THEN DepositAmount ELSE 0 END), 0) AS total_deposits,
        COUNT(*) FILTER (WHERE UPPER(COALESCE(Status,'')) = 'PENDING')::int AS pending_orders,
        COUNT(*) FILTER (WHERE UPPER(COALESCE(Status,'')) = 'CONFIRMED')::int AS confirmed_orders,
        COUNT(*) FILTER (WHERE UPPER(COALESCE(Status,'')) = 'PREPARING')::int AS preparing_orders,
        COUNT(*) FILTER (WHERE UPPER(COALESCE(Status,'')) = 'SHIPPING')::int AS shipping_orders,
        COUNT(*) FILTER (WHERE UPPER(COALESCE(Status,'')) = 'DELIVERED')::int AS delivered_orders,
        COUNT(*) FILTER (WHERE UPPER(COALESCE(Status,'')) = 'CANCELLED')::int AS cancelled_orders
      FROM Orders
    `),

    db.query(`
      SELECT
        COUNT(*)::int AS total_orders,
        COALESCE(SUM(CASE WHEN UPPER(COALESCE(Status,'')) <> 'CANCELLED' AND UPPER(COALESCE(PaymentStatus,'')) = 'PAID'
                          THEN GREATEST(0, COALESCE(Total, 0) - COALESCE(ShippingFee, 0)) ELSE 0 END), 0) AS paid_product_revenue,
        COALESCE(SUM(CASE WHEN UPPER(COALESCE(Status,'')) <> 'CANCELLED' AND UPPER(COALESCE(PaymentStatus,'')) = 'PAID'
                          THEN COALESCE(ShippingFee, 0) ELSE 0 END), 0) AS shipping_revenue,
        COALESCE(SUM(CASE WHEN UPPER(COALESCE(Status,'')) <> 'CANCELLED' AND UPPER(COALESCE(PaymentStatus,'')) = 'PARTIALLY_PAID'
                          THEN COALESCE(DepositAmount, 0) ELSE 0 END), 0) AS preorder_deposit_collected,
        COALESCE(SUM(CASE WHEN UPPER(COALESCE(Status,'')) <> 'CANCELLED' AND UPPER(COALESCE(PaymentStatus,'')) <> 'REFUNDED'
                          THEN COALESCE(Total, 0) ELSE 0 END), 0) AS gross_order_revenue,
        COUNT(*) FILTER (WHERE UPPER(COALESCE(Status,'')) <> 'CANCELLED' AND UPPER(COALESCE(PaymentStatus,'')) IN ('PAID','PARTIALLY_PAID'))::int AS revenue_order_count,
        COUNT(*) FILTER (WHERE UPPER(COALESCE(Status,'')) = 'PENDING')::int AS pending_count,
        COUNT(*) FILTER (WHERE UPPER(COALESCE(Status,'')) = 'CONFIRMED')::int AS confirmed_count,
        COUNT(*) FILTER (WHERE UPPER(COALESCE(Status,'')) = 'PREPARING')::int AS preparing_count,
        COUNT(*) FILTER (WHERE UPPER(COALESCE(Status,'')) = 'SHIPPING')::int AS shipping_count,
        COUNT(*) FILTER (WHERE UPPER(COALESCE(Status,'')) = 'DELIVERED')::int AS completed_count,
        COUNT(*) FILTER (WHERE UPPER(COALESCE(Status,'')) = 'CANCELLED')::int AS cancelled_count,
        COUNT(*) FILTER (WHERE UPPER(COALESCE(Status,'')) IN ('PENDING','CONFIRMED','PREPARING','SHIPPING'))::int AS in_progress_count,
        COUNT(*) FILTER (WHERE COALESCE(HasPreOrder, FALSE) = TRUE AND COALESCE(PreOrderNotified, FALSE) = FALSE AND UPPER(COALESCE(Status,'')) IN ('PENDING','CONFIRMED'))::int AS preorder_waiting_count
      FROM Orders
      WHERE (CreatedAt AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN @startDate::date AND @endDate::date
    `, rangeParams),

    db.query(`
      SELECT
        COUNT(*)::int AS total_orders,
        COALESCE(SUM(CASE WHEN UPPER(COALESCE(Status,'')) <> 'CANCELLED' AND UPPER(COALESCE(PaymentStatus,'')) = 'PAID'
                          THEN COALESCE(Total, 0)
                          WHEN UPPER(COALESCE(Status,'')) <> 'CANCELLED' AND UPPER(COALESCE(PaymentStatus,'')) = 'PARTIALLY_PAID'
                          THEN COALESCE(DepositAmount, 0)
                          ELSE 0 END), 0) AS total_collected_revenue
      FROM Orders
      WHERE (CreatedAt AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN @prevStartDate::date AND @prevEndDate::date
    `, rangeParams),

    db.query(`
      SELECT
        CASE
          WHEN UPPER(COALESCE(PaymentMethod, '')) IN ('VIETQR_PAYOS', 'PAYOS') THEN 'PAYOS_QR'
          WHEN UPPER(COALESCE(PaymentMethod, '')) = 'COD' THEN 'COD'
          WHEN UPPER(COALESCE(PaymentMethod, '')) = 'DEPOSIT' THEN 'DEPOSIT'
          ELSE 'BANK_TRANSFER'
        END AS method,
        COUNT(*)::int AS count,
        COALESCE(SUM(CASE WHEN UPPER(COALESCE(Status,'')) <> 'CANCELLED' AND UPPER(COALESCE(PaymentStatus,'')) = 'PAID'
                          THEN COALESCE(Total, 0)
                          WHEN UPPER(COALESCE(Status,'')) <> 'CANCELLED' AND UPPER(COALESCE(PaymentStatus,'')) = 'PARTIALLY_PAID'
                          THEN COALESCE(DepositAmount, 0)
                          ELSE 0 END), 0) AS revenue
      FROM Orders
      WHERE (CreatedAt AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN @startDate::date AND @endDate::date
        AND UPPER(COALESCE(Status, '')) <> 'CANCELLED'
      GROUP BY 1
      ORDER BY count DESC
    `, rangeParams),

    db.query(`SELECT COUNT(*) AS "total" FROM Users WHERE LOWER(COALESCE(Role, 'customer')) NOT IN ('admin', 'super_admin')`),
    db.query(`SELECT COUNT(*) AS "total" FROM Newsletter`),
    db.query(`
      SELECT COUNT(*)::int AS waiting_chats
      FROM chat_conversations c
      WHERE EXISTS (SELECT 1 FROM chat_messages m WHERE m.conversation_id = c.id)
        AND (
          c.status = 'waiting_admin'
          OR (c.status = 'admin_joined' AND COALESCE(c.unread_admin, 0) > 0)
          OR EXISTS (
            SELECT 1 FROM chat_messages m
            WHERE m.conversation_id = c.id
              AND m.sender_type = 'user'
              AND COALESCE(m.needs_admin_reply, FALSE) = TRUE
              AND COALESCE(m.escalation_resolved, FALSE) = FALSE
          )
        )
    `).catch(() => ({ recordset: [{ waiting_chats: 0 }] })),

    db.query(`
      SELECT
        p.ProductId, p.Sku, p.Name, p.ImageUrl, p.Stock,
        COALESCE(SUM(oi.Quantity), 0)::int AS quantity_sold,
        COALESCE(SUM(oi.UnitPrice * oi.Quantity), 0) AS revenue
      FROM OrderItems oi
      JOIN Orders o ON o.OrderId = oi.OrderId
        AND (o.CreatedAt AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN @startDate::date AND @endDate::date
        AND UPPER(COALESCE(o.Status, '')) <> 'CANCELLED'
        AND UPPER(COALESCE(o.PaymentStatus, '')) <> 'REFUNDED'
      JOIN Products p ON p.ProductId = oi.ProductId
      GROUP BY p.ProductId, p.Sku, p.Name, p.ImageUrl, p.Stock
      ORDER BY quantity_sold DESC, revenue DESC
      LIMIT 5
    `, rangeParams),

    db.query(`
      SELECT ProductId, Sku, Name, ImageUrl, PackagingType, Stock, StockBox, StockCard, Status
      FROM Products
      WHERE IsActive = TRUE
        AND COALESCE(Status, 'in_stock') <> 'pre_order'
        AND (
          (COALESCE(PackagingType, 'both') <> 'card_only' AND COALESCE(StockBox, 0) <= @lowStock)
          OR (COALESCE(PackagingType, 'both') <> 'box_only' AND COALESCE(StockCard, 0) <= @lowStock)
          OR COALESCE(Stock, 0) <= @lowStock
        )
      ORDER BY Stock ASC, ProductId ASC
      LIMIT 30
    `, { lowStock: lowStockThreshold }),

    timeseriesQuery
  ]);

  const p = productsRes.recordset[0] || {};
  const allO = allOrdersAggRes.recordset[0] || {};
  const rAgg = rangeAggRes.recordset[0] || {};
  const prevAgg = prevAggRes.recordset[0] || {};

  // Chỉ số tài chính theo đúng kỳ lọc (giờ VN)
  const paidProdRev = Number(rAgg.paid_product_revenue || 0);
  const shipRev = Number(rAgg.shipping_revenue || 0);
  const depositCollected = Number(rAgg.preorder_deposit_collected || 0);
  const netProductRev = paidProdRev + depositCollected;
  const totalCollectedRev = netProductRev + shipRev;
  const revOrderCount = Number(rAgg.revenue_order_count || 0);
  const aov = revOrderCount > 0 ? Math.round(totalCollectedRev / revOrderCount) : 0;

  const rTotalOrders = Number(rAgg.total_orders || 0);
  const rCompleted = Number(rAgg.completed_count || 0);
  const rCancelled = Number(rAgg.cancelled_count || 0);
  const rResolved = rCompleted + rCancelled;

  const orderKpis = {
    total_orders: rTotalOrders,
    completed_count: rCompleted,
    in_progress_count: Number(rAgg.in_progress_count || 0),
    preorder_waiting_count: Number(rAgg.preorder_waiting_count || 0),
    cancelled_count: rCancelled,
    pending_count: Number(rAgg.pending_count || 0),
    confirmed_count: Number(rAgg.confirmed_count || 0),
    preparing_count: Number(rAgg.preparing_count || 0),
    shipping_count: Number(rAgg.shipping_count || 0),
    completion_rate_overall: rTotalOrders > 0 ? Number(((rCompleted / rTotalOrders) * 100).toFixed(1)) : 0,
    completion_rate_resolved: rResolved > 0 ? Number(((rCompleted / rResolved) * 100).toFixed(1)) : 0,
    cancel_rate: rTotalOrders > 0 ? Number(((rCancelled / rTotalOrders) * 100).toFixed(1)) : 0
  };

  const growthPct = {
    orders: calcGrowthPct(rTotalOrders, prevAgg.total_orders),
    ...(isSuperAdmin ? { revenue: calcGrowthPct(totalCollectedRev, prevAgg.total_collected_revenue) } : {})
  };

  const statusCountsMap = {
    PENDING: orderKpis.pending_count,
    CONFIRMED: orderKpis.confirmed_count,
    PREPARING: orderKpis.preparing_count,
    SHIPPING: orderKpis.shipping_count,
    DELIVERED: rCompleted,
    CANCELLED: rCancelled
  };
  const statusBreakdown = Object.entries(statusCountsMap).map(([status, count]) => ({
    status,
    count,
    pct: rTotalOrders > 0 ? Number(((count / rTotalOrders) * 100).toFixed(1)) : 0
  }));

  const payRows = payBreakdownRes.recordset || [];
  const payTotalCount = payRows.reduce((acc, r) => acc + Number(r.count || 0), 0);
  const paymentBreakdown = payRows.map(row => ({
    method: row.method,
    count: Number(row.count || 0),
    pct: payTotalCount > 0 ? Number(((Number(row.count || 0) / payTotalCount) * 100).toFixed(1)) : 0,
    ...(isSuperAdmin ? { revenue: Number(row.revenue || 0) } : {})
  }));

  const tsRows = tsRes.recordset || [];
  const timeseries = tsRows.map(r => ({
    date: r.date,
    label: r.label,
    ...(isSuperAdmin ? {
      revenue: Number(r.revenue || 0),
      product_revenue: Number(r.product_revenue || 0),
      shipping_revenue: Number(r.shipping_revenue || 0)
    } : {}),
    order_count: Number(r.order_count || 0),
    completed_count: Number(r.completed_count || 0),
    cancelled_count: Number(r.cancelled_count || 0)
  }));

  const topProducts = (topProductsRes.recordset || []).map(b => ({
    productId: Number(b.ProductId ?? b.productid),
    id: Number(b.ProductId ?? b.productid),
    sku: b.Sku ?? b.sku,
    name: b.Name ?? b.name,
    imageUrl: b.ImageUrl ?? b.imageurl,
    stock: Number(b.Stock ?? b.stock ?? 0),
    quantity_sold: Number(b.quantity_sold || 0),
    unitsSold: Number(b.quantity_sold || 0),
    ...(isSuperAdmin ? { revenue: Number(b.revenue || 0) } : {})
  }));

  const lowStockItems = (lowStockRes.recordset || []).map(item => ({
    productId: Number(item.ProductId ?? item.productid),
    sku: item.Sku ?? item.sku,
    name: item.Name ?? item.name,
    imageUrl: item.ImageUrl ?? item.imageurl,
    packagingType: item.PackagingType ?? item.packagingtype ?? 'both',
    stock: Number(item.Stock ?? item.stock ?? 0),
    stockBox: Number(item.StockBox ?? item.stockbox ?? 0),
    stockCard: Number(item.StockCard ?? item.stockcard ?? 0),
    status: item.Status ?? item.status ?? 'in_stock',
    threshold: lowStockThreshold
  }));

  // Giữ nguyên các field legacy cho dashboard Admin hiện tại
  const allTotalRevenue = Number(allO.total_revenue || 0);
  const allGrossRevenue = Number(allO.gross_order_revenue || 0);
  const allTotalOrders = Number(allO.total_orders || 0);
  const allDelivered = Number(allO.delivered_orders || 0);
  const allCancelled = Number(allO.cancelled_orders || 0);
  const legacyCompletionRate = allTotalOrders > 0 ? Number(((allDelivered / allTotalOrders) * 100).toFixed(1)) : 0;
  const legacyResolved = Math.max(0, allTotalOrders - allCancelled);
  const legacyNonCancelledRate = legacyResolved > 0 ? Number(((allDelivered / legacyResolved) * 100).toFixed(1)) : 0;

  const totalProductsVal = Number(p.totalProducts ?? p.totalproducts ?? 0);
  const lowStockVal = Number(p.lowStockCount ?? p.lowstockcount ?? 0);
  const outOfStockVal = Number(p.outOfStockCount ?? p.outofstockcount ?? 0);
  const totalCustVal = Number(usersCountRes.recordset[0]?.total ?? 0);
  const totalSubVal = Number(subscribersCountRes.recordset[0]?.total ?? 0);
  const waitingChatsCount = Number(waitingChatsRes?.recordset?.[0]?.waiting_chats ?? 0);
  const recentOrders = [];

  const chartSeries = {
    period: rangeInfo.range,
    range: rangeInfo.range,
    labels: tsRows.map(r => r.label),
    ...(isSuperAdmin ? {
      revenue: tsRows.map(r => Number(r.revenue || 0)),
      product_revenue: tsRows.map(r => Number(r.product_revenue || 0))
    } : {}),
    orders: tsRows.map(r => Number(r.order_count || 0)),
    deliveredOrders: tsRows.map(r => Number(r.completed_count || 0))
  };

  const kpis = {
    ...(isSuperAdmin ? {
      revenue: {
        total: allTotalRevenue,
        totalFormatted: formatVnd(allTotalRevenue),
        rangeTotal: totalCollectedRev,
        netProductRevenue: netProductRev,
        shippingRevenue: shipRev,
        preorderDepositCollected: depositCollected,
        aov
      }
    } : {}),
    orders: {
      total: allTotalOrders,
      pending: Number(allO.pending_orders || 0),
      delivered: allDelivered,
      completionRate: legacyCompletionRate
    },
    products: { total: totalProductsVal, lowStock: lowStockVal },
    customers: { total: totalCustVal }
  };

  const statsPayload = {
    ...(isSuperAdmin ? {
      totalRevenue: allTotalRevenue,
      grossOrderRevenue: allGrossRevenue,
      totalDeposits: Number(allO.total_deposits || 0)
    } : {}),
    totalOrders: allTotalOrders,
    totalProducts: totalProductsVal,
    lowStockProducts: lowStockVal,
    outOfStockProducts: outOfStockVal,
    totalCustomers: totalCustVal,
    totalSubscribers: totalSubVal,
    pendingOrders: Number(allO.pending_orders || 0),
    confirmedOrders: Number(allO.confirmed_orders || 0),
    preparingOrders: Number(allO.preparing_orders || 0),
    shippingOrders: Number(allO.shipping_orders || 0),
    deliveredOrders: allDelivered,
    cancelledOrders: allCancelled,
    completionRate: legacyCompletionRate,
    nonCancelledCompletionRate: legacyNonCancelledRate
  };

  return {
    range_meta: rangeInfo,
    ...(isSuperAdmin ? {
      financial: {
        net_product_revenue: netProductRev,
        shipping_revenue: shipRev,
        preorder_deposit_collected: depositCollected,
        total_collected_revenue: totalCollectedRev,
        gross_order_revenue: Number(rAgg.gross_order_revenue || 0),
        aov
      }
    } : {}),
    growth_pct: growthPct,
    order_kpis: orderKpis,
    timeseries,
    status_breakdown: statusBreakdown,
    payment_breakdown: paymentBreakdown,
    top_products: topProducts,
    low_stock_items: lowStockItems,
    stats: statsPayload,
    kpis,
    chartSeries,
    recentOrders,
    waiting_chats_count: waitingChatsCount,
    bestSellers: topProducts.map(tp => ({
      id: tp.productId,
      sku: tp.sku,
      name: tp.name,
      image: tp.imageUrl,
      imageUrl: tp.imageUrl,
      stock: tp.stock,
      unitsSold: tp.quantity_sold,
      soldCount: tp.quantity_sold
    }))
  };
}

function csvCell(val) {
  let s = String(val ?? '');
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
}

async function exportAnalyticsCsv({ query = {} } = {}) {
  const data = await getAnalyticsData({ query, isSuperAdmin: true });
  const rm = data.range_meta;
  const fin = data.financial || {};
  const okpi = data.order_kpis || {};

  const ordersRes = await db.query(`
    SELECT
      OrderCode, FullName, Phone, Email, PaymentMethod, PaymentStatus, Status,
      Subtotal, ShippingFee, DepositAmount, Total,
      TO_CHAR(CreatedAt AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD HH24:MI:SS') AS created_vn
    FROM Orders
    WHERE (CreatedAt AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN @startDate::date AND @endDate::date
    ORDER BY CreatedAt DESC
  `, { startDate: rm.startDate, endDate: rm.endDate });

  const lines = [
    [csvCell('BÁO CÁO THỐNG KÊ MINI GT STORE'), csvCell(`Kỳ: ${rm.range} (${rm.startDate} -> ${rm.endDate})`), csvCell('Múi giờ: Asia/Ho_Chi_Minh')].join(','),
    [
      csvCell('Tiền hàng thực thu'), fin.net_product_revenue ?? 0,
      csvCell('Phí ship thu hộ'), fin.shipping_revenue ?? 0,
      csvCell('Cọc Pre-Order đang giữ'), fin.preorder_deposit_collected ?? 0,
      csvCell('Tổng thực thu'), fin.total_collected_revenue ?? 0,
      csvCell('AOV'), fin.aov ?? 0,
      csvCell('Tổng đơn'), okpi.total_orders ?? 0,
      csvCell('Tỉ lệ hoàn tất (%)'), okpi.completion_rate_overall ?? 0
    ].join(','),
    '',
    ['Mã đơn', 'Khách hàng', 'SĐT', 'Email', 'Phương thức', 'Thanh toán', 'Trạng thái', 'Tiền hàng', 'Phí ship', 'Đã cọc', 'Tổng đơn', 'Ngày tạo (VN)'].map(csvCell).join(',')
  ];

  for (const r of (ordersRes.recordset || [])) {
    lines.push([
      csvCell(r.OrderCode ?? r.ordercode),
      csvCell(r.FullName ?? r.fullname),
      csvCell(r.Phone ?? r.phone),
      csvCell(r.Email ?? r.email),
      csvCell(r.PaymentMethod ?? r.paymentmethod),
      csvCell(r.PaymentStatus ?? r.paymentstatus),
      csvCell(r.Status ?? r.status),
      Number(r.Subtotal ?? r.subtotal ?? 0),
      Number(r.ShippingFee ?? r.shippingfee ?? 0),
      Number(r.DepositAmount ?? r.depositamount ?? 0),
      Number(r.Total ?? r.total ?? 0),
      csvCell(r.created_vn || '')
    ].join(','));
  }

  return {
    csv: '\uFEFF' + lines.join('\r\n'),
    filename: `minigt-analytics-${rm.range}-${rm.startDate}-to-${rm.endDate}.csv`,
    rangeMeta: rm,
    rowCount: (ordersRes.recordset || []).length
  };
}

module.exports = {
  resolveAnalyticsRange,
  getAnalyticsData,
  exportAnalyticsCsv
};
