/**
 * LOYALTY ROUTES (/api/loyalty) — ĐIỂM TÍCH LŨY, NHIỆM VỤ & ĐỔI QUÀ CHO HỘI VIÊN
 */
const express = require('express');
const router = express.Router();
const { authenticate, requireActiveUser } = require('../middleware/auth');
const loyaltyService = require('../services/loyaltyService');
const { ok } = require('../utils/http');

router.use(authenticate, requireActiveUser);

// GET /api/loyalty/overview
router.get('/overview', async (req, res, next) => {
  try {
    const data = await loyaltyService.getUserOverview(req.dbUser.UserId);
    return ok(res, data, 'OK');
  } catch (error) {
    next(error);
  }
});

// POST /api/loyalty/missions/claim
router.post('/missions/claim', async (req, res, next) => {
  try {
    const ident = req.body?.mission_code ?? req.body?.missionCode ?? req.body?.mission_type ?? req.body?.missionType;
    const data = await loyaltyService.claimMission(req.dbUser.UserId, ident);
    return ok(res, data, `Nhận thành công +${data.points_awarded} điểm tích lũy!`);
  } catch (error) {
    next(error);
  }
});

// POST /api/loyalty/redeem
router.post('/redeem', async (req, res, next) => {
  try {
    const data = await loyaltyService.redeemReward(req.dbUser.UserId, req.body || {});
    return ok(res, data, data.coupon_code
      ? `Đổi voucher thành công! Mã của bạn: ${data.coupon_code}`
      : `Đổi quà mô hình thành công! Mã đơn #${data.order_code}`);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
