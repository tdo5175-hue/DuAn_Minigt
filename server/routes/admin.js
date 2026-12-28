/**
 * ADMIN API ROUTER INDEX (/api/admin)
 * Modularized by domain for maintainability & clear RBAC boundaries:
 *   - admin/pin.js        (PIN 6-digit gate, mounted BEFORE requirePinVerified)
 *   - admin/system.js     (Dashboard, Analytics, Settings, Insights, AI Quota)
 *   - admin/products.js   (Categories, Products CRUD, Bulk Actions, Quick Stock)
 *   - admin/orders.js     (Orders, SPX Tracking, Refunds, Payments)
 *   - admin/users.js      (Customer 360, RBAC, PIN Management, Audit Logs)
 *   - admin/marketing.js  (Newsletter, Popup Ads, Coupons VIP, Loyalty)
 */
const express = require('express');
const router = express.Router();
const { authenticate, requireAdmin, requirePinVerified } = require('../middleware/auth');

router.use(authenticate, requireAdmin);
router.use(require('./admin/pin'));

router.use(requirePinVerified);
router.use(require('./admin/system'));
router.use(require('./admin/products'));
router.use(require('./admin/orders'));
router.use(require('./admin/users'));
router.use(require('./admin/marketing'));

module.exports = router;
