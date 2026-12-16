/**
 * PUBLIC STORE ADS ROUTES (/api/ads)
 */
const express = require('express');
const router = express.Router();
const adService = require('../services/adService');
const { ok } = require('../utils/http');

router.get(['/active', '/'], async (req, res, next) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const ads = await adService.listActiveAds();
    return ok(res, ads, 'Lấy danh sách quảng cáo đang hoạt động thành công');
  } catch (err) {
    next(err);
  }
});

module.exports = router;
