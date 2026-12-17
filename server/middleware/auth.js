
/**
 * AUTHENTICATION / AUTHORIZATION MIDDLEWARE
 * JWT được phát hành bởi /api/auth/login và kiểm tra lại với PostgreSQL.
 */
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { unauthorized, forbidden } = require('../utils/http');

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  throw new Error('JWT_SECRET chưa được cấu hình trên server.');
}

const TOKEN_TTL = {
  admin: process.env.ADMIN_TOKEN_TTL || '8h',
  customer: process.env.CUSTOMER_TOKEN_TTL || '7d'
};

const SUPER_ADMIN_EMAILS = Object.freeze([
  'quocthinh.admin@minigt.vn',
  'dinhnam.admin@minigt.vn'
]);

function isFixedSuperAdminEmail(email) {
  return SUPER_ADMIN_EMAILS.includes(String(email || '').trim().toLowerCase());
}

function isSuperAdmin(user) {
  if (!user) return false;
  const email = String(user.Email ?? user.email ?? '').trim().toLowerCase();
  const role = String(user.Role ?? user.role ?? '').trim().toLowerCase();
  return role === 'admin' && isFixedSuperAdminEmail(email);
}

function normalizeUser(u) {
  if (!u) return null;

  const active = u.IsActive ?? u.isactive;
  const role = String(u.Role ?? u.role ?? 'customer').trim().toLowerCase();
  const email = String(u.Email ?? u.email ?? '').trim();
  const adminPinHash = u.AdminPinHash ?? u.admin_pin_hash ?? null;
  const superAdmin = role === 'admin' && isFixedSuperAdminEmail(email);

  return {
    UserId: Number(u.UserId ?? u.userid),
    FullName: u.FullName ?? u.fullname ?? '',
    Email: email,
    PasswordHash: u.PasswordHash ?? u.passwordhash ?? null,
    Role: role,
    IsSuperAdmin: superAdmin,
    AdminPinHash: adminPinHash,
    HasAdminPin: Boolean(adminPinHash),
    PinFailedAttempts: Number(u.PinFailedAttempts ?? u.pin_failed_attempts ?? 0),
    PinLockedUntil: u.PinLockedUntil ?? u.pin_locked_until ?? null,
    AdminNotes: u.AdminNotes ?? u.admin_notes ?? '',
    IsActive:
      active === true ||
      active === 1 ||
      String(active).toLowerCase() === 'true',
    AvatarUrl: u.AvatarUrl ?? u.avatarurl ?? 'image/anh-clone.jpg',
    Phone: u.Phone ?? u.phone ?? '',
    Address: u.Address ?? u.address ?? '',
    AuthProvider: u.AuthProvider ?? u.authprovider ?? 'local',
    CartData: u.CartData ?? u.cartdata ?? [],
    WishlistData: u.WishlistData ?? u.wishlistdata ?? [],
    ProfileMeta: u.ProfileMeta ?? u.profilemeta ?? {},
    StateUpdatedAt: u.StateUpdatedAt ?? u.stateupdatedat ?? null,
    DisableSeasonalTheme: Boolean(u.disable_seasonal_theme ?? u.DisableSeasonalTheme ?? false),
    LoyaltyPoints: Math.max(0, Number(u.loyalty_points ?? u.LoyaltyPoints ?? 0)),
    LastActiveAt: u.last_active_at ?? u.LastActiveAt ?? null,
    CreatedAt: u.CreatedAt ?? u.createdat
  };
}

function signToken(user, options = {}) {
  const u = normalizeUser(user);

  if (!u || !Number.isFinite(u.UserId) || u.UserId <= 0) {
    throw new Error('Không thể tạo token: UserId không hợp lệ.');
  }

  const role = u.Role === 'admin' ? 'admin' : 'customer';
  const pinVerified = role === 'admin' ? Boolean(options.pinVerified) : false;
  const superAdmin = isSuperAdmin(u);

  return jwt.sign(
    {
      sub: u.UserId,
      role,
      is_super_admin: superAdmin,
      pin_verified: pinVerified
    },
    JWT_SECRET,
    {
      expiresIn: TOKEN_TTL[role],
      issuer: 'minigt-store'
    }
  );
}

function readToken(req) {
  const header = String(req.headers.authorization || '').trim();
  const match = header.match(/^Bearer\s+(\S+)$/i);

  return match ? match[1] : null;
}

function decode(token) {
  const payload = jwt.verify(token, JWT_SECRET, {
    issuer: 'minigt-store'
  });

  const userId = Number(payload.sub);

  if (!Number.isSafeInteger(userId) || userId <= 0) {
    const err = new Error('JWT subject không hợp lệ');
    err.name = 'JsonWebTokenError';
    throw err;
  }

  return {
    userId,
    role: String(payload.role || 'customer').toLowerCase(),
    isSuperAdmin: Boolean(payload.is_super_admin),
    pinVerified: Boolean(payload.pin_verified),
    exp: payload.exp,
    iat: payload.iat
  };
}

async function loadActiveUser(userId) {
  if (!userId) return null;

  try {
    const result = await db.query(
      `SELECT *
       FROM Users
       WHERE UserId = @id
       LIMIT 1`,
      { id: Number(userId) }
    );

    const row = result.recordset && result.recordset[0];
    if (row) return normalizeUser(row);
  } catch (dbErr) {
    console.warn('[AUTH] loadActiveUser DB error:', dbErr.message);
  }

  return null;
}

function authenticationError(err, isAdmin = false) {
  if (err && err.name === 'TokenExpiredError') {
    return unauthorized(
      isAdmin
        ? 'Phiên quản trị đã hết hạn, vui lòng đăng nhập lại.'
        : 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.',
      'TOKEN_EXPIRED'
    );
  }

  return unauthorized(
    isAdmin
      ? 'Phiên quản trị không hợp lệ, vui lòng đăng nhập lại.'
      : 'Phiên đăng nhập không hợp lệ, vui lòng đăng nhập lại.',
    'TOKEN_INVALID'
  );
}

async function authenticate(req, res, next) {
  const token = readToken(req);

  const path = (req.originalUrl || '').split('?')[0];
  const isAdminRoute =
    (req.baseUrl || '').startsWith('/api/admin') ||
    path.startsWith('/api/admin');

  if (!token) {
    return next(
      unauthorized(
        isAdminRoute
          ? 'Vui lòng đăng nhập tài khoản quản trị.'
          : 'Vui lòng đăng nhập để tiếp tục.',
        isAdminRoute ? 'NO_ADMIN_TOKEN' : 'NO_TOKEN'
      )
    );
  }

  let decoded;

  try {
    decoded = decode(token);
  } catch (err) {
    return next(authenticationError(err, isAdminRoute));
  }

  if (isAdminRoute && decoded.role !== 'admin') {
    return next(
      forbidden('Tài khoản không có quyền quản trị.', 'ADMIN_REQUIRED')
    );
  }

  req.user = decoded;
  return next();
}

function optionalAuth(req, res, next) {
  const token = readToken(req);

  if (token) {
    try {
      req.user = decode(token);
    } catch (_) {
      req.user = null;
    }
  }

  return next();
}

const activityTouchTimestamps = new Map();
function touchUserActivity(userId) {
  const uid = Number(userId);
  if (!Number.isSafeInteger(uid) || uid <= 0) return;
  const now = Date.now();
  const prev = activityTouchTimestamps.get(uid) || 0;
  if (now - prev < 60000) return;
  activityTouchTimestamps.set(uid, now);
  if (activityTouchTimestamps.size > 2000) {
    const firstKey = activityTouchTimestamps.keys().next().value;
    if (firstKey) activityTouchTimestamps.delete(firstKey);
  }
  db.query('UPDATE Users SET last_active_at = NOW() WHERE UserId = @id', { id: uid }).catch(() => {});
}

async function requireActiveUser(req, res, next) {
  try {
    const user = await loadActiveUser(req.user && req.user.userId);

    if (!user) {
      return next(
        unauthorized(
          'Tài khoản không tồn tại hoặc phiên đã hết hiệu lực.',
          'TOKEN_INVALID'
        )
      );
    }

    if (!user.IsActive) {
      return next(
        forbidden('Tài khoản đã bị khóa. Vui lòng liên hệ cửa hàng.')
      );
    }

    req.dbUser = user;
    req.user.role = user.Role;
    req.user.isSuperAdmin = isSuperAdmin(user);
    touchUserActivity(user.UserId);

    return next();
  } catch (err) {
    return next(err);
  }
}

async function requireAdmin(req, res, next) {
  try {
    const user =
      req.dbUser ||
      await loadActiveUser(req.user && req.user.userId);

    if (!user) {
      return next(
        unauthorized('Tài khoản quản trị không tồn tại.', 'USER_NOT_FOUND')
      );
    }

    if (!user.IsActive) {
      return next(forbidden('Tài khoản quản trị đã bị khóa.'));
    }

    if (String(user.Role).toLowerCase() !== 'admin') {
      return next(
        forbidden('Tài khoản không có quyền quản trị.', 'ADMIN_REQUIRED')
      );
    }

    req.dbUser = user;
    req.user = {
      ...(req.user || {}),
      userId: Number(user.UserId),
      role: 'admin',
      isSuperAdmin: isSuperAdmin(user),
      pinVerified: Boolean(req.user && req.user.pinVerified)
    };

    return next();
  } catch (err) {
    return next(err);
  }
}

async function requirePinVerified(req, res, next) {
  try {
    const user =
      req.dbUser ||
      await loadActiveUser(req.user && req.user.userId);

    if (!user || !user.IsActive || String(user.Role).toLowerCase() !== 'admin') {
      return next(forbidden('Vui lòng xác thực mã PIN 6 số để tiếp tục.', 'PIN_REQUIRED'));
    }

    req.dbUser = user;

    if (!req.user || req.user.pinVerified !== true || !user.HasAdminPin) {
      return next(forbidden('Vui lòng xác thực mã PIN 6 số để tiếp tục.', 'PIN_REQUIRED'));
    }

    return next();
  } catch (err) {
    return next(err);
  }
}

async function requireSuperAdmin(req, res, next) {
  try {
    const user =
      req.dbUser ||
      await loadActiveUser(req.user && req.user.userId);

    if (!user || !isSuperAdmin(user)) {
      return next(
        forbidden('Chỉ Super Admin mới có quyền thực hiện thao tác này.', 'SUPER_ADMIN_REQUIRED')
      );
    }

    req.dbUser = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  SUPER_ADMIN_EMAILS,
  isFixedSuperAdminEmail,
  isSuperAdmin,
  normalizeUser,
  signToken,
  decode,
  authenticate,
  optionalAuth,
  requireActiveUser,
  requireAdmin,
  requirePinVerified,
  requireSuperAdmin,
  loadActiveUser
};
