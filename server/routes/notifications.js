/**
 * NOTIFICATION ROUTES — ĐỒNG BỘ THÔNG BÁO ĐA THIẾT BỊ (CUSTOMER & ADMIN)
 */
const express = require('express');
const { authenticate, requireActiveUser, requireAdmin, requirePinVerified } = require('../middleware/auth');
const notificationService = require('../services/notificationService');
const { ok } = require('../utils/http');

const customerRouter = express.Router();
customerRouter.use(authenticate, requireActiveUser);

// GET /api/notifications/customer?limit=30&unreadOnly=false
customerRouter.get('/customer', async (req, res, next) => {
  try {
    const data = await notificationService.getCustomerNotifications(req.user.userId, {
      limit: req.query.limit,
      unreadOnly: req.query.unreadOnly
    });
    return ok(res, data);
  } catch (err) {
    next(err);
  }
});

// POST /api/notifications/customer/read
customerRouter.post('/customer/read', async (req, res, next) => {
  try {
    const body = req.body || {};
    const data = await notificationService.markCustomerNotificationsRead(req.user.userId, {
      notificationIds: body.notificationIds,
      orderId: body.orderId,
      orderCode: body.orderCode,
      all: Boolean(body.all)
    });
    return ok(res, data, 'Đã cập nhật trạng thái đã đọc');
  } catch (err) {
    next(err);
  }
});

const adminRouter = express.Router();
adminRouter.use(authenticate, requireAdmin, requirePinVerified);

// GET /api/admin/notifications?limit=40&sinceId=0
adminRouter.get('/', async (req, res, next) => {
  try {
    const data = await notificationService.getAdminNotifications({
      limit: req.query.limit,
      sinceId: req.query.sinceId
    });
    return ok(res, data);
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/notifications/read
adminRouter.post('/read', async (req, res, next) => {
  try {
    const body = req.body || {};
    const data = await notificationService.markAdminNotificationsRead({
      notificationIds: body.notificationIds,
      all: Boolean(body.all)
    });
    return ok(res, data, 'Đã đánh dấu đã đọc');
  } catch (err) {
    next(err);
  }
});

// DELETE /api/admin/notifications
adminRouter.delete('/', async (req, res, next) => {
  try {
    const data = await notificationService.clearAdminNotifications();
    return ok(res, data, 'Đã xóa toàn bộ thông báo quản trị');
  } catch (err) {
    next(err);
  }
});

module.exports = {
  customerRouter,
  adminRouter
};
