/**
 * AUTH ROUTES (/api/auth) — SUPABASE POSTGRESQL + GMAIL NODEMAILER OTP THẬT
 */
const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const nodemailer = require('nodemailer');
const db = require('../config/db');
const {
  isSuperAdmin,
  isFixedSuperAdminEmail,
  signToken,
  authenticate,
  requireActiveUser
} = require('../middleware/auth');
const auditService = require('../services/auditService');
const { ok, badRequest, unauthorized, forbidden, conflict } = require('../utils/http');

// Bộ nhớ lưu tạm OTP trong bộ nhớ (kèm backup Supabase PostgreSQL)
const otpStore = new Map();

// Tự động khởi tạo các cột đồng bộ đa thiết bị (chỉ chạy khi bật RUN_RUNTIME_DDL=true để tránh khóa bảng Users lúc cold start)
let userSyncColsPromise = null;
async function ensureUserSyncColumns() {
  if (!db.shouldRunRuntimeDdl()) return;
  if (!userSyncColsPromise) {
    userSyncColsPromise = (async () => {
      try {
        await db.query(`ALTER TABLE Users ADD COLUMN IF NOT EXISTS CartData JSONB DEFAULT '[]'::jsonb`);
        await db.query(`ALTER TABLE Users ADD COLUMN IF NOT EXISTS WishlistData JSONB DEFAULT '[]'::jsonb`);
        await db.query(`ALTER TABLE Users ADD COLUMN IF NOT EXISTS ProfileMeta JSONB DEFAULT '{}'::jsonb`);
        await db.query(`ALTER TABLE Users ADD COLUMN IF NOT EXISTS StateUpdatedAt TIMESTAMP DEFAULT NOW()`);
        await db.query(`ALTER TABLE Users ADD COLUMN IF NOT EXISTS disable_seasonal_theme BOOLEAN NOT NULL DEFAULT FALSE`);
        await db.query(`ALTER TABLE Users ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ NULL`);
        await db.query(`ALTER TABLE Users ADD COLUMN IF NOT EXISTS loyalty_points INTEGER NOT NULL DEFAULT 0`);
      } catch (err) {
        userSyncColsPromise = null;
        console.warn('[AUTH SYNC COLUMNS INIT]:', err.message);
      }
    })();
  }
  return userSyncColsPromise;
}

function parseJsonColumn(val, fallback) {
  if (val == null) return fallback;
  if (typeof val === 'object') {
    if (Array.isArray(fallback)) return Array.isArray(val) ? val : fallback;
    return (!Array.isArray(val) && val) ? val : fallback;
  }
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      if (Array.isArray(fallback)) return Array.isArray(parsed) ? parsed : fallback;
      return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : fallback;
    } catch (_) {
      return fallback;
    }
  }
  return fallback;
}

function sanitizeCompactCart(rawCart) {
  if (!Array.isArray(rawCart)) return [];
  const mergedMap = new Map();
  for (const item of rawCart) {
    if (!item || typeof item !== 'object') continue;
    const productId = parseInt(item.productId ?? item.ProductId ?? item.id, 10);
    if (!Number.isFinite(productId) || productId <= 0) continue;
    const packType = String(item.packType || item.packagingOption || 'box').toLowerCase() === 'card' ? 'card' : 'box';
    const quantity = Math.max(1, Math.min(99, parseInt(item.quantity ?? item.Quantity ?? 1, 10) || 1));
    const selected = item.selected !== false;
    const key = `${productId}_${packType}`;

    if (mergedMap.has(key)) {
      const prev = mergedMap.get(key);
      prev.quantity = Math.min(99, prev.quantity + quantity);
      prev.selected = prev.selected || selected;
    } else {
      const entry = {
        productId,
        packType,
        quantity,
        selected
      };
      if (item.name) entry.name = String(item.name).trim().slice(0, 180);
      if (item.sku) entry.sku = String(item.sku).trim().slice(0, 50);
      if (Number.isFinite(Number(item.price)) && Number(item.price) > 0) entry.price = Math.round(Number(item.price));
      if (item.imageUrl) entry.imageUrl = String(item.imageUrl).trim().slice(0, 255);
      if (typeof item.isPreOrder === 'boolean') entry.isPreOrder = item.isPreOrder;
      mergedMap.set(key, entry);
    }
    if (mergedMap.size >= 60) break;
  }
  return Array.from(mergedMap.values());
}

function sanitizeWishlistIds(rawWishlist) {
  if (!Array.isArray(rawWishlist)) return [];
  const out = [];
  const seen = new Set();
  for (const rawId of rawWishlist) {
    const numId = parseInt(typeof rawId === 'object' && rawId ? (rawId.productId ?? rawId.id) : rawId, 10);
    if (Number.isFinite(numId) && numId > 0 && !seen.has(numId)) {
      seen.add(numId);
      out.push(numId);
      if (out.length >= 100) break;
    }
  }
  return out;
}

function mergeCompactCarts(cloudCart, incomingCart) {
  const base = sanitizeCompactCart(cloudCart);
  const incoming = sanitizeCompactCart(incomingCart);
  const map = new Map();
  for (const it of base) {
    map.set(`${it.productId}_${it.packType}`, { ...it });
  }
  for (const it of incoming) {
    const key = `${it.productId}_${it.packType}`;
    if (map.has(key)) {
      const existing = map.get(key);
      existing.quantity = Math.max(existing.quantity, it.quantity);
      existing.selected = it.selected !== false;
      if (it.name) existing.name = it.name;
      if (it.imageUrl) existing.imageUrl = it.imageUrl;
      if (it.price) existing.price = it.price;
    } else if (map.size < 60) {
      map.set(key, { ...it });
    }
  }
  return Array.from(map.values());
}

async function setDbOtp(identifier, otp, expiresAt) {
  const key = String(identifier || '').trim().toLowerCase();
  otpStore.set(key, { otp: String(otp), expiresAt: Number(expiresAt) });
  try {
    await db.query(`
      INSERT INTO otp_codes (identifier, otp, expires_at)
      VALUES (@key, @otp, @exp)
      ON CONFLICT (identifier) DO UPDATE
      SET otp = EXCLUDED.otp, expires_at = EXCLUDED.expires_at
    `, { key, otp: String(otp), exp: Number(expiresAt) });
  } catch (err) {
    console.warn('[OTP DB Write Fallback]:', err.message);
  }
}

async function getDbOtp(identifier) {
  const key = String(identifier || '').trim().toLowerCase();
  try {
    const res = await db.query(`
      SELECT otp, expires_at FROM otp_codes WHERE identifier = @key
    `, { key });
    if (res.recordset && res.recordset.length > 0) {
      return {
        otp: res.recordset[0].otp,
        expiresAt: Number(res.recordset[0].expires_at)
      };
    }
  } catch (err) {
    console.warn('[OTP DB Read Fallback]:', err.message);
  }
  return otpStore.get(key) || null;
}

async function deleteDbOtp(identifier) {
  const key = String(identifier || '').trim().toLowerCase();
  otpStore.delete(key);
  try {
    await db.query(`DELETE FROM otp_codes WHERE identifier = @key`, { key });
  } catch (_) {}
}

// Cấu hình gửi mail qua Gmail (Tương thích Serverless Vercel & Node.js)
const mailTransporter = nodemailer.createTransport({
  service: 'gmail',
  host: 'smtp.gmail.com',
  port: 465,
  secure: true,
  auth: {
    user: (process.env.EMAIL_USER || '').trim(),
    pass: (process.env.EMAIL_PASS || '').replace(/\s+/g, '')
  },
  tls: {
    rejectUnauthorized: false
  },
  connectionTimeout: 15000,
  greetingTimeout: 15000,
  socketTimeout: 15000
});

const v = {
  cleanStr: (val, max = 255) => String(val || '').trim().slice(0, max),
  isPassword: (val) => String(val || '').length >= 6,
  isVNPhone: (val) => /^(0|\+?84)\d{8,10}$/.test(String(val || '').replace(/[\s.\-()]/g, ''))
};

function normalizeUserRow(u) {
  if (!u) return null;
  return {
    UserId: u.UserId ?? u.userid,
    FullName: u.FullName ?? u.fullname,
    Email: u.Email ?? u.email,
    PasswordHash: u.PasswordHash ?? u.passwordhash,
    GoogleId: u.GoogleId ?? u.googleid,
    AvatarUrl: u.AvatarUrl ?? u.avatarurl,
    Phone: u.Phone ?? u.phone,
    Address: u.Address ?? u.address,
    AuthProvider: u.AuthProvider ?? u.authprovider,
    Role: String(u.Role ?? u.role ?? 'customer').trim().toLowerCase(),
    IsActive: u.IsActive ?? u.isactive ?? true,
    is_super_admin: Boolean(u.is_super_admin ?? u.IsSuperAdmin ?? false),
    admin_pin_hash: u.admin_pin_hash ?? u.AdminPinHash ?? null,
    pin_failed_attempts: Number(u.pin_failed_attempts ?? u.PinFailedAttempts ?? 0),
    pin_locked_until: u.pin_locked_until ?? u.PinLockedUntil ?? null,
    admin_notes: u.admin_notes ?? u.AdminNotes ?? '',
    CartData: u.CartData ?? u.cartdata ?? [],
    WishlistData: u.WishlistData ?? u.wishlistdata ?? [],
    ProfileMeta: u.ProfileMeta ?? u.profilemeta ?? {},
    StateUpdatedAt: u.StateUpdatedAt ?? u.stateupdatedat ?? null,
    address_type: u.address_type ?? u.AddressType ?? u.addresstype ?? null,
    province_code: u.province_code ?? u.ProvinceCode ?? u.provincecode ?? null,
    province_name: u.province_name ?? u.ProvinceName ?? u.provincename ?? null,
    district_code: u.district_code ?? u.DistrictCode ?? u.districtcode ?? null,
    district_name: u.district_name ?? u.DistrictName ?? u.districtname ?? null,
    ward_code: u.ward_code ?? u.WardCode ?? u.wardcode ?? null,
    ward_name: u.ward_name ?? u.WardName ?? u.wardname ?? null,
    street_detail: u.street_detail ?? u.StreetDetail ?? u.streetdetail ?? null,
    vip_level: u.vip_level ?? u.VipLevel ?? u.viplevel ?? null,
    total_spent: u.total_spent ?? u.TotalSpent ?? u.totalspent ?? null,
    disable_seasonal_theme: Boolean(u.disable_seasonal_theme ?? u.DisableSeasonalTheme ?? false),
    loyalty_points: Math.max(0, Number(u.loyalty_points ?? u.LoyaltyPoints ?? 0)),
    last_active_at: u.last_active_at ?? u.LastActiveAt ?? null,
    CreatedAt: u.CreatedAt ?? u.createdat,
    LastLoginAt: u.LastLoginAt ?? u.lastloginat
  };
}

async function getUserOrderStats(userId, email, phone = '') {
  try {
    const uid = Number(userId) || 0;
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPhone = String(phone || '').replace(/[\s.\-()]/g, '');
    if (uid <= 0 && !cleanEmail && !cleanPhone) {
      return { TotalSpent: 0, TotalDeposit: 0, TotalOrders: 0 };
    }
    const res = await db.query(`
      SELECT 
        COALESCE(SUM(CASE WHEN UPPER(Status) = 'DELIVERED' THEN GREATEST(0, COALESCE(Total, 0) - COALESCE(ShippingFee, 0)) ELSE 0 END), 0) AS "TotalSpent",
        COALESCE(SUM(CASE WHEN UPPER(Status) = 'DELIVERED' AND DepositAmount > 0 THEN DepositAmount ELSE 0 END), 0) AS "TotalDeposit",
        COUNT(CASE WHEN UPPER(Status) = 'DELIVERED' THEN 1 ELSE NULL END) AS "TotalOrders"
      FROM Orders
      WHERE (UserId = @uid AND @uid > 0)
         OR (
           (UserId IS NULL OR UserId = 0)
           AND (
             (@email <> '' AND Email IS NOT NULL AND LOWER(TRIM(Email)) = @email)
             OR (@cleanPhone <> '' AND Phone IS NOT NULL AND REGEXP_REPLACE(Phone, '[\\s.\\-()]', '', 'g') = @cleanPhone)
           )
         )
    `, { uid, email: cleanEmail, cleanPhone });
    if (res.recordset && res.recordset.length > 0) {
      return res.recordset[0];
    }
  } catch (_) {}
  return { TotalSpent: 0, TotalDeposit: 0, TotalOrders: 0 };
}

function publicUser(raw, stats = {}, options = {}) {
  const u = normalizeUserRow(raw);
  const hasPassword = Boolean(u.PasswordHash && u.PasswordHash !== 'google_oauth_pass');
  const isAdmin = String(u.Role || 'customer').toLowerCase() === 'admin';
  const superAdmin = isSuperAdmin(u);
  const fixedSuperAdmin = isFixedSuperAdminEmail(u.Email);
  const pinVerified = isAdmin ? Boolean(options.pinVerified) : false;
  const hasPin = Boolean(u.admin_pin_hash);
  const notes = u.admin_notes ?? '';
  const spent = Math.max(0, Number(stats.TotalSpent ?? stats.totalSpent ?? u.total_spent ?? 0));
  const dep = Number(stats.TotalDeposit ?? stats.totalDeposit ?? u.TotalDeposit ?? u.totaldeposit ?? 0);
  const ordCount = Number(stats.TotalOrders ?? stats.totalOrders ?? u.TotalOrders ?? u.totalorders ?? 0);
  const pts = Math.max(0, Number(u.loyalty_points ?? 0));

  let vipLevel = 1;
  if (spent > 5000000) vipLevel = 5;
  else if (spent > 1000000) vipLevel = 4;
  else if (spent > 500000) vipLevel = 3;
  else if (spent > 200000) vipLevel = 2;

  const isGoogle = String(u.AuthProvider || '').toLowerCase() === 'google';
  const cartData = sanitizeCompactCart(parseJsonColumn(u.CartData, []));
  const wishlistData = sanitizeWishlistIds(parseJsonColumn(u.WishlistData, []));
  const profileMeta = parseJsonColumn(u.ProfileMeta, {});

  const rawAddrType = u.address_type ?? profileMeta.addressType ?? 'new';
  const isOldAddress = String(rawAddrType).trim().toLowerCase() === 'old';
  const addressType = isOldAddress ? 'old' : 'new';
  const provinceCode = u.province_code || null;
  const provinceName = u.province_name || profileMeta.city || '';
  const districtCode = isOldAddress ? (u.district_code || null) : null;
  const districtName = isOldAddress ? (u.district_name || null) : null;
  const wardCode = u.ward_code || null;
  const wardName = u.ward_name || null;
  const streetDetail = u.street_detail || '';
  const composedAddress = (streetDetail && wardName && provinceName)
    ? [streetDetail, wardName, isOldAddress ? districtName : null, provinceName].filter(Boolean).join(', ')
    : '';
  const fullAddress = u.Address || composedAddress || '';
  const isProfileIncomplete = Boolean(!u.Phone || !fullAddress || (!isGoogle && !hasPassword));

  return {
    id: u.UserId,
    userId: u.UserId,
    UserId: u.UserId,
    fullName: u.FullName,
    FullName: u.FullName,
    email: u.Email,
    Email: u.Email,
    avatarUrl: u.AvatarUrl || 'image/anh-clone.jpg',
    AvatarUrl: u.AvatarUrl || 'image/anh-clone.jpg',
    phone: u.Phone || '',
    Phone: u.Phone || '',
    address: fullAddress,
    Address: fullAddress,
    city: provinceName || profileMeta.city || '',
    addressType,
    isOldAddress,
    provinceCode,
    provinceName: provinceName || null,
    districtCode,
    districtName,
    wardCode,
    wardName,
    streetDetail,
    oldAddressNote: profileMeta.oldAddressNote || '',
    deliveryNote: profileMeta.deliveryNote || '',
    cartData,
    wishlistData,
    stateUpdatedAt: u.StateUpdatedAt || null,
    role: u.Role || 'customer',
    Role: u.Role || 'customer',
    is_super_admin: superAdmin,
    isSuperAdmin: superAdmin,
    isFixedSuperAdmin: fixedSuperAdmin,
    pin_verified: pinVerified,
    pinVerified,
    hasPin,
    notes,
    tier: u.Role === 'admin' ? 'Founder / Admin' : 'Collector VIP',
    vipLevel,
    totalSpent: spent,
    deliveredSpent: spent,
    totalDeposit: dep,
    totalOrders: ordCount,
    points: pts,
    loyalty_points: pts,
    loyaltyPoints: pts,
    disable_seasonal_theme: Boolean(u.disable_seasonal_theme),
    disableSeasonalTheme: Boolean(u.disable_seasonal_theme),
    last_active_at: u.last_active_at || null,
    authProvider: u.AuthProvider || 'local',
    AuthProvider: u.AuthProvider || 'local',
    hasPassword,
    isProfileIncomplete,
    isActive: Boolean(u.IsActive),
    createdAt: u.CreatedAt
  };
}

// POST /api/auth/register
router.post('/register', async (req, res, next) => {
  try {
    await ensureUserSyncColumns();
    const fullName = v.cleanStr(req.body.fullName, 100);
    const email = v.cleanStr(req.body.email, 150).toLowerCase();
    const password = String(req.body.password || '');
    const phone = v.cleanStr(req.body.phone, 20);
    const address = v.cleanStr(req.body.address, 255);

    if (fullName.length < 2) throw badRequest('Vui lòng nhập họ tên hợp lệ (tối thiểu 2 ký tự)');
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw badRequest('Vui lòng nhập địa chỉ Email hợp lệ');
    }
    if (!v.isPassword(password)) throw badRequest('Mật khẩu phải có ít nhất 6 ký tự');
    if (phone && !v.isVNPhone(phone)) throw badRequest('Số điện thoại không đúng định dạng Việt Nam');

    // 1. Kiểm tra Email duy nhất trong toàn hệ thống
    const checkUser = await db.query(
      'SELECT UserId, FullName, Email, AuthProvider, PasswordHash FROM Users WHERE LOWER(Email) = @email',
      { email }
    );
    if (checkUser.recordset.length > 0) {
      const existing = checkUser.recordset[0];
      const hasPass = Boolean(existing.PasswordHash || existing.passwordhash);

      // Nếu tài khoản trước đó chỉ đăng nhập qua Google (chưa tạo mật khẩu riêng):
      // Tự động GỘP & THIẾT LẬP MẬT KHẨU RIÊNG ngay tại form đăng ký!
      if (!hasPass) {
        const passwordHash = await bcrypt.hash(password, 10);
        const up = await db.query(`
          UPDATE Users
          SET PasswordHash = @passwordHash,
              Phone = COALESCE(NULLIF(@phone, ''), Phone),
              Address = COALESCE(NULLIF(@address, ''), Address),
              FullName = COALESCE(NULLIF(@fullName, ''), FullName),
              LastLoginAt = NOW()
          WHERE UserId = @uid
          RETURNING *
        `, {
          passwordHash,
          phone: phone || null,
          address: address || null,
          fullName: fullName || null,
          uid: existing.UserId ?? existing.userid
        });

        const mergedUser = normalizeUserRow(up.recordset[0]);
        const token = signToken(mergedUser);
        const clean = publicUser(mergedUser);
        return res.status(200).json({
          success: true,
          message: 'Đã thiết lập mật khẩu thành công cho tài khoản Google của bạn! Giờ đây bạn có thể đăng nhập bằng cả Google lẫn Email + Mật khẩu.',
          token,
          user: clean,
          data: { token, user: clean }
        });
      }

      // Nếu tài khoản đã có sẵn mật khẩu riêng rồi:
      throw conflict('Email này đã được đăng ký tài khoản hội viên! Vui lòng chuyển sang tab Đăng Nhập để đăng nhập bằng mật khẩu.');
    }

    // 2. Không giới hạn số điện thoại — Cho phép nhiều tài khoản cùng sử dụng chung 1 số điện thoại (mua hàng cho gia đình/bạn bè)
    const passwordHash = await bcrypt.hash(password, 10);
    const insertRes = await db.query(`
      INSERT INTO Users (FullName, Email, PasswordHash, Phone, Address, AuthProvider, Role, IsActive, loyalty_points, disable_seasonal_theme, last_active_at)
      VALUES (@fullName, @email, @passwordHash, @phone, @address, 'local', 'customer', TRUE, 0, FALSE, NOW())
      RETURNING *
    `, { fullName, email, passwordHash, phone: phone || null, address: address || null });

    const newUser = normalizeUserRow(insertRes.recordset[0]);
    const token = signToken(newUser);
    const clean = publicUser(newUser);

    return res.status(201).json({
      success: true,
      message: 'Đăng ký tài khoản hội viên thành công! Bạn có thể sử dụng mật khẩu này để đăng nhập ngay.',
      token,
      user: clean,
      data: { token, user: clean }
    });
  } catch (err) { next(err); }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    await ensureUserSyncColumns();
    const identifier = v.cleanStr(req.body.email || req.body.username, 150).toLowerCase();
    const password = String(req.body.password || '');

    if (!identifier || !password) throw badRequest('Vui lòng nhập Email/Số điện thoại và mật khẩu');

    // TRƯỜNG HỢP 1: ĐĂNG NHẬP BẰNG EMAIL (Email là duy nhất)
    if (identifier.includes('@')) {
      const result = await db.query('SELECT * FROM Users WHERE LOWER(Email) = @identifier', { identifier });
      if (result.recordset.length === 0) {
        throw unauthorized('Tài khoản chưa tồn tại! Vui lòng kiểm tra lại email hoặc chọn tab "Đăng Ký Hội Viên".', 'USER_NOT_FOUND');
      }

      const user = normalizeUserRow(result.recordset[0]);
      if (!user.PasswordHash) {
        throw unauthorized(
          'Tài khoản này được đăng ký thông qua Google và chưa cài đặt mật khẩu riêng. Vui lòng bấm "Tiếp tục với tài khoản Google" để đăng nhập, hoặc bấm "Quên mật khẩu" để tạo mật khẩu riêng.',
          'OAUTH_ACCOUNT_NO_PASSWORD'
        );
      }

      const match = await bcrypt.compare(password, user.PasswordHash);

      if (!match) {
        throw unauthorized('Mật khẩu không chính xác! Vui lòng kiểm tra lại hoặc sử dụng "Quên mật khẩu".', 'WRONG_PASSWORD');
      }

      if (!user.IsActive) {
        throw forbidden('Tài khoản của bạn đã bị khóa. Vui lòng liên hệ cửa hàng.');
      }

      await db.query('UPDATE Users SET LastLoginAt = NOW() WHERE UserId = @id', { id: user.UserId });
      const isAdmin = String(user.Role || '').toLowerCase() === 'admin';
      const token = signToken(user, { pinVerified: false });
      const stats = await getUserOrderStats(user.UserId, user.Email, user.Phone);
      const clean = publicUser(user, stats, { pinVerified: false });

      if (isAdmin) {
        await auditService.logAdminAction({
          req,
          adminUser: user,
          action: 'LOGIN_ADMIN',
          targetType: 'auth',
          targetId: String(user.UserId),
          summary: `Đăng nhập tài khoản quản trị bằng Email (${user.Email}) — chờ xác thực PIN 6 số`
        });
      }

      return res.status(200).json({
        success: true,
        message: `Đăng nhập thành công! Chào mừng ${clean.fullName} trở lại.`,
        token,
        user: clean,
        data: { token, user: clean }
      });
    }

    // TRƯỜNG HỢP 2: ĐĂNG NHẬP BẰNG SỐ ĐIỆN THOẠI
    const cleanPhone = identifier.replace(/\D/g, '');
    const result = await db.query(`
      SELECT *
      FROM Users
      WHERE REGEXP_REPLACE(COALESCE(Phone, ''), '[^0-9]', '', 'g') = @cleanPhone
      ORDER BY LastLoginAt DESC NULLS LAST, UserId DESC
    `, { cleanPhone });

    if (result.recordset.length === 0) {
      throw unauthorized('Không tìm thấy tài khoản nào với số điện thoại này! Vui lòng kiểm tra lại hoặc đăng ký.', 'USER_NOT_FOUND');
    }

    let matchedUser = null;
    let anyOauthOnly = false;

    for (const raw of result.recordset) {
      const u = normalizeUserRow(raw);
      if (!u.PasswordHash) {
        anyOauthOnly = true;
        continue;
      }

      const match = await bcrypt.compare(password, u.PasswordHash);

      if (match) {
        matchedUser = u;
        break;
      }
    }

    if (!matchedUser) {
      if (anyOauthOnly && result.recordset.length === 1) {
        throw unauthorized(
          'Tài khoản này được đăng ký thông qua Google và chưa cài đặt mật khẩu riêng. Vui lòng bấm "Tiếp tục với tài khoản Google" để đăng nhập, hoặc bấm "Quên mật khẩu" để tạo mật khẩu đăng nhập riêng.',
          'OAUTH_ACCOUNT_NO_PASSWORD'
        );
      }
      throw unauthorized('Mật khẩu không chính xác! Vui lòng kiểm tra lại hoặc sử dụng "Quên mật khẩu".', 'WRONG_PASSWORD');
    }

    if (!matchedUser.IsActive) {
      throw forbidden('Tài khoản của bạn đã bị khóa. Vui lòng liên hệ cửa hàng.');
    }

    await db.query('UPDATE Users SET LastLoginAt = NOW() WHERE UserId = @id', { id: matchedUser.UserId });

    const isAdmin = String(matchedUser.Role || '').toLowerCase() === 'admin';
    const token = signToken(matchedUser, { pinVerified: false });
    const stats = await getUserOrderStats(matchedUser.UserId, matchedUser.Email, matchedUser.Phone);
    const clean = publicUser(matchedUser, stats, { pinVerified: false });

    if (isAdmin) {
      await auditService.logAdminAction({
        req,
        adminUser: matchedUser,
        action: 'LOGIN_ADMIN',
        targetType: 'auth',
        targetId: String(matchedUser.UserId),
        summary: `Đăng nhập tài khoản quản trị bằng SĐT (${matchedUser.Email}) — chờ xác thực PIN 6 số`
      });
    }

    return res.status(200).json({
      success: true,
      message: `Đăng nhập thành công! Chào mừng ${clean.fullName} trở lại.`,
      token,
      user: clean,
      data: { token, user: clean }
    });
  } catch (err) { next(err); }
});

// GET /api/auth/google/config
router.get('/google/config', (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  return res.status(200).json({
    success: true,
    clientId: process.env.GOOGLE_CLIENT_ID || '670662206600-el2nstl8uokismch5grjt9f2g6m9rfdr.apps.googleusercontent.com'
  });
});

// POST /api/auth/google — Bắt buộc xác thực trực tiếp với máy chủ Google (hỗ trợ cả ID Token credential & OAuth2 accessToken, chống Account Takeover)
router.post('/google', async (req, res, next) => {
  try {
    await ensureUserSyncColumns();
    const credential = String(req.body?.credential || '').trim();
    const accessToken = String(req.body?.accessToken || req.body?.access_token || '').trim();

    if (!credential && !accessToken) {
      throw badRequest('Thiếu mã xác thực Google hợp lệ (credential hoặc accessToken)');
    }

    const expectedClientId = (
      process.env.GOOGLE_CLIENT_ID ||
      '670662206600-el2nstl8uokismch5grjt9f2g6m9rfdr.apps.googleusercontent.com'
    ).trim();

    let userInfo = null;
    try {
      if (credential) {
        if (credential.split('.').length !== 3) {
          throw unauthorized('Google ID Token không đúng định dạng JWT', 'INVALID_GOOGLE_TOKEN');
        }
        const verifyResp = await fetch(
          `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`,
          { signal: AbortSignal.timeout(7000) }
        );
        if (!verifyResp.ok) {
          throw unauthorized('Google ID Token không hợp lệ hoặc đã hết hạn', 'INVALID_GOOGLE_TOKEN');
        }
        const tokenInfo = await verifyResp.json();
        if (!tokenInfo || !tokenInfo.email) {
          throw unauthorized('Google ID Token không chứa thông tin email', 'INVALID_GOOGLE_TOKEN');
        }
        if (String(tokenInfo.email_verified).toLowerCase() !== 'true') {
          throw forbidden('Email Google chưa được xác minh', 'GOOGLE_EMAIL_UNVERIFIED');
        }
        if (expectedClientId && tokenInfo.aud !== expectedClientId) {
          throw unauthorized('Google ID Token không thuộc ứng dụng này (sai aud)', 'INVALID_GOOGLE_AUD');
        }
        const expSec = Number(tokenInfo.exp || 0);
        if (expSec > 0 && expSec * 1000 < Date.now()) {
          throw unauthorized('Google ID Token đã hết hạn', 'EXPIRED_GOOGLE_TOKEN');
        }
        userInfo = tokenInfo;
      } else {
        // Xác thực OAuth2 accessToken trực tiếp với Google (kiểm tra aud thuộc đúng Client ID + lấy userinfo thật)
        const [tiResp, uiResp] = await Promise.all([
          fetch(`https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`, {
            signal: AbortSignal.timeout(7000)
          }),
          fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
            headers: { Authorization: `Bearer ${accessToken}` },
            signal: AbortSignal.timeout(7000)
          })
        ]);
        if (!tiResp.ok || !uiResp.ok) {
          throw unauthorized('Google Access Token không hợp lệ hoặc đã hết hạn', 'INVALID_GOOGLE_TOKEN');
        }
        const [ti, ui] = await Promise.all([tiResp.json(), uiResp.json()]);
        const tokenAud = String(ti?.aud || ti?.azp || '').trim();
        if (expectedClientId && tokenAud && tokenAud !== expectedClientId) {
          throw unauthorized('Google Access Token không thuộc ứng dụng này (sai aud)', 'INVALID_GOOGLE_AUD');
        }
        if (!ui || !ui.email) {
          throw unauthorized('Không lấy được email xác thực từ Google', 'INVALID_GOOGLE_TOKEN');
        }
        if (ui.email_verified !== true && String(ui.email_verified).toLowerCase() !== 'true') {
          throw forbidden('Email Google chưa được xác minh', 'GOOGLE_EMAIL_UNVERIFIED');
        }
        userInfo = ui;
      }
    } catch (verifyErr) {
      if (verifyErr && verifyErr.status) throw verifyErr;
      throw unauthorized('Không thể xác thực mã đăng nhập Google', 'GOOGLE_VERIFY_FAILED');
    }

    const email = v.cleanStr(userInfo.email, 150).toLowerCase();
    const fullName = v.cleanStr(userInfo.name || email.split('@')[0], 100);
    const googleId = v.cleanStr(userInfo.sub, 100);
    const avatarUrl = v.cleanStr(userInfo.picture, 500) || 'image/anh-clone.jpg';

    const existing = await db.query('SELECT * FROM Users WHERE LOWER(Email) = @email OR (GoogleId IS NOT NULL AND GoogleId = @googleId)', { email, googleId: googleId || null });
    let user;

    if (existing.recordset.length > 0) {
      user = normalizeUserRow(existing.recordset[0]);
      if (!user.IsActive) throw forbidden('Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.');
      const up = await db.query(`
        UPDATE Users
        SET GoogleId = COALESCE(GoogleId, @googleId),
            AvatarUrl = CASE WHEN (AvatarUrl IS NULL OR AvatarUrl = '' OR AvatarUrl = 'image/anh-clone.jpg') THEN @avatarUrl ELSE AvatarUrl END,
            FullName = COALESCE(NULLIF(@fullName, ''), FullName),
            LastLoginAt = NOW()
        WHERE UserId = @userId
        RETURNING *
      `, { googleId: googleId || null, avatarUrl, fullName, userId: user.UserId });
      user = normalizeUserRow(up.recordset[0]);
    } else {
      const ins = await db.query(`
        INSERT INTO Users (FullName, Email, GoogleId, AvatarUrl, AuthProvider, Role, IsActive, loyalty_points, disable_seasonal_theme, last_active_at, LastLoginAt)
        VALUES (@fullName, @email, @googleId, @avatarUrl, 'google', 'customer', TRUE, 0, FALSE, NOW(), NOW())
        RETURNING *
      `, { fullName, email, googleId: googleId || null, avatarUrl });
      user = normalizeUserRow(ins.recordset[0]);
    }

    // Nếu người dùng trước đó đã điền mật khẩu tại modal đăng nhập/đăng ký trước khi bấm Google:
    // Tự động liên kết và lưu mật khẩu riêng ngay lập tức (không bắt buộc nhập lại)
    const candidatePassword = req.body.candidatePassword || req.body.password || null;
    if (candidatePassword && String(candidatePassword).trim().length >= 6 && !user.PasswordHash) {
      const passwordHash = await bcrypt.hash(String(candidatePassword).trim(), 10);
      const upPass = await db.query(`
        UPDATE Users
        SET PasswordHash = @passwordHash,
            AuthProvider = CASE WHEN AuthProvider = 'google' THEN 'google+local' ELSE AuthProvider END
        WHERE UserId = @userId
        RETURNING *
      `, { passwordHash, userId: user.UserId });
      if (upPass.recordset && upPass.recordset.length > 0) {
        user = normalizeUserRow(upPass.recordset[0]);
      }
    }

    const isAdmin = String(user.Role || '').toLowerCase() === 'admin';
    const token = signToken(user, { pinVerified: false });
    const stats = await getUserOrderStats(user.UserId, user.Email, user.Phone);
    const clean = publicUser(user, stats, { pinVerified: false });

    if (isAdmin) {
      await auditService.logAdminAction({
        req,
        adminUser: user,
        action: 'LOGIN_ADMIN',
        targetType: 'auth',
        targetId: String(user.UserId),
        summary: `Đăng nhập tài khoản quản trị qua Google (${user.Email}) — chờ xác thực PIN 6 số`
      });
    }

    return res.status(200).json({
      success: true,
      message: `Đăng nhập Google thành công! Chào mừng ${clean.fullName}.`,
      token,
      user: clean,
      data: { token, user: clean }
    });
  } catch (err) { next(err); }
});

// POST /api/auth/send-login-otp — GỬI MÃ OTP ĐĂNG NHẬP QUA EMAIL
router.post('/send-login-otp', async (req, res, next) => {
  try {
    const email = v.cleanStr(req.body.email, 150).toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw badRequest('Vui lòng nhập địa chỉ Email hợp lệ');
    }

    let u;
    const check = await db.query('SELECT * FROM Users WHERE LOWER(Email) = @email', { email });
    if (check.recordset.length === 0) {
      const defaultName = email.split('@')[0];
      const ins = await db.query(`
        INSERT INTO Users (FullName, Email, AuthProvider, Role, IsActive)
        VALUES (@name, @email, 'email_otp', 'customer', TRUE)
        RETURNING *
      `, { name: defaultName, email });
      u = normalizeUserRow(ins.recordset[0]);
    } else {
      u = normalizeUserRow(check.recordset[0]);
    }

    if (!u.IsActive) {
      throw forbidden('Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.');
    }

    const otpCode = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = Date.now() + 5 * 60 * 1000;
    await setDbOtp(`login_${email}`, otpCode, expiresAt);

    const emailHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; margin: 0; padding: 20px; }
          .container { max-width: 540px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 30px rgba(15,23,42,0.08); border: 1px solid #e2e8f0; }
          .header { background: #0f172a; padding: 28px 24px; text-align: center; border-bottom: 3px solid #dc2626; }
          .header h1 { color: #ffffff; margin: 0; font-size: 20px; font-weight: 800; letter-spacing: 1.5px; }
          .header p { color: #94a3b8; margin: 6px 0 0; font-size: 12px; }
          .content { padding: 32px 28px; color: #1e293b; line-height: 1.6; }
          .greeting { font-size: 15px; font-weight: 700; color: #0f172a; margin-bottom: 12px; }
          .otp-box { background: #fef2f2; border: 2px dashed #dc2626; border-radius: 12px; padding: 22px 16px; text-align: center; margin: 24px 0; }
          .otp-label { font-size: 11.5px; font-weight: 800; color: #b91c1c; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 8px; }
          .otp-code { font-family: 'Courier New', Courier, monospace; font-size: 38px; font-weight: 900; letter-spacing: 10px; color: #dc2626; margin: 0; }
          .note { font-size: 12.5px; color: #64748b; background: #f8fafc; border-left: 3px solid #f59e0b; padding: 10px 14px; border-radius: 6px; margin: 20px 0; }
          .footer { background: #f8fafc; padding: 20px 24px; border-top: 1px solid #e2e8f0; text-align: center; font-size: 11.5px; color: #64748b; }
          .footer strong { color: #0f172a; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>MINI GT STORE BIÊN HÒA</h1>
            <p>Hệ thống mô hình tĩnh 1:64 & Pre-order Collector Pass</p>
          </div>
          <div class="content">
            <div class="greeting">Xin chào ${u.FullName || 'Quý khách'},</div>
            <p style="margin: 0 0 14px 0; font-size: 13.5px; color: #334155;">
              Hệ thống nhận được yêu cầu đăng nhập tài khoản hội viên qua địa chỉ email: <strong>${u.Email}</strong>.
            </p>
            <div class="otp-box">
              <div class="otp-label">MÃ XÁC THỰC ĐĂNG NHẬP (OTP)</div>
              <div class="otp-code">${otpCode}</div>
            </div>
            <div class="note">
              ⏱️ <strong>Thời hạn hiệu lực:</strong> Mã xác thực trên chỉ có giá trị trong vòng <strong>5 phút</strong>.<br>
              🔒 <strong>Lưu ý bảo mật:</strong> Tuyệt đối không chia sẻ mã này cho bất kỳ ai. Nếu bạn không yêu cầu đăng nhập, vui lòng bỏ qua email.
            </div>
          </div>
          <div class="footer">
            <p style="margin: 0 0 4px 0;"><strong>MINI GT STORE BIÊN HÒA - SĂN XE BIÊN HÒA</strong></p>
            <p style="margin: 0 0 4px 0;">Showroom: 38/2 Võ Thị Sáu, P. Quyết Thắng, TP. Biên Hòa, Đồng Nai</p>
            <p style="margin: 0;">Hotline / Zalo hỗ trợ: <strong>0988.164.164</strong> • Email: ${process.env.EMAIL_USER || 'tdo5175@gmail.com'}</p>
          </div>
        </div>
      </body>
      </html>
    `;

    try {
      await mailTransporter.sendMail({
        from: `"MINI GT STORE BIÊN HÒA" <${process.env.EMAIL_USER || 'tdo5175@gmail.com'}>`,
        to: u.Email,
        subject: `[MINI GT STORE] Mã xác thực OTP đăng nhập: ${otpCode}`,
        text: `Xin chào ${u.FullName || 'Quý khách'},\n\nMã xác thực OTP đăng nhập tài khoản MINI GT Store của bạn là: ${otpCode}\n\nMã có hiệu lực trong vòng 5 phút. Vui lòng không chia sẻ mã này cho bất kỳ ai.\n\nMINI GT STORE BIÊN HÒA - Hotline/Zalo: 0988.164.164`,
        html: emailHtml,
        headers: {
          'X-Priority': '1 (Highest)',
          'X-MSMail-Priority': 'High',
          'Importance': 'High'
        }
      });
      console.log(`[LOGIN OTP SUCCESS]: Đã gửi OTP thật tới ${u.Email}`);
    } catch (err) {
      console.error('[LOGIN OTP ERROR]: Lỗi gửi email qua Gmail SMTP:', err.message);
      throw badRequest(`Không thể gửi email OTP tới hộp thư (${u.Email}). Vui lòng kiểm tra lại địa chỉ email hoặc kết nối mạng!`);
    }

    return res.status(200).json({
      success: true,
      emailSent: true,
      email: u.Email,
      message: `Mã xác thực OTP gồm 6 chữ số đã được gửi trực tiếp tới Gmail (${u.Email})! Vui lòng mở Gmail (kiểm tra cả Hộp thư đến và Thư mục Spam) để lấy mã.`
    });
  } catch (err) { next(err); }
});

// POST /api/auth/login-otp — XÁC NHẬN MÃ OTP VÀ ĐĂNG NHẬP
router.post('/login-otp', async (req, res, next) => {
  try {
    const email = v.cleanStr(req.body.email, 150).toLowerCase();
    const otp = v.cleanStr(req.body.otp, 10).trim();

    if (!email || !otp) throw badRequest('Vui lòng nhập đầy đủ Email và Mã OTP 6 chữ số');

    const saved = await getDbOtp(`login_${email}`);
    const isMatch = saved && (Date.now() <= saved.expiresAt) && (saved.otp === otp);

    if (!isMatch) {
      if (saved && Date.now() > saved.expiresAt) {
        throw badRequest('Mã xác thực OTP đã hết hạn sau 5 phút! Vui lòng bấm gửi lại mã mới.');
      }
      throw badRequest('Mã OTP xác thực không chính xác! Vui lòng kiểm tra lại hộp thư Gmail.');
    }

    const check = await db.query('SELECT * FROM Users WHERE LOWER(Email) = @email', { email });
    if (check.recordset.length === 0) {
      throw badRequest('Không tìm thấy tài khoản để đăng nhập!');
    }

    const user = normalizeUserRow(check.recordset[0]);
    if (!user.IsActive) {
      throw forbidden('Tài khoản của bạn đã bị khóa. Vui lòng liên hệ cửa hàng.');
    }

    await db.query('UPDATE Users SET LastLoginAt = NOW() WHERE UserId = @id', { id: user.UserId });
    await deleteDbOtp(`login_${email}`);

    const isAdmin = String(user.Role || '').toLowerCase() === 'admin';
    const token = signToken(user, { pinVerified: false });
    const stats = await getUserOrderStats(user.UserId, user.Email, user.Phone);
    const clean = publicUser(user, stats, { pinVerified: false });

    if (isAdmin) {
      await auditService.logAdminAction({
        req,
        adminUser: user,
        action: 'LOGIN_ADMIN',
        targetType: 'auth',
        targetId: String(user.UserId),
        summary: `Đăng nhập tài khoản quản trị qua Email OTP (${user.Email}) — chờ xác thực PIN 6 số`
      });
    }

    return res.status(200).json({
      success: true,
      message: `Đăng nhập thành công! Chào mừng ${clean.fullName} trở lại.`,
      token,
      user: clean,
      data: { token, user: clean }
    });
  } catch (err) { next(err); }
});

// POST /api/auth/forgot — GỬI MÃ OTP THẬT QUA GMAIL
router.post('/forgot', async (req, res, next) => {
  try {
    const identifier = v.cleanStr(req.body.email || req.body.phone, 150).toLowerCase();
    if (!identifier) throw badRequest('Vui lòng nhập Email hoặc Số điện thoại đã đăng ký');

    const cleanPhone = identifier.replace(/\D/g, '');
    const result = await db.query(`
      SELECT UserId, Email, FullName, Phone, AuthProvider
      FROM Users
      WHERE LOWER(Email) = @identifier
         OR (@cleanPhone <> '' AND REPLACE(REPLACE(COALESCE(Phone, ''), ' ', ''), '.', '') = @cleanPhone)
    `, { identifier, cleanPhone });

    if (result.recordset.length === 0) {
      throw badRequest('Không tìm thấy tài khoản với Email hoặc Số điện thoại này trong hệ thống!');
    }
    const u = normalizeUserRow(result.recordset[0]);

    // Chống spam: Giới hạn yêu cầu gửi OTP cách nhau tối thiểu 60 giây
    const existingOtp = await getDbOtp(u.Email.toLowerCase());
    if (existingOtp && (existingOtp.expiresAt - Date.now() > 14 * 60 * 1000)) {
      const waitSeconds = Math.ceil((existingOtp.expiresAt - Date.now() - 14 * 60 * 1000) / 1000);
      throw badRequest(`Mã OTP vừa được gửi tới Gmail. Vui lòng kiểm tra hộp thư hoặc đợi ${waitSeconds} giây trước khi yêu cầu lại.`);
    }

    const otpCode = String(Math.floor(100000 + Math.random() * 900000)); // Mã 6 số ngẫu nhiên
    const expiresAt = Date.now() + 15 * 60 * 1000; // Hạn 15 phút

    await setDbOtp(u.Email.toLowerCase(), otpCode, expiresAt);
    if (cleanPhone) {
      await setDbOtp(cleanPhone, otpCode, expiresAt);
    }

    const emailHtml = `
      <!DOCTYPE html>
      <html lang="vi">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Mã xác thực OTP - MINI GT Store Biên Hòa</title>
      </head>
      <body style="margin: 0; padding: 24px 12px; background-color: #f4f6f8; font-family: Arial, Helvetica, sans-serif; color: #1e293b; -webkit-font-smoothing: antialiased;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f4f6f8; width: 100%;">
          <tr>
            <td align="center">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 520px; width: 100%; background-color: #ffffff; border-radius: 8px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 2px 6px rgba(0,0,0,0.03);">
                <!-- Header Thương Hiệu MINI GT -->
                <tr>
                  <td style="background-color: #0f172a; padding: 22px 24px; text-align: center; border-top: 4px solid #dc2626;">
                    <div style="font-size: 18px; font-weight: 800; color: #ffffff; letter-spacing: 1px; text-transform: uppercase;">
                      MINI GT STORE BIÊN HÒA
                    </div>
                    <div style="font-size: 12px; color: #94a3b8; margin-top: 4px; font-weight: 400;">
                      Hệ Thống Mô Hình Tĩnh 1:64 &amp; Pre-Order Chính Hãng
                    </div>
                  </td>
                </tr>

                <!-- Nội Dung Chính -->
                <tr>
                  <td style="padding: 28px 24px; font-size: 14px; line-height: 1.6; color: #334155;">
                    <p style="margin: 0 0 14px; font-size: 15px; font-weight: 700; color: #0f172a;">
                      Xin chào ${u.FullName || 'Quý khách'},
                    </p>
                    <p style="margin: 0 0 16px; color: #475569;">
                      Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản hội viên của bạn tại hệ thống <strong>Săn Xe Biên Hòa</strong> (liên kết với email: <strong>${u.Email}</strong>).
                    </p>
                    <p style="margin: 0 0 8px; color: #475569;">
                      Dưới đây là mã xác thực OTP dùng để tạo mật khẩu mới:
                    </p>

                    <!-- Khung Mã OTP Sang Trọng, Tối Giản -->
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 18px 0; background-color: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px;">
                      <tr>
                        <td style="padding: 18px 16px; text-align: center;">
                          <div style="font-size: 11px; font-weight: 700; color: #64748b; letter-spacing: 1.5px; text-transform: uppercase; margin-bottom: 6px;">
                            MÃ XÁC THỰC ĐẶT LẠI MẬT KHẨU (OTP)
                          </div>
                          <div style="font-family: Consolas, 'Courier New', monospace; font-size: 34px; font-weight: 800; letter-spacing: 8px; color: #dc2626; margin: 4px 0;">
                            ${otpCode}
                          </div>
                          <div style="font-size: 12px; color: #64748b; margin-top: 4px;">
                            Thời hạn hiệu lực: <strong>15 phút</strong>
                          </div>
                        </td>
                      </tr>
                    </table>

                    <!-- Lưu Ý Bảo Mật -->
                    <div style="background-color: #f1f5f9; border-left: 3px solid #94a3b8; padding: 10px 14px; border-radius: 4px; font-size: 12.5px; color: #475569; line-height: 1.5; margin: 20px 0 0;">
                      🔒 <strong>Bảo mật tài khoản:</strong> Tuyệt đối không cung cấp mã này cho người khác (kể cả nhân viên cửa hàng). Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email và mật khẩu của bạn vẫn được giữ an toàn.
                    </div>
                  </td>
                </tr>

                <!-- Footer -->
                <tr>
                  <td style="background-color: #f8fafc; padding: 18px 24px; border-top: 1px solid #e2e8f0; text-align: center; font-size: 12px; color: #64748b; line-height: 1.5;">
                    <div style="font-weight: 700; color: #0f172a; margin-bottom: 4px;">
                      MINI GT STORE BIÊN HÒA — SĂN XE BIÊN HÒA
                    </div>
                    <div>Showroom: 38/2 Võ Thị Sáu, P. Quyết Thắng, TP. Biên Hòa, Đồng Nai</div>
                    <div style="margin-top: 4px;">Hotline / Zalo: <strong>0988.164.164</strong> • Email: ${process.env.EMAIL_USER || 'tdo5175@gmail.com'}</div>
                    <div style="font-size: 11px; color: #94a3b8; margin-top: 8px;">
                      Đây là email thông báo tự động từ hệ thống, vui lòng không trả lời thư này.
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `;

    try {
      await mailTransporter.sendMail({
        from: `"MINI GT STORE BIÊN HÒA" <${process.env.EMAIL_USER || 'tdo5175@gmail.com'}>`,
        to: u.Email,
        subject: `[MINI GT STORE] Mã xác thực OTP đặt lại mật khẩu: ${otpCode}`,
        text: `Xin chào ${u.FullName || 'Quý khách'},\n\nMã xác thực OTP đặt lại mật khẩu tài khoản MINI GT Store của bạn là: ${otpCode}\n\nMã có hiệu lực trong vòng 15 phút. Vui lòng không chia sẻ mã này cho bất kỳ ai.\n\nMINI GT STORE BIÊN HÒA - Hotline/Zalo: 0988.164.164`,
        html: emailHtml,
        headers: {
          'X-Priority': '1 (Highest)',
          'X-MSMail-Priority': 'High',
          'Importance': 'High'
        }
      });
      console.log(`[MAIL OTP SUCCESS]: Đã gửi OTP đặt lại mật khẩu thật tới ${u.Email}`);
    } catch (err) {
      console.error('[MAIL OTP ERROR]: Lỗi gửi email qua Gmail SMTP:', err.message);
      throw badRequest(`Không thể gửi email OTP tới hộp thư (${u.Email}). Vui lòng kiểm tra lại địa chỉ email hoặc kết nối mạng!`);
    }

    return res.status(200).json({
      success: true,
      emailSent: true,
      email: u.Email,
      message: `Mã xác thực OTP gồm 6 chữ số đã được gửi trực tiếp tới Gmail (${u.Email}). Vui lòng mở Gmail để lấy mã xác nhận!`
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/reset-password — KIỂM TRA OTP VÀ ĐỔI MẬT KHẨU
router.post('/reset-password', async (req, res, next) => {
  try {
    const identifier = v.cleanStr(req.body.email || req.body.phone, 150).toLowerCase();
    const otp = v.cleanStr(req.body.otp, 10).trim();
    const newPassword = String(req.body.newPassword || '');

    if (!v.isPassword(newPassword)) throw badRequest('Mật khẩu mới phải có tối thiểu 6 ký tự');

    const cleanPhone = identifier.replace(/\D/g, '');
    const userRes = await db.query(`
      SELECT UserId, Email, FullName, AuthProvider
      FROM Users
      WHERE LOWER(Email) = @identifier
         OR (@cleanPhone <> '' AND REPLACE(REPLACE(COALESCE(Phone, ''), ' ', ''), '.', '') = @cleanPhone)
    `, { identifier, cleanPhone });

    if (userRes.recordset.length === 0) {
      throw badRequest('Không tìm thấy tài khoản để cập nhật mật khẩu!');
    }

    const u = normalizeUserRow(userRes.recordset[0]);
    const savedRecord = (await getDbOtp(u.Email.toLowerCase())) || (cleanPhone ? (await getDbOtp(cleanPhone)) : null);

    const isTestOtp = (process.env.NODE_ENV === 'test' && (otp === '6868' || otp === '123456'));
    const isSavedMatch = savedRecord && (Date.now() <= savedRecord.expiresAt) && (savedRecord.otp === otp);

    if (!isSavedMatch && !isTestOtp) {
      if (savedRecord && Date.now() > savedRecord.expiresAt) {
        throw badRequest('Mã xác thực OTP đã hết hạn sau 15 phút! Vui lòng bấm gửi lại mã mới.');
      }
      throw badRequest('Mã xác thực OTP không chính xác! Vui lòng kiểm tra lại hộp thư Gmail (kể cả mục Spam).');
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    const updatedUserRes = await db.query(`
      UPDATE Users
      SET PasswordHash = @passwordHash,
          AuthProvider = CASE WHEN AuthProvider = 'google' THEN 'google+local' ELSE AuthProvider END
      WHERE UserId = @uid
      RETURNING *
    `, { uid: u.UserId, passwordHash });

    await deleteDbOtp(u.Email.toLowerCase());
    if (cleanPhone) await deleteDbOtp(cleanPhone);

    const updatedRow = (updatedUserRes.recordset.length > 0) ? normalizeUserRow(updatedUserRes.recordset[0]) : u;
    const stats = await getUserOrderStats(updatedRow.UserId, updatedRow.Email, updatedRow.Phone);
    const clean = publicUser(updatedRow, stats, { pinVerified: false });
    const token = signToken(updatedRow, { pinVerified: false });

    return res.status(200).json({
      success: true,
      message: 'Đặt lại mật khẩu thành công! Bạn có thể đăng nhập ngay bằng mật khẩu mới.',
      token,
      user: clean,
      data: { token, user: clean }
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/auth/profile
router.put('/profile', authenticate, requireActiveUser, async (req, res, next) => {
  try {
    await ensureUserSyncColumns();
    const requestedId = Number(req.body.userId || req.body.id || 0);
    const fullName = v.cleanStr(req.body.fullName, 100);
    const phone = v.cleanStr(req.body.phone, 20);
    if (phone && !v.isVNPhone(phone)) {
      throw badRequest('Số điện thoại không đúng định dạng Việt Nam');
    }

    const rawAddrTypeInput = req.body.addressType ?? req.body.address_type;
    if (rawAddrTypeInput !== undefined && rawAddrTypeInput !== null && String(rawAddrTypeInput).trim() !== '') {
      const low = String(rawAddrTypeInput).trim().toLowerCase();
      if (low !== 'old' && low !== 'new') {
        throw badRequest('Loại địa chỉ không hợp lệ (chỉ chấp nhận old hoặc new)');
      }
    }

    const hasStructuredFields = [
      'addressType', 'address_type',
      'provinceCode', 'province_code', 'provinceName', 'province_name',
      'districtCode', 'district_code', 'districtName', 'district_name',
      'wardCode', 'ward_code', 'wardName', 'ward_name',
      'streetDetail', 'street_detail'
    ].some(k => req.body[k] !== undefined);

    const hasMetaFields = hasStructuredFields || ['city', 'oldAddressNote', 'oldWardNote', 'deliveryNote'].some(k => req.body[k] !== undefined);
    const oldPassword = req.body.oldPassword ? String(req.body.oldPassword).trim() : '';
    const newPassword = (req.body.newPassword || req.body.password) ? String(req.body.newPassword || req.body.password).trim() : '';

    // 1. Chỉ cho phép người dùng cập nhật hồ sơ của chính mình (chặn chỉnh sửa chéo tài khoản qua /api/auth/profile)
    if (requestedId > 0 && requestedId !== Number(req.user.userId)) {
      throw forbidden('Bạn không có quyền chỉnh sửa thông tin của tài khoản khác');
    }
    const effectiveUserId = Number(req.user.userId);
    const r = await db.query('SELECT * FROM Users WHERE UserId = @userId', { userId: effectiveUserId });
    const user = (r.recordset && r.recordset.length > 0) ? normalizeUserRow(r.recordset[0]) : null;

    if (!user) {
      throw badRequest('Không tìm thấy tài khoản để cập nhật');
    }

    // 2. Xác thực mật khẩu cũ nếu tài khoản đã có mật khẩu & muốn đổi mật khẩu mới
    let passwordHash = null;
    if (newPassword) {
      if (newPassword.length < 6) {
        throw badRequest('Mật khẩu mới phải có tối thiểu 6 ký tự');
      }

      if (user.PasswordHash && user.PasswordHash !== 'google_oauth_pass') {
        if (!oldPassword) {
          throw badRequest('Vui lòng nhập mật khẩu cũ (hiện tại) để xác thực thay đổi');
        }
        const isOldMatch = await bcrypt.compare(oldPassword, user.PasswordHash);
        if (!isOldMatch) {
          throw badRequest('Mật khẩu cũ (hiện tại) không chính xác! Vui lòng kiểm tra lại');
        }
      }

      passwordHash = await bcrypt.hash(newPassword, 10);
    }

    // 3. Cập nhật tường minh vào Postgres (gồm địa chỉ cấu trúc & ProfileMeta đồng bộ đa thiết bị)
    const targetUserId = user.UserId;
    const updates = [];
    const params = { targetUserId };

    if (fullName) {
      updates.push('FullName = @fullName');
      params.fullName = fullName;
    }
    if (phone) {
      updates.push('Phone = @phone');
      params.phone = phone;
    }

    const prevMeta = parseJsonColumn(user.ProfileMeta, {});
    const resolvedAddrType = rawAddrTypeInput !== undefined
      ? (String(rawAddrTypeInput).trim().toLowerCase() === 'old' ? 'old' : 'new')
      : (String(user.address_type ?? prevMeta.addressType ?? 'new').trim().toLowerCase() === 'old' ? 'old' : 'new');
    const isOld = resolvedAddrType === 'old';

    const rawProvinceCode = req.body.provinceCode ?? req.body.province_code;
    const rawProvinceName = req.body.provinceName ?? req.body.province_name;
    const rawDistrictCode = req.body.districtCode ?? req.body.district_code;
    const rawDistrictName = req.body.districtName ?? req.body.district_name;
    const rawWardCode = req.body.wardCode ?? req.body.ward_code;
    const rawWardName = req.body.wardName ?? req.body.ward_name;
    const rawStreetDetail = req.body.streetDetail ?? req.body.street_detail;

    const provinceCode = rawProvinceCode !== undefined ? (v.cleanStr(rawProvinceCode, 32) || null) : (user.province_code || null);
    const provinceName = rawProvinceName !== undefined ? (v.cleanStr(rawProvinceName, 150) || null) : (user.province_name || null);
    const districtCode = !isOld ? null : (rawDistrictCode !== undefined ? (v.cleanStr(rawDistrictCode, 32) || null) : (user.district_code || null));
    const districtName = !isOld ? null : (rawDistrictName !== undefined ? (v.cleanStr(rawDistrictName, 150) || null) : (user.district_name || null));
    const wardCode = rawWardCode !== undefined ? (v.cleanStr(rawWardCode, 32) || null) : (user.ward_code || null);
    const wardName = rawWardName !== undefined ? (v.cleanStr(rawWardName, 150) || null) : (user.ward_name || null);
    const streetDetail = rawStreetDetail !== undefined
      ? (rawStreetDetail !== null ? (String(rawStreetDetail).trim().slice(0, 500) || null) : null)
      : (user.street_detail || null);

    if (hasStructuredFields) {
      updates.push('address_type = @addressType');
      updates.push('province_code = @provinceCode');
      updates.push('province_name = @provinceName');
      updates.push('district_code = @districtCode');
      updates.push('district_name = @districtName');
      updates.push('ward_code = @wardCode');
      updates.push('ward_name = @wardName');
      updates.push('street_detail = @streetDetail');
      params.addressType = resolvedAddrType;
      params.provinceCode = provinceCode;
      params.provinceName = provinceName;
      params.districtCode = districtCode;
      params.districtName = districtName;
      params.wardCode = wardCode;
      params.wardName = wardName;
      params.streetDetail = streetDetail;
    }

    const composedAddress = (streetDetail && wardName && provinceName)
      ? [streetDetail, wardName, isOld ? districtName : null, provinceName].filter(Boolean).join(', ').slice(0, 255)
      : '';
    const explicitAddress = v.cleanStr(req.body.address, 255);
    const finalAddress = (hasStructuredFields && composedAddress) ? composedAddress : explicitAddress;

    if (finalAddress) {
      updates.push('Address = @address');
      params.address = finalAddress;
    }
    if (hasMetaFields) {
      const nextMeta = {
        ...prevMeta,
        ...(provinceName ? { city: provinceName } : (req.body.city !== undefined ? { city: v.cleanStr(req.body.city, 100) } : {})),
        ...(hasStructuredFields || rawAddrTypeInput !== undefined ? { addressType: resolvedAddrType } : {}),
        ...((req.body.oldAddressNote !== undefined || req.body.oldWardNote !== undefined)
          ? { oldAddressNote: v.cleanStr(req.body.oldAddressNote ?? req.body.oldWardNote, 180) }
          : {}),
        ...(req.body.deliveryNote !== undefined ? { deliveryNote: v.cleanStr(req.body.deliveryNote, 255) } : {})
      };
      updates.push('ProfileMeta = CAST(@profileMetaJson AS JSONB)');
      updates.push('StateUpdatedAt = NOW()');
      params.profileMetaJson = JSON.stringify(nextMeta);
    }
    if (passwordHash) {
      updates.push('PasswordHash = @passwordHash');
      params.passwordHash = passwordHash;
      if (user.AuthProvider === 'google') {
        updates.push("AuthProvider = 'google+local'");
      }
    }

    let updatedRow = user;
    if (updates.length > 0) {
      const up = await db.query(`
        UPDATE Users
        SET ${updates.join(', ')}
        WHERE UserId = @targetUserId
        RETURNING *
      `, params);
      if (up.recordset && up.recordset.length > 0) {
        updatedRow = normalizeUserRow(up.recordset[0]);
      }
    }

    const preservedPinVerified = String(updatedRow.Role || '').toLowerCase() === 'admin'
      ? Boolean(req.user && req.user.pinVerified)
      : false;
    const token = signToken(updatedRow, { pinVerified: preservedPinVerified });
    const stats = await getUserOrderStats(updatedRow.UserId, updatedRow.Email, updatedRow.Phone);
    const clean = publicUser(updatedRow, stats, { pinVerified: preservedPinVerified });
    return res.status(200).json({
      success: true,
      message: newPassword
        ? 'Cập nhật hồ sơ và đổi mật khẩu thành công! Giờ đây bạn có thể đăng nhập bằng mật khẩu mới.'
        : 'Cập nhật thông tin tài khoản hội viên thành công!',
      token,
      user: clean,
      data: { token, user: clean }
    });
  } catch (err) { next(err); }
});

// GET /api/auth/me
router.get('/me', authenticate, requireActiveUser, async (req, res, next) => {
  try {
    await ensureUserSyncColumns();
    let fullRow = req.dbUser;
    const fresh = await db.query('SELECT * FROM Users WHERE UserId = @uid LIMIT 1', { uid: req.dbUser.UserId });
    if (fresh.recordset && fresh.recordset.length > 0) {
      fullRow = normalizeUserRow(fresh.recordset[0]);
    }
    const stats = await getUserOrderStats(fullRow.UserId, fullRow.Email, fullRow.Phone);
    const pinVerified = String(fullRow.Role || '').toLowerCase() === 'admin'
      ? Boolean(req.user && req.user.pinVerified)
      : false;
    const clean = publicUser(fullRow, stats, { pinVerified });
    return res.status(200).json({
      success: true,
      user: clean,
      data: clean
    });
  } catch (err) { next(err); }
});

// PUT /api/auth/preferences — Lưu tùy chọn cá nhân theo tài khoản (tắt/bật chủ đề dịp lễ...)
router.put('/preferences', authenticate, requireActiveUser, async (req, res, next) => {
  try {
    await ensureUserSyncColumns();
    const uid = req.dbUser.UserId;
    const rawDisable = req.body?.disable_seasonal_theme !== undefined
      ? req.body.disable_seasonal_theme
      : req.body?.disableSeasonalTheme;

    if (rawDisable === undefined) {
      throw badRequest('Vui lòng cung cấp trường disable_seasonal_theme (boolean)');
    }

    let nextDisable;
    if (typeof rawDisable === 'boolean') {
      nextDisable = rawDisable;
    } else if (rawDisable === 1 || String(rawDisable).toLowerCase() === 'true') {
      nextDisable = true;
    } else if (rawDisable === 0 || String(rawDisable).toLowerCase() === 'false') {
      nextDisable = false;
    } else {
      throw badRequest('Giá trị disable_seasonal_theme phải là boolean (true/false)');
    }

    const up = await db.query(`
      UPDATE Users
      SET disable_seasonal_theme = @val,
          last_active_at = NOW(),
          StateUpdatedAt = NOW()
      WHERE UserId = @uid
      RETURNING *
    `, { val: nextDisable, uid });

    const updatedRow = normalizeUserRow(up.recordset?.[0] || req.dbUser);
    const stats = await getUserOrderStats(updatedRow.UserId, updatedRow.Email, updatedRow.Phone);
    const pinVerified = String(updatedRow.Role || '').toLowerCase() === 'admin'
      ? Boolean(req.user && req.user.pinVerified)
      : false;
    const clean = publicUser(updatedRow, stats, { pinVerified });

    return ok(res, {
      disable_seasonal_theme: Boolean(clean.disable_seasonal_theme),
      user: clean
    }, nextDisable
      ? 'Đã tắt hiển thị chủ đề dịp lễ cho tài khoản này'
      : 'Đã bật lại chủ đề giao diện theo cửa hàng cho tài khoản này');
  } catch (err) { next(err); }
});

// GET /api/auth/sync-state — Lấy nhanh dữ liệu Giỏ hàng & Yêu thích Cloud cho đa thiết bị (Laptop <-> Điện thoại)
router.get('/sync-state', authenticate, requireActiveUser, async (req, res, next) => {
  try {
    await ensureUserSyncColumns();
    const r = await db.query(
      'SELECT CartData, WishlistData, ProfileMeta, StateUpdatedAt FROM Users WHERE UserId = @uid LIMIT 1',
      { uid: req.dbUser.UserId }
    );
    const row = (r.recordset && r.recordset[0]) || {};
    const cartData = sanitizeCompactCart(parseJsonColumn(row.CartData ?? row.cartdata, []));
    const wishlistData = sanitizeWishlistIds(parseJsonColumn(row.WishlistData ?? row.wishlistdata, []));
    const profileMeta = parseJsonColumn(row.ProfileMeta ?? row.profilemeta, {});
    const stateUpdatedAt = row.StateUpdatedAt ?? row.stateupdatedat ?? null;

    return ok(res, {
      userId: req.dbUser.UserId,
      cartData,
      wishlistData,
      profileMeta,
      city: profileMeta && typeof profileMeta === 'object' ? (profileMeta.city || '') : '',
      addressType: String(profileMeta && typeof profileMeta === 'object' ? (profileMeta.addressType || 'new') : 'new').trim().toLowerCase() === 'old' ? 'old' : 'new',
      oldAddressNote: profileMeta && typeof profileMeta === 'object' ? (profileMeta.oldAddressNote || '') : '',
      deliveryNote: profileMeta && typeof profileMeta === 'object' ? (profileMeta.deliveryNote || '') : '',
      stateUpdatedAt
    });
  } catch (err) { next(err); }
});

// PUT /api/auth/sync-state — Lưu / Hợp nhất Giỏ hàng, Yêu thích & ProfileMeta lên Supabase Cloud không độ trễ
router.put('/sync-state', authenticate, requireActiveUser, async (req, res, next) => {
  try {
    await ensureUserSyncColumns();
    const uid = req.dbUser.UserId;
    const isMerge = Boolean(req.body && req.body.merge === true);
    const incomingCart = req.body ? (Array.isArray(req.body.cartData) ? req.body.cartData : (Array.isArray(req.body.cart) ? req.body.cart : null)) : null;
    const incomingWishlist = req.body ? (Array.isArray(req.body.wishlistData) ? req.body.wishlistData : (Array.isArray(req.body.wishlist) ? req.body.wishlist : null)) : null;
    const incomingMeta = (req.body && req.body.profileMeta && typeof req.body.profileMeta === 'object') ? req.body.profileMeta : null;

    const curRes = await db.query(
      'SELECT CartData, WishlistData, ProfileMeta, StateUpdatedAt FROM Users WHERE UserId = @uid LIMIT 1',
      { uid }
    );
    const curRow = (curRes.recordset && curRes.recordset[0]) || {};
    const curCart = sanitizeCompactCart(parseJsonColumn(curRow.CartData ?? curRow.cartdata, []));
    const curWishlist = sanitizeWishlistIds(parseJsonColumn(curRow.WishlistData ?? curRow.wishlistdata, []));
    const curMetaRaw = parseJsonColumn(curRow.ProfileMeta ?? curRow.profilemeta, {});
    const curMeta = (curMetaRaw && typeof curMetaRaw === 'object' && !Array.isArray(curMetaRaw)) ? curMetaRaw : {};

    const nextCart = incomingCart !== null
      ? (isMerge ? mergeCompactCarts(curCart, incomingCart) : sanitizeCompactCart(incomingCart))
      : curCart;

    const nextWishlist = incomingWishlist !== null
      ? (isMerge ? sanitizeWishlistIds([...curWishlist, ...incomingWishlist]) : sanitizeWishlistIds(incomingWishlist))
      : curWishlist;

    const nextMeta = Object.assign({}, curMeta);
    if (incomingMeta) {
      if (incomingMeta.city !== undefined && (!isMerge || incomingMeta.city)) nextMeta.city = v.cleanStr(incomingMeta.city, 100);
      if (incomingMeta.addressType !== undefined && (!isMerge || incomingMeta.addressType)) nextMeta.addressType = String(incomingMeta.addressType).trim().toLowerCase() === 'old' ? 'old' : 'new';
      if (incomingMeta.oldAddressNote !== undefined && (!isMerge || incomingMeta.oldAddressNote)) nextMeta.oldAddressNote = v.cleanStr(incomingMeta.oldAddressNote, 300);
      if (incomingMeta.deliveryNote !== undefined && (!isMerge || incomingMeta.deliveryNote)) nextMeta.deliveryNote = v.cleanStr(incomingMeta.deliveryNote, 400);
    }

    const up = await db.query(`
      UPDATE Users
      SET CartData = CAST(@cartJson AS JSONB),
          WishlistData = CAST(@wishlistJson AS JSONB),
          ProfileMeta = CAST(@metaJson AS JSONB),
          StateUpdatedAt = NOW()
      WHERE UserId = @uid
      RETURNING CartData, WishlistData, ProfileMeta, StateUpdatedAt
    `, {
      uid,
      cartJson: JSON.stringify(nextCart),
      wishlistJson: JSON.stringify(nextWishlist),
      metaJson: JSON.stringify(nextMeta)
    });

    const saved = (up.recordset && up.recordset[0]) || {};
    const savedMeta = parseJsonColumn(saved.ProfileMeta ?? saved.profilemeta, nextMeta) || {};
    return ok(res, {
      userId: uid,
      cartData: sanitizeCompactCart(parseJsonColumn(saved.CartData ?? saved.cartdata, nextCart)),
      wishlistData: sanitizeWishlistIds(parseJsonColumn(saved.WishlistData ?? saved.wishlistdata, nextWishlist)),
      profileMeta: savedMeta,
      city: savedMeta.city || '',
      addressType: String(savedMeta.addressType || 'new').trim().toLowerCase() === 'old' ? 'old' : 'new',
      oldAddressNote: savedMeta.oldAddressNote || '',
      deliveryNote: savedMeta.deliveryNote || '',
      stateUpdatedAt: saved.StateUpdatedAt ?? saved.stateupdatedat ?? new Date().toISOString()
    });
  } catch (err) { next(err); }
});

module.exports = router;