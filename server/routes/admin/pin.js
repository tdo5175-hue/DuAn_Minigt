/**
 * ADMIN PIN VERIFICATION ROUTE (/api/admin/verify-pin)
 */
const express = require('express');
const router = express.Router();
const db = require('../../config/db');
const auditService = require('../../services/auditService');
const aiChatService = require('../../services/aiChatService');
const { ok, created, badRequest, notFound, conflict, forbidden } = require('../../utils/http');
const v = require('../../utils/validators');
const bcrypt = require('bcryptjs');
const { isFixedSuperAdminEmail, isSuperAdmin, signToken } = require('../../middleware/auth');
const { buildSanitizedAuthUser } = require('./helpers');

// =====================================================================
// 0. XÁC THỰC MÃ PIN 6 SỐ (MOUNT TRƯỚC requirePinVerified)
// =====================================================================
router.post('/verify-pin', async (req, res, next) => {
  try {
    const pin = String(req.body?.pin ?? '').trim();
    if (!/^\d{6}$/.test(pin)) {
      return res.status(400).json({
        success: false,
        error: 'Mã PIN phải gồm đúng 6 chữ số.',
        message: 'Mã PIN phải gồm đúng 6 chữ số.',
        code: 'INVALID_PIN_FORMAT',
        data: null
      });
    }

    const uid = Number(req.dbUser?.UserId ?? req.user?.userId);
    const uRes = await db.query(`
      SELECT UserId, FullName, Email, Role, IsActive, AvatarUrl, Phone, Address, AuthProvider,
             admin_pin_hash, pin_failed_attempts, pin_locked_until, admin_notes, is_super_admin, CreatedAt
      FROM Users
      WHERE UserId = @uid
      LIMIT 1
    `, { uid });

    const rawUser = uRes.recordset && uRes.recordset[0];
    if (!rawUser) {
      return res.status(401).json({
        success: false,
        error: 'Tài khoản quản trị không tồn tại.',
        message: 'Tài khoản quản trị không tồn tại.',
        code: 'USER_NOT_FOUND',
        data: null
      });
    }

    const pinLockedUntil = rawUser.pin_locked_until ?? rawUser.PinLockedUntil ?? null;
    if (pinLockedUntil) {
      const lockedMs = new Date(pinLockedUntil).getTime();
      if (Number.isFinite(lockedMs) && lockedMs > Date.now()) {
        const remainingSeconds = Math.max(1, Math.ceil((lockedMs - Date.now()) / 1000));
        const remainingMinutes = Math.max(1, Math.ceil(remainingSeconds / 60));
        await auditService.logAdminAction({
          req,
          adminUser: req.dbUser,
          action: 'VERIFY_PIN_FAIL',
          targetType: 'user',
          targetId: String(uid),
          summary: `Xác thực PIN thất bại — tài khoản đang tạm khóa (${remainingSeconds}s còn lại)`
        });
        const lockMsg = `Tài khoản tạm khóa xác thực PIN trong ${remainingMinutes} phút do nhập sai quá 5 lần.`;
        return res.status(423).json({
          success: false,
          error: lockMsg,
          message: lockMsg,
          code: 'PIN_LOCKED',
          lockedUntil: pinLockedUntil,
          remainingSeconds,
          data: null
        });
      }
    }

    const adminPinHash = rawUser.admin_pin_hash ?? rawUser.AdminPinHash ?? null;
    if (!adminPinHash) {
      const notSetMsg = 'Tài khoản chưa được thiết lập mã PIN. Vui lòng liên hệ Super Admin.';
      return res.status(403).json({
        success: false,
        error: notSetMsg,
        message: notSetMsg,
        code: 'PIN_NOT_SET',
        data: null
      });
    }

    const matched = await bcrypt.compare(pin, adminPinHash);
    if (!matched) {
      const failRes = await db.query(`
        UPDATE Users
        SET pin_failed_attempts = COALESCE(pin_failed_attempts, 0) + 1,
            pin_locked_until = CASE
              WHEN COALESCE(pin_failed_attempts, 0) + 1 >= 5 THEN NOW() + INTERVAL '15 minutes'
              WHEN pin_locked_until IS NOT NULL AND pin_locked_until > NOW() THEN pin_locked_until
              ELSE NULL
            END
        WHERE UserId = @uid
        RETURNING pin_failed_attempts, pin_locked_until
      `, { uid });

      const updatedRow = (failRes.recordset && failRes.recordset[0]) || {};
      const nextAttempts = Number(updatedRow.pin_failed_attempts ?? updatedRow.PinFailedAttempts ?? 1);
      const nextLockedUntil = updatedRow.pin_locked_until ?? updatedRow.PinLockedUntil ?? null;
      const isLockedNow = nextAttempts >= 5 || (nextLockedUntil && new Date(nextLockedUntil).getTime() > Date.now());
      const remainingAttempts = Math.max(0, 5 - nextAttempts);

      await auditService.logAdminAction({
        req,
        adminUser: req.dbUser,
        action: 'VERIFY_PIN_FAIL',
        targetType: 'user',
        targetId: String(uid),
        summary: isLockedNow
          ? `Nhập sai mã PIN (${nextAttempts}/5) — khóa xác thực PIN 15 phút`
          : `Nhập sai mã PIN (${nextAttempts}/5)`
      });

      const failMsg = isLockedNow
        ? 'Bạn đã nhập sai mã PIN 5 lần liên tiếp. Tài khoản tạm khóa xác thực PIN trong 15 phút.'
        : `Mã PIN không chính xác (sai ${nextAttempts}/5 lần, còn ${remainingAttempts} lần thử).`;

      return res.status(isLockedNow ? 423 : 401).json({
        success: false,
        error: failMsg,
        message: failMsg,
        code: isLockedNow ? 'PIN_LOCKED' : 'INVALID_PIN',
        failedAttempts: nextAttempts,
        remainingAttempts,
        lockedUntil: isLockedNow ? nextLockedUntil : null,
        ...(isLockedNow ? { remainingSeconds: 15 * 60 } : {}),
        data: null
      });
    }

    await db.query(`
      UPDATE Users
      SET pin_failed_attempts = 0,
          pin_locked_until = NULL
      WHERE UserId = @uid
    `, { uid });

    const token = signToken(req.dbUser, { pinVerified: true });
    const cleanUser = buildSanitizedAuthUser(rawUser, req.dbUser, { pinVerified: true });

    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'VERIFY_PIN_SUCCESS',
      targetType: 'auth',
      targetId: String(uid),
      summary: `Xác thực mã PIN 6 số thành công (${req.dbUser.Email})`
    });

    return res.status(200).json({
      success: true,
      message: 'Xác thực mã PIN thành công!',
      token,
      pin_verified: true,
      user: cleanUser,
      data: {
        token,
        pin_verified: true,
        user: cleanUser
      }
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
