/**
 * ANALYTICS / BEHAVIOR TRACKING ROUTES (/api/analytics)
 */
const express = require('express');
const router = express.Router();
const { optionalAuth } = require('../middleware/auth');
const trackingService = require('../services/trackingService');
const { ok } = require('../utils/http');

// POST /api/analytics/track-click — Cộng dồn lượt xem/click mô hình cho cả khách & hội viên
router.post('/track-click', optionalAuth, async (req, res, next) => {
  try {
    const productId = req.body?.product_id ?? req.body?.productId;
    const sessionKey = req.headers['x-session-id'] || req.ip || 'anon';
    const data = await trackingService.trackProductClick({
      productId,
      userId: req.user?.userId || null,
      userRole: req.user?.role || null,
      sessionKey
    });
    return ok(res, data, 'OK');
  } catch (error) {
    next(error);
  }
});

module.exports = router;
