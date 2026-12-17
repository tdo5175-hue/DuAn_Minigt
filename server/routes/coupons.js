/**
 * ROUTE QUẢN LÝ MÃ GIẢM GIÁ & VOUCHER (ADMIN & CHECKOUT)
 */
const express = require('express');
const router = express.Router();
const couponService = require('../services/couponService');
const aiChatService = require('../services/aiChatService');
const auditService = require('../services/auditService');
const { authenticate, optionalAuth, requireAdmin, requirePinVerified } = require('../middleware/auth');

// GET /api/coupons — Danh sách mã công khai & ưu đãi VIP (ẩn mã cá nhân, mã hết lượt, mã hết hạn)
router.get('/', async (req, res, next) => {
  try {
    const list = await couponService.listAdminCoupons();
    const todayVn = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
    const active = list.filter((c) => {
      if (!c.isActive) return false;
      if (c.ownerUserId != null) return false;
      const limit = Number(c.usageLimit || 0);
      const used = Number(c.usedCount || 0);
      if (limit > 0 && used >= limit) return false;
      if (c.endDate && String(c.endDate).slice(0, 10) < todayVn) return false;
      if (c.startDate && String(c.startDate).slice(0, 10) > todayVn) return false;
      return true;
    });
    return res.status(200).json({
      success: true,
      data: active,
      vipCoupons: couponService.VIP_TIER_COUPONS
    });
  } catch (err) { next(err); }
});

// POST /api/coupons/validate — Kiểm tra & áp dụng mã giảm giá khi thanh toán
router.post('/validate', optionalAuth, async (req, res, next) => {
  try {
    const { code, subtotal, user, phone, email } = req.body;
    const result = await couponService.validateAndApplyCoupon(
      code,
      Number(subtotal || 0),
      req.user || user || null,
      { phone, email }
    );
    if (!result.valid) {
      return res.status(400).json({
        success: false,
        message: result.message
      });
    }
    return res.status(200).json({
      success: true,
      message: `Áp dụng mã ${result.code} thành công!`,
      data: result
    });
  } catch (err) { next(err); }
});

// GET /api/admin/coupons — Danh sách mã đầy đủ cho Admin Dashboard
router.get('/admin', authenticate, requireAdmin, requirePinVerified, async (req, res, next) => {
  try {
    const list = await couponService.listAdminCoupons();
    return res.status(200).json({
      success: true,
      data: list,
      vipTiers: couponService.VIP_TIER_COUPONS
    });
  } catch (err) { next(err); }
});

// POST /api/admin/coupons — Admin tạo mã giảm giá mới
router.post('/admin', authenticate, requireAdmin, requirePinVerified, async (req, res, next) => {
  try {
    const coupon = await couponService.createCoupon(req.body);
    aiChatService.invalidateStoreCache();
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'CREATE_VOUCHER',
      targetType: 'coupon',
      targetId: String(coupon.couponId || coupon.id || coupon.code),
      summary: `Tạo voucher "${coupon.code}" (${coupon.discountType === 'percent' ? `${coupon.discountValue}%` : `${coupon.discountValue}đ`})`
    });
    return res.status(201).json({
      success: true,
      message: `Tạo mã giảm giá "${coupon.code}" thành công!`,
      data: coupon
    });
  } catch (err) { next(err); }
});

// PUT /api/admin/coupons/:id — Admin chỉnh sửa mã giảm giá
router.put('/admin/:id', authenticate, requireAdmin, requirePinVerified, async (req, res, next) => {
  try {
    const coupon = await couponService.updateCoupon(req.params.id, req.body);
    if (!coupon) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy mã giảm giá để cập nhật' });
    }
    aiChatService.invalidateStoreCache();
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'UPDATE_VOUCHER',
      targetType: 'coupon',
      targetId: String(coupon.couponId || coupon.id || req.params.id),
      summary: `Cập nhật voucher "${coupon.code}" (${coupon.isActive ? 'kích hoạt' : 'tạm tắt'})`
    });
    return res.status(200).json({
      success: true,
      message: `Cập nhật mã giảm giá "${coupon.code}" thành công!`,
      data: coupon
    });
  } catch (err) { next(err); }
});

// DELETE /api/admin/coupons/:id — Admin xóa mã giảm giá
router.delete('/admin/:id', authenticate, requireAdmin, requirePinVerified, async (req, res, next) => {
  try {
    const existing = await couponService.listAdminCoupons().then(
      list => list.find(c => Number(c.couponId || c.id) === Number(req.params.id))
    ).catch(() => null);
    await couponService.deleteCoupon(req.params.id);
    aiChatService.invalidateStoreCache();
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'DELETE_VOUCHER',
      targetType: 'coupon',
      targetId: String(req.params.id),
      summary: `Xóa voucher ${existing ? `"${existing.code}"` : `#${req.params.id}`}`
    });
    return res.status(200).json({
      success: true,
      message: 'Đã xóa mã giảm giá thành công!'
    });
  } catch (err) { next(err); }
});

module.exports = router;
