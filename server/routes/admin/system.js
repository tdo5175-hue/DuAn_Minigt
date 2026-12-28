/**
 * ADMIN SYSTEM ROUTES (DASHBOARD, ANALYTICS, SETTINGS, INSIGHTS & AI QUOTA)
 */
const express = require('express');
const router = express.Router();
const db = require('../../config/db');
const auditService = require('../../services/auditService');
const aiChatService = require('../../services/aiChatService');
const { ok, created, badRequest, notFound, conflict, forbidden } = require('../../utils/http');
const v = require('../../utils/validators');
const analyticsService = require('../../services/analyticsService');
const settingsService = require('../../services/settingsService');
const trackingService = require('../../services/trackingService');
const orderService = require('../../services/orderService');
const aiAgentService = require('../../services/aiAgentService');
const { isSuperAdmin, requireSuperAdmin } = require('../../middleware/auth');
const { stripMonetaryFieldsFromOrder } = require('./helpers');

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
