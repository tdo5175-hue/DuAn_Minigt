/**
 * SUPER ADMIN USERS 360, RBAC, PIN & AUDIT LOG ROUTES
 */
const express = require('express');
const router = express.Router();
const db = require('../../config/db');
const auditService = require('../../services/auditService');
const aiChatService = require('../../services/aiChatService');
const { ok, created, badRequest, notFound, conflict, forbidden } = require('../../utils/http');
const v = require('../../utils/validators');
const bcrypt = require('bcryptjs');
const orderService = require('../../services/orderService');
const loyaltyService = require('../../services/loyaltyService');
const { SUPER_ADMIN_EMAILS, isFixedSuperAdminEmail, isSuperAdmin, requireSuperAdmin } = require('../../middleware/auth');
const { buildSanitizedAuthUser } = require('./helpers');

// =====================================================================
// 4. QUẢN LÝ TÀI KHOẢN & PHÂN QUYỀN (CHỈ SUPER ADMIN)
// =====================================================================
function mapAdminUserRecord(u) {
  const totalSpent = Number(u.TotalSpent ?? u.totalspent ?? 0);
  const vip = orderService.getCustomerVipInfo(totalSpent);
  const addrType = String(u.address_type ?? u.AddressType ?? 'new').trim().toLowerCase() === 'old' ? 'old' : 'new';
  const email = String(u.Email ?? u.email ?? '').trim();
  const role = String(u.Role ?? u.role ?? 'customer').trim().toLowerCase();
  const superAdmin = isSuperAdmin({ Email: email, Role: role });
  const fixedSuperAdmin = isFixedSuperAdminEmail(email);
  const hasPin = Boolean(u.HasPin ?? u.haspin ?? u.hasPin ?? (u.admin_pin_hash ?? u.AdminPinHash));
  const userId = Number(u.UserId ?? u.userid);

  return {
    id: userId,
    userId,
    fullName: u.FullName ?? u.fullname ?? '',
    email,
    role,
    isSuperAdmin: superAdmin,
    is_super_admin: superAdmin,
    isFixedSuperAdmin: fixedSuperAdmin,
    avatarUrl: u.AvatarUrl ?? u.avatarurl ?? 'image/anh-clone.jpg',
    authProvider: u.AuthProvider ?? u.authprovider ?? 'local',
    phone: u.Phone ?? u.phone ?? '',
    address: u.Address ?? u.address ?? '',
    notes: u.admin_notes ?? u.AdminNotes ?? '',
    addressType: addrType,
    provinceCode: u.province_code ?? u.ProvinceCode ?? null,
    provinceName: u.province_name ?? u.ProvinceName ?? null,
    districtCode: addrType === 'old' ? (u.district_code ?? u.DistrictCode ?? null) : null,
    districtName: addrType === 'old' ? (u.district_name ?? u.DistrictName ?? null) : null,
    wardCode: u.ward_code ?? u.WardCode ?? null,
    wardName: u.ward_name ?? u.WardName ?? null,
    streetDetail: u.street_detail ?? u.StreetDetail ?? null,
    isActive: Boolean(u.IsActive ?? u.isactive ?? true),
    hasPin,
    pinLockedUntil: u.pin_locked_until ?? u.PinLockedUntil ?? null,
    totalOrders: Number(u.TotalOrders ?? u.totalorders ?? 0),
    totalSpent,
    points: Math.max(0, Number(u.loyalty_points ?? u.LoyaltyPoints ?? 0)),
    loyalty_points: Math.max(0, Number(u.loyalty_points ?? u.LoyaltyPoints ?? 0)),
    disable_seasonal_theme: Boolean(u.disable_seasonal_theme ?? u.DisableSeasonalTheme ?? false),
    lastActiveAt: u.last_active_at ?? u.LastActiveAt ?? null,
    vipLevel: vip.level,
    vipLabel: vip.label,
    createdAt: u.CreatedAt ?? u.createdat ?? null,
    lastLoginAt: u.LastLoginAt ?? u.lastloginat ?? null
  };
}

router.get('/users', requireSuperAdmin, async (req, res, next) => {
  try {
    const { search, role } = req.query;
    const conditions = [];
    const params = {};

    if (search && String(search).trim()) {
      conditions.push('(u.FullName ILIKE @search OR u.Email ILIKE @search OR u.Phone ILIKE @search)');
      params.search = `%${String(search).trim()}%`;
    }

    const cleanRole = String(role || 'all').trim().toLowerCase();
    if (cleanRole === 'admin' || cleanRole === 'customer') {
      conditions.push('LOWER(COALESCE(u.Role, \'customer\')) = @roleFilter');
      params.roleFilter = cleanRole;
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const result = await db.query(`
      SELECT u.UserId, u.FullName, u.Email, u.Role, u.AvatarUrl, u.AuthProvider, u.Phone, u.Address,
             u.admin_notes, u.is_super_admin, u.pin_locked_until,
             (u.admin_pin_hash IS NOT NULL AND TRIM(u.admin_pin_hash) <> '') AS "HasPin",
             u.address_type, u.province_code, u.province_name, u.district_code, u.district_name,
             u.ward_code, u.ward_name, u.street_detail,
             COALESCE(u.loyalty_points, 0)::int AS loyalty_points,
             u.disable_seasonal_theme, u.last_active_at,
             u.IsActive, u.CreatedAt, u.LastLoginAt,
             COALESCE(ord.total_orders, 0) AS "TotalOrders",
             COALESCE(ord.total_spent, 0) AS "TotalSpent"
      FROM Users u
      LEFT JOIN LATERAL (
        SELECT COUNT(o.OrderId) AS total_orders,
               COALESCE(SUM(
                 CASE WHEN UPPER(o.Status) = 'DELIVERED'
                      THEN GREATEST(0, COALESCE(o.Total, 0) - COALESCE(o.ShippingFee, 0))
                      ELSE 0
                 END
               ), 0) AS total_spent
        FROM Orders o
        WHERE o.UserId = u.UserId
      ) ord ON TRUE
      ${where}
      ORDER BY u.CreatedAt DESC
    `, params);

    const users = (result.recordset || []).map(mapAdminUserRecord);

    return ok(res, users, 'Lấy danh sách người dùng thành công', { count: users.length });
  } catch (error) {
    next(error);
  }
});

router.post('/users', requireSuperAdmin, async (req, res, next) => {
  try {
    const fullName = v.str(req.body?.fullName, 100);
    const email = v.str(req.body?.email, 150).toLowerCase();
    const password = String(req.body?.password || '');
    const phone = v.str(req.body?.phone, 20);
    const address = v.str(req.body?.address, 255);
    const notes = v.str(req.body?.notes ?? req.body?.adminNotes, 1000);
    const role = String(req.body?.role || 'customer').trim().toLowerCase();
    const pin = String(req.body?.pin ?? '').trim();

    if (fullName.length < 2) {
      throw badRequest('Họ tên tài khoản phải có ít nhất 2 ký tự');
    }
    if (!v.isEmail(email)) {
      throw badRequest('Địa chỉ Email không hợp lệ');
    }
    if (password.length < 6) {
      throw badRequest('Mật khẩu phải có ít nhất 6 ký tự');
    }
    if (phone && !v.isPhone(phone)) {
      throw badRequest('Số điện thoại không đúng định dạng Việt Nam');
    }
    if (!['customer', 'admin'].includes(role)) {
      throw badRequest('Vai trò chỉ chấp nhận "customer" hoặc "admin"');
    }
    if (role === 'admin' && !/^\d{6}$/.test(pin)) {
      throw badRequest('Tài khoản Admin bắt buộc có mã PIN gồm đúng 6 chữ số');
    }

    const dupCheck = await db.query('SELECT UserId FROM Users WHERE LOWER(TRIM(Email)) = @email LIMIT 1', { email });
    if (dupCheck.recordset && dupCheck.recordset.length > 0) {
      throw conflict(`Email "${email}" đã tồn tại trong hệ thống`);
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const adminPinHash = role === 'admin' ? await bcrypt.hash(pin, 10) : null;

    const insRes = await db.query(`
      INSERT INTO Users (
        FullName, Email, PasswordHash, Phone, Address, admin_notes,
        AuthProvider, Role, IsActive, is_super_admin, admin_pin_hash,
        pin_failed_attempts, pin_locked_until, AvatarUrl
      )
      VALUES (
        @fullName, @email, @passwordHash, @phone, @address, @notes,
        'local', @role, TRUE, FALSE, @adminPinHash,
        0, NULL, 'image/anh-clone.jpg'
      )
      RETURNING UserId, FullName, Email, Role, AvatarUrl, AuthProvider, Phone, Address,
                admin_notes, is_super_admin, pin_locked_until,
                (admin_pin_hash IS NOT NULL AND TRIM(admin_pin_hash) <> '') AS "HasPin",
                address_type, province_code, province_name, district_code, district_name,
                ward_code, ward_name, street_detail, IsActive, CreatedAt, LastLoginAt
    `, {
      fullName,
      email,
      passwordHash,
      phone: phone || null,
      address: address || null,
      notes: notes || null,
      role,
      adminPinHash
    });

    const sanitizedUser = mapAdminUserRecord(insRes.recordset[0]);
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: role === 'admin' ? 'CREATE_ADMIN' : 'CREATE_USER',
      targetType: 'user',
      targetId: String(sanitizedUser.userId),
      summary: `Tạo tài khoản ${role === 'admin' ? 'Admin' : 'Khách hàng'}: ${email} (${fullName})`
    });

    return created(
      res,
      sanitizedUser,
      role === 'admin'
        ? `Đã tạo tài khoản Admin "${fullName}" thành công!`
        : `Đã tạo tài khoản khách hàng "${fullName}" thành công!`
    );
  } catch (error) {
    next(error);
  }
});

router.put('/users/:id', requireSuperAdmin, async (req, res, next) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (!Number.isInteger(userId) || userId <= 0) throw badRequest('ID tài khoản không hợp lệ');

    const check = await db.query('SELECT * FROM Users WHERE UserId = @userId LIMIT 1', { userId });
    if (!check.recordset || check.recordset.length === 0) {
      throw notFound('Không tìm thấy tài khoản người dùng');
    }
    const existing = check.recordset[0];

    const fullName = req.body?.fullName !== undefined
      ? v.str(req.body.fullName, 100)
      : String(existing.FullName ?? existing.fullname ?? '').trim();
    const phone = req.body?.phone !== undefined
      ? v.str(req.body.phone, 20)
      : String(existing.Phone ?? existing.phone ?? '').trim();
    const address = req.body?.address !== undefined
      ? v.str(req.body.address, 255)
      : String(existing.Address ?? existing.address ?? '').trim();
    const notes = (req.body?.notes !== undefined || req.body?.adminNotes !== undefined)
      ? v.str(req.body.notes ?? req.body.adminNotes, 1000)
      : String(existing.admin_notes ?? existing.AdminNotes ?? '');

    if (fullName.length < 2) throw badRequest('Họ tên phải có ít nhất 2 ký tự');
    if (phone && !v.isPhone(phone)) throw badRequest('Số điện thoại không đúng định dạng Việt Nam');

    const targetEmail = String(existing.Email ?? existing.email ?? '').trim();
    const newPassword = req.body?.newPassword !== undefined ? String(req.body.newPassword || '') : '';
    const hasNewPassword = newPassword.length > 0;
    if (hasNewPassword) {
      if (isFixedSuperAdminEmail(targetEmail) && userId !== Number(req.dbUser.UserId)) {
        throw forbidden('Không thể đặt lại mật khẩu của Super Admin cố định khác.', 'PROTECTED_SUPER_ADMIN');
      }
      if (newPassword.length < 6) throw badRequest('Mật khẩu mới phải có ít nhất 6 ký tự');
    }

    const rawPoints = req.body?.loyaltyPoints !== undefined ? req.body.loyaltyPoints : req.body?.loyalty_points;
    const hasPointsUpdate = rawPoints !== undefined && rawPoints !== null && String(rawPoints).trim() !== '';
    let nextPoints = null;
    if (hasPointsUpdate) {
      const pNum = parseInt(rawPoints, 10);
      if (!Number.isFinite(pNum) || pNum < 0 || pNum > 10000000) {
        throw badRequest('Điểm tích lũy phải là số nguyên từ 0 đến 10.000.000');
      }
      nextPoints = pNum;
    }

    const unlockPin = Boolean(req.body?.unlockPin);
    const passwordHash = hasNewPassword ? await bcrypt.hash(newPassword, 10) : null;

    const setParts = [
      'FullName = @fullName',
      'Phone = @phone',
      'Address = @address',
      'admin_notes = @notes'
    ];
    const qParams = {
      userId,
      fullName,
      phone: phone || null,
      address: address || null,
      notes: notes || null
    };
    if (passwordHash) {
      setParts.push('PasswordHash = @passwordHash');
      qParams.passwordHash = passwordHash;
    }
    if (nextPoints !== null) {
      setParts.push('loyalty_points = @nextPoints');
      qParams.nextPoints = nextPoints;
    }
    if (unlockPin) {
      setParts.push('pin_failed_attempts = 0', 'pin_locked_until = NULL');
    }

    const updRes = await db.query(`
      UPDATE Users
      SET ${setParts.join(', ')}
      WHERE UserId = @userId
      RETURNING UserId, FullName, Email, Role, AvatarUrl, AuthProvider, Phone, Address,
                admin_notes, is_super_admin, pin_locked_until,
                COALESCE(loyalty_points, 0)::int AS loyalty_points,
                (admin_pin_hash IS NOT NULL AND TRIM(admin_pin_hash) <> '') AS "HasPin",
                address_type, province_code, province_name, district_code, district_name,
                ward_code, ward_name, street_detail, IsActive, CreatedAt, LastLoginAt
    `, qParams);

    const sanitizedUser = mapAdminUserRecord(updRes.recordset[0]);
    const extras = [];
    if (hasNewPassword) extras.push('đặt lại mật khẩu');
    if (nextPoints !== null) extras.push(`cập nhật điểm -> ${nextPoints}`);
    if (unlockPin) extras.push('mở khóa PIN');
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'UPDATE_USER',
      targetType: 'user',
      targetId: String(userId),
      summary: `Cập nhật tài khoản ${sanitizedUser.email} (${sanitizedUser.fullName})${extras.length ? ' [' + extras.join(', ') + ']' : ''}`
    });

    return ok(res, sanitizedUser, 'Đã cập nhật thông tin tài khoản thành công');
  } catch (error) {
    next(error);
  }
});

router.put('/users/:id/password', requireSuperAdmin, async (req, res, next) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (!Number.isInteger(userId) || userId <= 0) throw badRequest('ID tài khoản không hợp lệ');
    const password = String(req.body?.password ?? req.body?.newPassword ?? '');
    if (password.length < 6) throw badRequest('Mật khẩu mới phải có ít nhất 6 ký tự');

    const check = await db.query('SELECT UserId, FullName, Email FROM Users WHERE UserId = @userId LIMIT 1', { userId });
    if (!check.recordset || check.recordset.length === 0) throw notFound('Không tìm thấy tài khoản người dùng');
    const targetUser = check.recordset[0];
    const targetEmail = String(targetUser.Email ?? targetUser.email ?? '').trim();

    if (isFixedSuperAdminEmail(targetEmail) && userId !== Number(req.dbUser.UserId)) {
      throw forbidden('Không thể đặt lại mật khẩu của Super Admin cố định khác.', 'PROTECTED_SUPER_ADMIN');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    await db.query('UPDATE Users SET PasswordHash = @passwordHash WHERE UserId = @userId', { userId, passwordHash });

    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'RESET_USER_PASSWORD',
      targetType: 'user',
      targetId: String(userId),
      summary: `Super Admin đặt lại mật khẩu cho tài khoản ${targetEmail}`
    });

    return ok(res, { userId }, `Đã đặt lại mật khẩu mới cho "${targetUser.FullName || targetUser.fullname || targetEmail}" thành công!`);
  } catch (error) {
    next(error);
  }
});

router.put('/users/:id/role', requireSuperAdmin, async (req, res, next) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (!Number.isInteger(userId) || userId <= 0) throw badRequest('ID tài khoản không hợp lệ');

    const role = String(req.body?.role || '').trim().toLowerCase();
    const pin = String(req.body?.pin ?? '').trim();

    if (!role || !['admin', 'customer'].includes(role)) {
      throw badRequest('Vai trò không hợp lệ');
    }

    const check = await db.query('SELECT UserId, FullName, Email, Role, admin_pin_hash FROM Users WHERE UserId = @userId LIMIT 1', { userId });
    if (!check.recordset || check.recordset.length === 0) {
      throw notFound('Không tìm thấy tài khoản người dùng');
    }
    const targetUser = check.recordset[0];
    const targetEmail = String(targetUser.Email ?? targetUser.email ?? '').trim();
    const currentRole = String(targetUser.Role ?? targetUser.role ?? 'customer').trim().toLowerCase();

    if (isFixedSuperAdminEmail(targetEmail)) {
      throw forbidden('Không thể xóa, khóa hoặc hạ quyền tài khoản Super Admin cố định.', 'PROTECTED_SUPER_ADMIN');
    }

    if (userId === Number(req.dbUser.UserId) && role !== 'admin') {
      throw badRequest('Không thể tự hạ quyền Quản trị viên của chính tài khoản đang đăng nhập');
    }

    if (role === 'admin' && currentRole !== 'admin') {
      if (!/^\d{6}$/.test(pin)) {
        throw badRequest('Khi nâng quyền lên Admin, bắt buộc phải thiết lập mã PIN 6 chữ số');
      }
      const pinHash = await bcrypt.hash(pin, 10);
      await db.query(`
        UPDATE Users
        SET Role = 'admin',
            is_super_admin = FALSE,
            admin_pin_hash = @pinHash,
            pin_failed_attempts = 0,
            pin_locked_until = NULL
        WHERE UserId = @userId
      `, { userId, pinHash });

      await auditService.logAdminAction({
        req,
        adminUser: req.dbUser,
        action: 'PROMOTE_ADMIN',
        targetType: 'user',
        targetId: String(userId),
        summary: `Nâng quyền tài khoản ${targetEmail} lên Admin (đã cấp mã PIN 6 số)`
      });
      return ok(res, { userId, role: 'admin', hasPin: true }, 'Đã nâng quyền người dùng thành Admin');
    }

    if (role === 'customer' && currentRole === 'admin') {
      await db.query(`
        UPDATE Users
        SET Role = 'customer',
            is_super_admin = FALSE,
            admin_pin_hash = NULL,
            pin_failed_attempts = 0,
            pin_locked_until = NULL
        WHERE UserId = @userId
      `, { userId });

      await auditService.logAdminAction({
        req,
        adminUser: req.dbUser,
        action: 'DEMOTE_ADMIN',
        targetType: 'user',
        targetId: String(userId),
        summary: `Hạ quyền Admin ${targetEmail} về Khách hàng (đã xóa PIN quản trị)`
      });
      return ok(res, { userId, role: 'customer', hasPin: false }, 'Đã hạ quyền Admin về Khách hàng');
    }

    return ok(res, {
      userId,
      role: currentRole,
      hasPin: Boolean(targetUser.admin_pin_hash ?? targetUser.AdminPinHash)
    }, `Vai trò tài khoản hiện đang là "${currentRole.toUpperCase()}"`);
  } catch (error) {
    next(error);
  }
});

router.put('/users/:id/pin', requireSuperAdmin, async (req, res, next) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (!Number.isInteger(userId) || userId <= 0) throw badRequest('ID tài khoản không hợp lệ');

    const pin = String(req.body?.pin ?? '').trim();
    if (!/^\d{6}$/.test(pin)) {
      return res.status(400).json({
        success: false,
        error: 'Mã PIN mới phải gồm đúng 6 chữ số.',
        message: 'Mã PIN mới phải gồm đúng 6 chữ số.',
        code: 'INVALID_PIN_FORMAT',
        data: null
      });
    }

    const check = await db.query('SELECT UserId, FullName, Email, Role FROM Users WHERE UserId = @userId LIMIT 1', { userId });
    if (!check.recordset || check.recordset.length === 0) {
      throw notFound('Không tìm thấy tài khoản người dùng');
    }
    const targetUser = check.recordset[0];
    const targetRole = String(targetUser.Role ?? targetUser.role ?? 'customer').trim().toLowerCase();
    const targetEmail = String(targetUser.Email ?? targetUser.email ?? '').trim();

    if (targetRole !== 'admin') {
      throw badRequest('Chỉ có thể cài đặt hoặc đổi mã PIN cho tài khoản Quản trị viên (Admin)');
    }

    const pinHash = await bcrypt.hash(pin, 10);
    await db.query(`
      UPDATE Users
      SET admin_pin_hash = @pinHash,
          pin_failed_attempts = 0,
          pin_locked_until = NULL
      WHERE UserId = @userId
    `, { userId, pinHash });

    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'CHANGE_PIN',
      targetType: 'user',
      targetId: String(userId),
      summary: `Đặt lại / thay đổi mã PIN 6 số cho tài khoản ${targetEmail}`
    });

    return ok(res, { userId, hasPin: true }, `Đã cập nhật mã PIN 6 số cho "${targetUser.FullName || targetUser.fullname || targetEmail}" thành công!`);
  } catch (error) {
    next(error);
  }
});

router.put('/users/:id/status', requireSuperAdmin, async (req, res, next) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (!Number.isInteger(userId) || userId <= 0) throw badRequest('ID tài khoản không hợp lệ');

    const check = await db.query('SELECT UserId, FullName, Email, Role FROM Users WHERE UserId = @userId LIMIT 1', { userId });
    if (!check.recordset || check.recordset.length === 0) {
      throw notFound('Không tìm thấy tài khoản người dùng');
    }
    const targetUser = check.recordset[0];
    const targetEmail = String(targetUser.Email ?? targetUser.email ?? '').trim();

    if (isFixedSuperAdminEmail(targetEmail)) {
      throw forbidden('Không thể xóa, khóa hoặc hạ quyền tài khoản Super Admin cố định.', 'PROTECTED_SUPER_ADMIN');
    }

    if (userId === Number(req.dbUser.UserId)) {
      throw badRequest('Không thể tự khóa tài khoản của chính mình');
    }

    const { isActive } = req.body || {};
    const activeVal = Boolean(isActive);
    await db.query('UPDATE Users SET IsActive = @active WHERE UserId = @userId', { userId, active: activeVal });

    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: activeVal ? 'UNLOCK_USER' : 'LOCK_USER',
      targetType: 'user',
      targetId: String(userId),
      summary: `${activeVal ? 'Mở khóa' : 'Khóa'} tài khoản ${targetEmail}`
    });

    return ok(res, { userId, isActive: activeVal }, `Đã ${activeVal ? 'mở khóa' : 'khóa'} tài khoản người dùng thành công`);
  } catch (error) {
    next(error);
  }
});

router.delete('/users/:id', requireSuperAdmin, async (req, res, next) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (isNaN(userId) || userId <= 0) throw badRequest('ID tài khoản không hợp lệ');

    const check = await db.query('SELECT UserId, FullName, Email, Role FROM Users WHERE UserId = @userId LIMIT 1', { userId });
    if (!check.recordset || check.recordset.length === 0) {
      throw notFound('Không tìm thấy tài khoản người dùng');
    }
    const targetUser = check.recordset[0];
    const targetEmail = String(targetUser.Email ?? targetUser.email ?? '').trim();
    const targetRole = String(targetUser.Role ?? targetUser.role ?? 'customer').trim().toLowerCase();

    if (isFixedSuperAdminEmail(targetEmail)) {
      throw forbidden('Không thể xóa, khóa hoặc hạ quyền tài khoản Super Admin cố định.', 'PROTECTED_SUPER_ADMIN');
    }

    if (userId === Number(req.dbUser.UserId)) {
      throw badRequest('Không thể xóa tài khoản của chính mình đang đăng nhập');
    }

    // 1. Gỡ liên kết khóa ngoại tuần tự để bảo toàn hồ sơ đơn hàng & lịch sử chat
    try {
      await db.query('UPDATE Orders SET UserId = NULL WHERE UserId = @userId', { userId });
    } catch (_) {}
    try {
      await db.query('UPDATE OrderStatusHistory SET ChangedBy = NULL WHERE ChangedBy = @userId', { userId });
    } catch (_) {}
    try {
      await db.query('UPDATE chat_conversations SET user_id = NULL WHERE user_id = @userId', { userId });
    } catch (_) {}
    try {
      await db.query('UPDATE coupon_usages SET user_id = NULL WHERE user_id = @userId', { userId });
    } catch (_) {}

    // 2. Xóa các đánh giá và thông báo gắn riêng user
    try {
      await db.query('DELETE FROM ProductReviews WHERE UserId = @userId', { userId });
    } catch (_) {}
    try {
      await db.query('DELETE FROM notifications WHERE user_id = @userId', { userId });
    } catch (_) {}

    // 3. Xóa vĩnh viễn tài khoản khỏi bảng Users (cho phép xóa customer và subordinate admin)
    await db.query('DELETE FROM Users WHERE UserId = @userId', { userId });

    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'DELETE_USER',
      targetType: 'user',
      targetId: String(userId),
      summary: `Xóa tài khoản ${targetRole === 'admin' ? 'Admin phụ' : 'Khách hàng'}: ${targetEmail} (${targetUser.FullName || targetUser.fullname || ''})`
    });

    return ok(res, { userId }, `Đã xóa vĩnh viễn tài khoản "${targetUser.FullName || targetUser.fullname || targetEmail}" thành công`);
  } catch (error) {
    next(error);
  }
});

// Lấy Hồ sơ 360° đầy đủ: thông tin, đơn hàng (tách riêng theo UserId), lịch sử điểm VIP, hội thoại Chat AI & hành vi quan tâm
router.get('/users/:id/orders', requireSuperAdmin, async (req, res, next) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (isNaN(userId) || userId <= 0) throw badRequest('ID tài khoản không hợp lệ');

    const uCheck = await db.query(`
      SELECT UserId, FullName, Email, Phone, Address, Role, AvatarUrl, admin_notes, is_super_admin,
             address_type, province_name, district_name, ward_name, street_detail,
             COALESCE(loyalty_points, 0)::int AS loyalty_points,
             IsActive, CreatedAt, LastLoginAt, last_active_at
      FROM Users
      WHERE UserId = @userId
      LIMIT 1
    `, { userId });
    if (!uCheck.recordset || !uCheck.recordset.length) {
      throw notFound('Không tìm thấy tài khoản người dùng');
    }
    const user = uCheck.recordset[0];

    const [ordersRes, loyaltyRes, chatConvRes, interestsRes] = await Promise.all([
      orderService.listOrders({ userId, pageSize: 100 }),
      loyaltyService.getUserTransactions(userId, 30).catch(() => ({ balance: Number(user.loyalty_points || 0), transactions: [] })),
      db.query(`
        SELECT id, session_id, status, COALESCE(pending_admin_count, 0)::int AS pending_admin_count,
               COALESCE(unread_admin, 0)::int AS unread_admin, updated_at
        FROM chat_conversations
        WHERE user_id = @userId
        ORDER BY updated_at DESC NULLS LAST, id DESC
        LIMIT 1
      `, { userId }).catch(() => ({ recordset: [] })),
      db.query(`
        SELECT upc.product_id, upc.click_count, upc.last_clicked_at,
               p.SKU AS sku, p.Name AS name, p.ImageUrl AS image_url, p.Price AS price, p.Status AS status
        FROM user_product_clicks upc
        INNER JOIN Products p ON p.ProductId = upc.product_id
        WHERE upc.user_id = @userId
        ORDER BY upc.click_count DESC, upc.last_clicked_at DESC
        LIMIT 6
      `, { userId }).catch(() => ({ recordset: [] }))
    ]);

    const orders = ordersRes.items || [];
    let deliveredOrders = 0;
    let processingOrders = 0;
    let cancelledOrders = 0;
    let totalSpent = 0;
    let deliveredSpent = 0;
    let deliveredShippingTotal = 0;

    for (const o of orders) {
      const st = String(o.status || '').toUpperCase();
      const goods = Math.max(0, Number(o.total || 0) - Number(o.shippingFee || 0));
      if (st === 'CANCELLED') {
        cancelledOrders += 1;
      } else {
        totalSpent += goods;
        if (st === 'DELIVERED') {
          deliveredOrders += 1;
          deliveredSpent += goods;
          deliveredShippingTotal += Math.max(0, Number(o.shippingFee || 0));
        } else {
          processingOrders += 1;
        }
      }
    }

    const activeOrderCount = deliveredOrders + processingOrders;
    const avgOrderValue = activeOrderCount > 0 ? Math.round(totalSpent / activeOrderCount) : 0;
    const vip = orderService.getCustomerVipInfo(deliveredSpent);

    let chatData = { conversationId: null, status: null, pendingAdminCount: 0, recentMessages: [] };
    const convRow = chatConvRes.recordset?.[0];
    if (convRow && convRow.id) {
      const msgRes = await db.query(`
        SELECT id, sender_type, sender_name, message, is_escalation, created_at
        FROM chat_messages
        WHERE conversation_id = @cid
        ORDER BY id DESC
        LIMIT 15
      `, { cid: convRow.id }).catch(() => ({ recordset: [] }));
      chatData = {
        conversationId: Number(convRow.id),
        sessionId: convRow.session_id || null,
        status: convRow.status || 'bot_active',
        pendingAdminCount: Number(convRow.pending_admin_count || 0),
        updatedAt: convRow.updated_at || null,
        recentMessages: (msgRes.recordset || []).reverse().map(m => ({
          id: Number(m.id),
          senderType: m.sender_type,
          senderName: m.sender_name,
          message: m.message,
          isEscalation: Boolean(m.is_escalation),
          createdAt: m.created_at
        }))
      };
    }

    const topViewed = (interestsRes.recordset || []).map(r => ({
      productId: Number(r.product_id),
      sku: r.sku || '',
      name: r.name || '',
      imageUrl: r.image_url || '',
      price: Number(r.price || 0),
      status: r.status || 'in_stock',
      clickCount: Number(r.click_count || 0),
      lastClickedAt: r.last_clicked_at || null
    }));

    const loyaltyBalance = Number(loyaltyRes?.balance ?? user.loyalty_points ?? 0);
    const loyaltyTransactions = Array.isArray(loyaltyRes?.transactions) ? loyaltyRes.transactions : [];

    return ok(res, {
      user: {
        id: Number(user.UserId ?? user.userid),
        userId: Number(user.UserId ?? user.userid),
        fullName: user.FullName ?? user.fullname,
        email: user.Email ?? user.email,
        phone: user.Phone ?? user.phone,
        address: user.Address ?? user.address,
        addressType: user.address_type || 'new',
        role: user.Role ?? user.role ?? 'customer',
        avatarUrl: user.AvatarUrl ?? user.avatarurl ?? null,
        adminNotes: user.admin_notes || '',
        isSuperAdmin: Boolean(user.is_super_admin),
        loyaltyPoints: loyaltyBalance,
        isActive: Boolean(user.IsActive ?? user.isactive ?? true),
        createdAt: user.CreatedAt ?? user.createdat,
        lastLoginAt: user.LastLoginAt ?? user.lastloginat ?? null,
        lastActiveAt: user.last_active_at || null,
        totalOrders: orders.length,
        totalSpent: deliveredSpent,
        deliveredSpent,
        vipLevel: vip.level,
        vipLabel: vip.label
      },
      stats: {
        totalOrders: orders.length,
        deliveredOrders,
        processingOrders,
        cancelledOrders,
        totalSpent: deliveredSpent,
        deliveredSpent,
        goodsTotal: deliveredSpent,
        shippingFee: deliveredShippingTotal,
        allSpent: totalSpent,
        avgOrderValue,
        vipLevel: vip.level,
        vipLabel: vip.label
      },
      orders,
      loyalty: {
        balance: loyaltyBalance,
        transactions: loyaltyTransactions
      },
      chat: chatData,
      interests: {
        topViewed
      }
    }, 'Lấy hồ sơ 360° khách hàng thành công');
  } catch (error) {
    next(error);
  }
});

// =====================================================================
// 4B. NHẬT KÝ HOẠT ĐỘNG QUẢN TRỊ BẤT BIẾN ("HỘP ĐEN" — CHỈ SUPER ADMIN, CHỈ ĐỌC)
// =====================================================================
router.get('/audit-logs', requireSuperAdmin, async (req, res, next) => {
  try {
    const adminEmail = String(req.query.adminEmail || '').trim();
    const action = String(req.query.action || '').trim();
    const fromDate = String(req.query.fromDate || '').trim();
    const toDate = String(req.query.toDate || '').trim();
    const search = String(req.query.search || '').trim();
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const offset = (page - 1) * limit;

    if (fromDate && !/^\d{4}-\d{2}-\d{2}$/.test(fromDate)) {
      throw badRequest('Định dạng fromDate phải là YYYY-MM-DD');
    }
    if (toDate && !/^\d{4}-\d{2}-\d{2}$/.test(toDate)) {
      throw badRequest('Định dạng toDate phải là YYYY-MM-DD');
    }

    const conditions = [];
    const params = { limit, offset };

    if (adminEmail && adminEmail.toLowerCase() !== 'all') {
      conditions.push('LOWER(admin_email) = LOWER(@adminEmail)');
      params.adminEmail = adminEmail;
    }
    if (action && action.toLowerCase() !== 'all') {
      conditions.push('UPPER(action) = UPPER(@action)');
      params.action = action;
    }
    if (fromDate) {
      conditions.push("(created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date >= @fromDate::date");
      params.fromDate = fromDate;
    }
    if (toDate) {
      conditions.push("(created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date <= @toDate::date");
      params.toDate = toDate;
    }
    if (search) {
      conditions.push(`(
        admin_email ILIKE @search
        OR admin_name ILIKE @search
        OR action ILIKE @search
        OR COALESCE(target_type, '') ILIKE @search
        OR COALESCE(target_id, '') ILIKE @search
        OR summary ILIKE @search
      )`);
      params.search = `%${search}%`;
    }

    const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const countRes = await db.query(`SELECT COUNT(*)::int AS total FROM admin_audit_logs ${whereSql}`, params);
    const total = Number(countRes.recordset?.[0]?.total || 0);
    const totalPages = Math.max(1, Math.ceil(total / limit));

    const logsRes = await db.query(`
      SELECT id, admin_id, admin_email, admin_name, admin_role,
             action, target_type, target_id, summary, ip_address, created_at
      FROM admin_audit_logs
      ${whereSql}
      ORDER BY created_at DESC, id DESC
      LIMIT @limit OFFSET @offset
    `, params);

    const actorsRes = await db.query(`
      SELECT DISTINCT ON (LOWER(admin_email))
        admin_email, admin_name, admin_role
      FROM admin_audit_logs
      ORDER BY LOWER(admin_email), created_at DESC
    `);

    const actionsRes = await db.query(`
      SELECT DISTINCT action
      FROM admin_audit_logs
      ORDER BY action ASC
    `);

    const items = (logsRes.recordset || []).map(row => ({
      id: Number(row.id),
      adminId: row.admin_id != null ? Number(row.admin_id) : null,
      admin_id: row.admin_id != null ? Number(row.admin_id) : null,
      adminEmail: row.admin_email || '',
      admin_email: row.admin_email || '',
      adminName: row.admin_name || '',
      admin_name: row.admin_name || '',
      adminRole: row.admin_role || 'admin',
      admin_role: row.admin_role || 'admin',
      action: row.action || '',
      targetType: row.target_type || null,
      target_type: row.target_type || null,
      targetId: row.target_id || null,
      target_id: row.target_id || null,
      summary: row.summary || '',
      ipAddress: row.ip_address || '',
      ip_address: row.ip_address || '',
      createdAt: row.created_at,
      created_at: row.created_at
    }));

    const actors = (actorsRes.recordset || []).map(a => ({
      email: a.admin_email,
      name: a.admin_name || a.admin_email,
      role: a.admin_role || 'admin'
    }));

    const actions = (actionsRes.recordset || []).map(a => a.action).filter(Boolean);

    return ok(res, items, 'Lấy nhật ký hoạt động quản trị thành công', {
      pagination: { page, limit, total, totalPages },
      filters: { actors, actions }
    });
  } catch (error) {
    next(error);
  }
});


module.exports = router;
