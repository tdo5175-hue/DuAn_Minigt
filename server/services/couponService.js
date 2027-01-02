/**
 * COUPON SERVICE — Quản lý mã giảm giá Admin & Đặc quyền VIP
 */
const db = require('../config/db');

// Danh sách mã VIP đặc quyền theo hạng:
// Hạng Đồng (0 - 200k): 0%
// Hạng Bạc (201k - 500k): 2%
// Hạng Vàng (501k - 1tr): 4%
// VIP Bạch Kim (1tr001k - 5tr): 7%
// VIP Kim Cương (trên 5tr): 10% (tối đa 10%)
const VIP_TIER_COUPONS = {
  VIP1: {
    code: 'VIP1',
    requiredLevel: 1,
    tierName: 'Hạng Đồng',
    discountPercent: 0,
    description: 'Đặc quyền Hạng Đồng: Tích điểm hội viên và quà tặng sinh nhật',
    maxDiscount: 0
  },
  VIP2: {
    code: 'VIP2',
    requiredLevel: 2,
    tierName: 'Hạng Bạc',
    discountPercent: 2,
    description: 'Đặc quyền Hạng Bạc: Giảm 2% tổng giá trị đơn hàng',
    maxDiscount: 50000
  },
  VIP3: {
    code: 'VIP3',
    requiredLevel: 3,
    tierName: 'Hạng Vàng',
    discountPercent: 4,
    description: 'Đặc quyền Hạng Vàng: Giảm 4% tổng giá trị đơn hàng',
    maxDiscount: 100000
  },
  VIP4: {
    code: 'VIP4',
    requiredLevel: 4,
    tierName: 'VIP Bạch Kim',
    discountPercent: 7,
    description: 'Đặc quyền VIP Bạch Kim: Giảm 7% tổng đơn + Mở khóa Ship COD',
    maxDiscount: 150000
  },
  VIP5: {
    code: 'VIP5',
    requiredLevel: 5,
    tierName: 'VIP Kim Cương',
    discountPercent: 10,
    description: 'Đặc quyền VIP Kim Cương: Giảm 10% kịch trần cao nhất hệ thống',
    maxDiscount: 300000
  }
};

const DEFAULT_ADMIN_COUPONS = [
  {
    couponId: 1,
    code: 'MINIGT30K',
    description: 'Ưu đãi đặt cọc khai trương showroom Biên Hòa',
    discountType: 'amount',
    discountValue: 30000,
    minOrderAmount: 300000,
    maxDiscount: 30000,
    usageLimit: 200,
    usedCount: 14,
    isActive: true,
    endDate: '2026-12-31'
  },
  {
    couponId: 2,
    code: 'SANXE50K',
    description: 'Giảm ngay 50.000đ cho đơn hàng xe đua từ 600.000đ',
    discountType: 'amount',
    discountValue: 50000,
    minOrderAmount: 600000,
    maxDiscount: 50000,
    usageLimit: 100,
    usedCount: 28,
    isActive: true,
    endDate: '2026-12-31'
  },
  {
    couponId: 3,
    code: 'MINIGT10P',
    description: 'Mã giảm giá 10% đặc biệt tri ân collector Biên Hòa',
    discountType: 'percent',
    discountValue: 10, // Tối đa 10%
    minOrderAmount: 500000,
    maxDiscount: 120000,
    usageLimit: 80,
    usedCount: 9,
    isActive: true,
    endDate: '2026-12-31'
  }
];

let inMemoryCoupons = [...DEFAULT_ADMIN_COUPONS];
let isTableInitialized = false;

async function ensureTable() {
  if (isTableInitialized || !db.shouldRunRuntimeDdl()) {
    isTableInitialized = true;
    return;
  }
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS Coupons (
        CouponId SERIAL PRIMARY KEY,
        Code VARCHAR(50) UNIQUE NOT NULL,
        Description VARCHAR(255) NOT NULL,
        DiscountType VARCHAR(20) NOT NULL,
        DiscountValue NUMERIC NOT NULL,
        MinOrderAmount NUMERIC DEFAULT 0,
        MaxDiscount NUMERIC DEFAULT NULL,
        UsageLimit INT DEFAULT 100,
        UsedCount INT DEFAULT 0,
        StartDate TIMESTAMP DEFAULT NOW(),
        EndDate TIMESTAMP NULL,
        IsActive BOOLEAN DEFAULT TRUE,
        CreatedAt TIMESTAMP DEFAULT NOW()
      );
    `);

    // Kiểm tra xem bảng đã có dữ liệu chưa
    const check = await db.query('SELECT COUNT(*) as count FROM Coupons');
    const cnt = Number(check.recordset[0]?.count || 0);
    if (cnt === 0) {
      for (const c of DEFAULT_ADMIN_COUPONS) {
        await db.query(`
          INSERT INTO Coupons (Code, Description, DiscountType, DiscountValue, MinOrderAmount, MaxDiscount, UsageLimit, UsedCount, IsActive, EndDate)
          VALUES (@code, @desc, @type, @val, @minOrd, @maxDisc, @limit, @used, @active, @end)
          ON CONFLICT (Code) DO NOTHING
        `, {
          code: c.code,
          desc: c.description,
          type: c.discountType,
          val: c.discountValue,
          minOrd: c.minOrderAmount,
          maxDisc: c.maxDiscount,
          limit: c.usageLimit,
          used: c.usedCount,
          active: c.isActive,
          end: c.endDate
        });
      }
    }
    isTableInitialized = true;
  } catch (err) {
    console.warn('[COUPON SERVICE] Lỗi tạo bảng Coupons trên Supabase, dùng memory/Settings fallback:', err.message);
  }
}

function normalizeCouponRow(r) {
  if (!r) return null;
  return {
    couponId: Number(r.CouponId ?? r.couponid ?? r.id),
    id: Number(r.CouponId ?? r.couponid ?? r.id),
    code: String(r.Code ?? r.code ?? '').toUpperCase().trim(),
    description: String(r.Description ?? r.description ?? ''),
    discountType: String(r.DiscountType ?? r.discounttype ?? 'amount').toLowerCase(),
    discountValue: Number(r.DiscountValue ?? r.discountvalue ?? 0),
    minOrderAmount: Number(r.MinOrderAmount ?? r.minorderamount ?? 0),
    maxDiscount: r.MaxDiscount != null ? Number(r.MaxDiscount) : null,
    usageLimit: Number(r.UsageLimit ?? r.usagelimit ?? 100),
    usedCount: Number(r.UsedCount ?? r.usedcount ?? 0),
    ownerUserId: (r.owner_user_id ?? r.OwnerUserId) != null ? Number(r.owner_user_id ?? r.OwnerUserId) : null,
    isActive: Boolean(r.IsActive ?? r.isactive ?? true),
    endDate: r.EndDate ? new Date(r.EndDate).toISOString().slice(0, 10) : null,
    createdAt: r.CreatedAt || new Date().toISOString()
  };
}

async function listAdminCoupons() {
  await ensureTable();
  try {
    const res = await db.query('SELECT * FROM Coupons ORDER BY CouponId DESC');
    if (res.recordset && res.recordset.length > 0) {
      return res.recordset.map(normalizeCouponRow);
    }
  } catch (err) {
    console.warn('[COUPONS] Lỗi đọc bảng Coupons từ DB, dùng cache ram:', err.message);
  }
  return inMemoryCoupons;
}

async function getCouponByCode(rawCode) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) return null;

  // 1. Kiểm tra mã VIP đặc quyền
  if (VIP_TIER_COUPONS[code]) {
    return {
      isVipCoupon: true,
      ...VIP_TIER_COUPONS[code]
    };
  }

  // 2. Kiểm tra mã do Admin tạo trong DB
  await ensureTable();
  try {
    const res = await db.query('SELECT * FROM Coupons WHERE UPPER(Code) = @code', { code });
    if (res.recordset && res.recordset.length > 0) {
      return normalizeCouponRow(res.recordset[0]);
    }
  } catch (err) {
    console.warn('[COUPONS] DB query failed, using memory:', err.message);
  }

  return inMemoryCoupons.find(c => c.code.toUpperCase() === code) || null;
}

async function createCoupon(data) {
  await ensureTable();
  const code = String(data.code || '').trim().toUpperCase();
  const description = String(data.description || 'Ưu đãi từ quản trị viên').trim();
  const discountType = (data.discountType === 'percent') ? 'percent' : 'amount';
  let discountValue = Number(data.discountValue || 0);

  // Quy định tối đa 10% nếu chọn loại giảm %
  if (discountType === 'percent') {
    if (discountValue <= 0) discountValue = 5;
    if (discountValue > 10) discountValue = 10; // Kịch trần 10% theo yêu cầu
  } else {
    if (discountValue < 1000) discountValue = 10000;
  }

  const minOrderAmount = Math.max(0, Number(data.minOrderAmount || 0));
  const maxDiscount = data.maxDiscount ? Math.max(0, Number(data.maxDiscount)) : null;
  const usageLimit = Math.max(1, Number(data.usageLimit || 100));
  const endDate = data.endDate ? String(data.endDate).slice(0, 10) : null;
  const isActive = data.isActive !== false;

  if (!code || code.length < 3) {
    const err = new Error('Mã giảm giá phải có tối thiểu 3 ký tự (chữ hoặc số)!');
    err.status = 400;
    throw err;
  }

  if (VIP_TIER_COUPONS[code]) {
    const err = new Error(`Mã "${code}" trùng với mã đặc quyền VIP hệ thống! Vui lòng chọn mã khác.`);
    err.status = 400;
    throw err;
  }

  try {
    const res = await db.query(`
      INSERT INTO Coupons (Code, Description, DiscountType, DiscountValue, MinOrderAmount, MaxDiscount, UsageLimit, UsedCount, IsActive, EndDate)
      VALUES (@code, @desc, @type, @val, @minOrd, @maxDisc, @limit, 0, @active, @end)
      RETURNING *
    `, {
      code,
      desc: description,
      type: discountType,
      val: discountValue,
      minOrd: minOrderAmount,
      maxDisc: maxDiscount,
      limit: usageLimit,
      active: isActive,
      end: endDate
    });
    return normalizeCouponRow(res.recordset[0]);
  } catch (err) {
    if (err.message && err.message.includes('unique')) {
      const e = new Error(`Mã giảm giá "${code}" đã tồn tại! Vui lòng đặt mã khác.`);
      e.status = 409;
      throw e;
    }
    // Fallback ram
    const newC = {
      couponId: Date.now(),
      id: Date.now(),
      code,
      description,
      discountType,
      discountValue,
      minOrderAmount,
      maxDiscount,
      usageLimit,
      usedCount: 0,
      isActive,
      endDate
    };
    inMemoryCoupons.unshift(newC);
    return newC;
  }
}

async function updateCoupon(couponId, data) {
  await ensureTable();
  const id = Number(couponId);
  const code = String(data.code || '').trim().toUpperCase();
  const description = String(data.description || '').trim();
  const discountType = (data.discountType === 'percent') ? 'percent' : 'amount';
  let discountValue = Number(data.discountValue || 0);
  if (discountType === 'percent' && discountValue > 10) discountValue = 10;

  const minOrderAmount = Math.max(0, Number(data.minOrderAmount || 0));
  const maxDiscount = data.maxDiscount ? Math.max(0, Number(data.maxDiscount)) : null;
  const usageLimit = Math.max(1, Number(data.usageLimit || 100));
  const endDate = data.endDate ? String(data.endDate).slice(0, 10) : null;
  const isActive = Boolean(data.isActive);

  try {
    const res = await db.query(`
      UPDATE Coupons
      SET Code = COALESCE(NULLIF(@code, ''), Code),
          Description = @desc,
          DiscountType = @type,
          DiscountValue = @val,
          MinOrderAmount = @minOrd,
          MaxDiscount = @maxDisc,
          UsageLimit = @limit,
          IsActive = @active,
          EndDate = @end
      WHERE CouponId = @id
      RETURNING *
    `, {
      code,
      desc: description,
      type: discountType,
      val: discountValue,
      minOrd: minOrderAmount,
      maxDisc: maxDiscount,
      limit: usageLimit,
      active: isActive,
      end: endDate,
      id
    });
    if (res.recordset && res.recordset.length > 0) {
      return normalizeCouponRow(res.recordset[0]);
    }
  } catch (err) {
    console.warn('[COUPONS] DB update error, updating memory:', err.message);
  }

  const idx = inMemoryCoupons.findIndex(c => c.couponId === id || c.id === id);
  if (idx >= 0) {
    inMemoryCoupons[idx] = Object.assign({}, inMemoryCoupons[idx], {
      code, description, discountType, discountValue, minOrderAmount, maxDiscount, usageLimit, isActive, endDate
    });
    return inMemoryCoupons[idx];
  }
  return null;
}

async function deleteCoupon(couponId) {
  await ensureTable();
  const id = Number(couponId);
  try {
    await db.query('DELETE FROM Coupons WHERE CouponId = @id', { id });
  } catch (err) {
    console.warn('[COUPONS] Delete error in DB:', err.message);
  }
  inMemoryCoupons = inMemoryCoupons.filter(c => c.couponId !== id && c.id !== id);
  return { success: true };
}

/**
 * XÁC THỰC VÀ ÁP DỤNG MÃ GIẢM GIÁ
 * Chỉ nhận mã do Admin tạo HOẶC mã đặc quyền VIP theo cấp bậc hội viên!
 */
async function validateAndApplyCoupon(rawCode, subtotal = 0, user = null, context = {}, options = {}) {
  const qFn = typeof options?.qFn === 'function' ? options.qFn : db.query;
  const lockForUpdate = Boolean(options?.lockForUpdate);
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) {
    return { valid: false, message: 'Vui lòng nhập mã ưu đãi!' };
  }

  // 1. KIỂM TRA MÃ VIP ĐẶC QUYỀN (Bắt buộc đã đăng nhập JWT có UserId hợp lệ — chặn khách vãng lai dùng ké SĐT/Email người khác)
  if (VIP_TIER_COUPONS[code]) {
    let vipCfg = VIP_TIER_COUPONS[code];
    const authenticatedUid = user ? Number(user.userId || user.id || user.UserId || 0) : 0;

    if (!authenticatedUid) {
      return {
        valid: false,
        message: `Mã "${code}" là đặc quyền của ${vipCfg.tierName}. Vui lòng ĐĂNG NHẬP tài khoản để sử dụng!`
      };
    }

    // Tính cấp VIP hiện tại của người dùng dựa trên tổng tích lũy tiền hàng các đơn đã nhận (DELIVERED, trừ phí ship)
    let spent = Math.max(0, Number(user.deliveredSpent || user.totalSpent || 0));
    const uid = Number(user.userId || user.id || user.UserId || 0) || 0;
    let uEmail = user.email ? String(user.email).trim().toLowerCase() : (context.email ? String(context.email).trim().toLowerCase() : '');
    let rawPhone = user.phone || user.Phone || context.phone || '';
    let cleanPhone = rawPhone ? String(rawPhone).replace(/[\s.\-()]/g, '') : '';

    if (uid > 0 && (!uEmail || !cleanPhone)) {
      try {
        const uRes = await db.query('SELECT Email, Phone FROM Users WHERE UserId = @uid LIMIT 1', { uid });
        if (uRes.recordset && uRes.recordset[0]) {
          if (!uEmail && (uRes.recordset[0].Email || uRes.recordset[0].email)) {
            uEmail = String(uRes.recordset[0].Email || uRes.recordset[0].email).trim().toLowerCase();
          }
          if (!cleanPhone && (uRes.recordset[0].Phone || uRes.recordset[0].phone)) {
            cleanPhone = String(uRes.recordset[0].Phone || uRes.recordset[0].phone).replace(/[\s.\-()]/g, '');
          }
        }
      } catch (_) {}
    }

    if (uid > 0 || uEmail || cleanPhone) {
      try {
        const dbSpentRes = await db.query(`
          SELECT COALESCE(SUM(
            CASE WHEN UPPER(Status) = 'DELIVERED'
                 THEN GREATEST(0, COALESCE(Total, 0) - COALESCE(ShippingFee, 0))
                 ELSE 0
            END
          ), 0) AS total_spent
          FROM Orders
          WHERE UPPER(Status) = 'DELIVERED'
            AND (
              (UserId = @uid AND @uid > 0)
              OR (
                (UserId IS NULL OR UserId = 0)
                AND (
                  (@uEmail <> '' AND Email IS NOT NULL AND LOWER(TRIM(Email)) = @uEmail)
                  OR (@cleanPhone <> '' AND Phone IS NOT NULL AND REGEXP_REPLACE(Phone, '[\\s.\\-()]', '', 'g') = @cleanPhone)
                )
              )
            )
        `, { uid, uEmail: uEmail || '', cleanPhone: cleanPhone || '' });
        if (dbSpentRes.recordset && dbSpentRes.recordset.length > 0) {
          spent = Math.max(0, Number(dbSpentRes.recordset[0].total_spent || 0));
        }
      } catch (_) {}
    }

    let userLevel = 1;
    if (spent > 5000000) userLevel = 5;
    else if (spent > 1000000) userLevel = 4;
    else if (spent > 500000) userLevel = 3;
    else if (spent > 200000) userLevel = 2;

    let appliedCode = code;
    let downgradeNote = '';
    if (userLevel < vipCfg.requiredLevel) {
      if (userLevel >= 2) {
        appliedCode = `VIP${userLevel}`;
        const curTierCfg = VIP_TIER_COUPONS[appliedCode];
        downgradeNote = ` (Hệ thống đã tự động áp dụng mã ${appliedCode} phù hợp với ${curTierCfg.tierName} của bạn)`;
        vipCfg = curTierCfg;
      } else {
        return {
          valid: false,
          message: `🔒 Mã "${code}" chỉ dành riêng cho thành viên ${vipCfg.tierName} trở lên. Cấp hiện tại của bạn là Hạng Đồng (Đã tích lũy: ${new Intl.NumberFormat('vi-VN').format(spent)}đ). Hãy mua thêm để thăng hạng!`
        };
      }
    }

    if (vipCfg.discountPercent === 0) {
      return {
        valid: false,
        message: 'Hội viên Hạng Đồng đang ở cấp khởi đầu. Khi tích lũy từ 200.000đ bạn sẽ lên Hạng Bạc và nhận mã giảm 2%!'
      };
    }

    let discount = Math.round(subtotal * (vipCfg.discountPercent / 100));
    if (vipCfg.maxDiscount && discount > vipCfg.maxDiscount) {
      discount = vipCfg.maxDiscount;
    }

    return {
      valid: true,
      code: appliedCode,
      isVip: true,
      discount,
      discountType: 'percent',
      discountValue: vipCfg.discountPercent,
      maxDiscount: vipCfg.maxDiscount,
      minOrderAmount: 0,
      description: `${vipCfg.tierName}: Giảm ${vipCfg.discountPercent}% (-${new Intl.NumberFormat('vi-VN').format(discount)}đ)${downgradeNote}`
    };
  }

  // 2. KIỂM TRA MÃ DO ADMIN TẠO (Khóa hàng FOR UPDATE nếu đang nằm trong transaction tạo đơn để chống Race Condition)
  let coupon = null;
  if (lockForUpdate && qFn) {
    await ensureTable();
    const lockedRes = await qFn('SELECT * FROM Coupons WHERE UPPER(Code) = @code FOR UPDATE', { code });
    if (lockedRes.recordset && lockedRes.recordset.length > 0) {
      coupon = normalizeCouponRow(lockedRes.recordset[0]);
    }
  } else {
    coupon = await getCouponByCode(code);
  }
  if (!coupon || coupon.isVipCoupon) {
    return {
      valid: false,
      message: `Mã giảm giá "${code}" không tồn tại hoặc đã bị hủy! Hệ thống chỉ áp dụng mã do Admin phát hành hoặc mã đặc quyền VIP.`
    };
  }

  // Nếu mã là voucher cá nhân đổi từ điểm tích lũy -> khóa đúng tài khoản sở hữu
  if (coupon.ownerUserId) {
    const callerUid = user ? Number(user.userId || user.id || user.UserId || 0) : 0;
    if (!callerUid || callerUid !== Number(coupon.ownerUserId)) {
      return {
        valid: false,
        message: `Mã ưu đãi "${code}" là voucher đổi điểm cá nhân, chỉ tài khoản sở hữu mới có thể áp dụng!`
      };
    }
  }

  if (!coupon.isActive) {
    return { valid: false, message: `Mã giảm giá "${code}" hiện đang tạm ngừng áp dụng.` };
  }

  if (coupon.endDate) {
    const exp = new Date(coupon.endDate + 'T23:59:59');
    if (Date.now() > exp.getTime()) {
      return { valid: false, message: `Mã giảm giá "${code}" đã hết hạn sử dụng (${coupon.endDate}).` };
    }
  }

  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
    return { valid: false, message: `Mã giảm giá "${code}" đã hết lượt sử dụng theo chương trình khuyến mãi.` };
  }

  // Kiểm tra khách hàng đã từng dùng mã này chưa (Mỗi khách hàng / số điện thoại / tài khoản chỉ áp dụng 1 lần)
  const uid = user ? (user.userId || user.id) : null;
  const phone = context?.phone || user?.phone || null;
  const email = context?.email || user?.email || null;

  if (uid || phone || email) {
    try {
      const checkRes = await qFn(`
        SELECT u.usage_id, u.order_code
        FROM coupon_usages u
        LEFT JOIN Orders o ON o.OrderCode = u.order_code
        WHERE UPPER(u.code) = @code
          AND (o.Status IS NULL OR o.Status != 'CANCELLED')
          AND (
            (@uid::INT IS NOT NULL AND u.user_id = @uid) OR
            (@phone::TEXT IS NOT NULL AND u.phone = @phone) OR
            (@email::TEXT IS NOT NULL AND u.email = @email)
          )
        LIMIT 1
      `, {
        code,
        uid: uid ? parseInt(uid, 10) : null,
        phone: phone ? String(phone).trim() : null,
        email: email ? String(email).trim().toLowerCase() : null
      });

      if (checkRes.recordset && checkRes.recordset.length > 0) {
        return {
          valid: false,
          message: `Bạn đã sử dụng mã "${code}" cho đơn #${checkRes.recordset[0].order_code || ''}. Mỗi khách hàng chỉ được áp dụng mã này 1 lần duy nhất!`
        };
      }
    } catch (e) {
      console.warn('[Coupon] Check user usage history warning:', e.message);
    }
  }

  if (coupon.minOrderAmount > 0 && subtotal < coupon.minOrderAmount) {
    return {
      valid: false,
      message: `Đơn hàng chưa đạt giá trị tối thiểu ${new Intl.NumberFormat('vi-VN').format(coupon.minOrderAmount)}đ để áp dụng mã "${code}".`
    };
  }

  let discount = 0;
  if (coupon.discountType === 'percent') {
    const pct = Math.min(10, Math.max(1, coupon.discountValue)); // Tối đa 10%
    discount = Math.round(subtotal * (pct / 100));
    if (coupon.maxDiscount && discount > coupon.maxDiscount) {
      discount = coupon.maxDiscount;
    }
  } else {
    discount = Math.min(subtotal, coupon.discountValue);
  }

  return {
    valid: true,
    code: coupon.code,
    isVip: false,
    discount,
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
    minOrderAmount: coupon.minOrderAmount,
    maxDiscount: coupon.maxDiscount,
    description: coupon.description || `Giảm ngay ${new Intl.NumberFormat('vi-VN').format(discount)}đ`
  };
}

async function recordCouponUsage(rawCode, orderId, orderCode, authUser = null, phone = null, email = null, qFn = null) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code || VIP_TIER_COUPONS[code]) return;
  const runQuery = typeof qFn === 'function' ? qFn : db.query;

  // 1. Cập nhật nguyên tử có điều kiện UsedCount < UsageLimit (chặn tuyệt đối Race Condition vượt hạn mức)
  const updRes = await runQuery(`
    UPDATE Coupons
    SET UsedCount = COALESCE(UsedCount, 0) + 1
    WHERE UPPER(Code) = @code
      AND COALESCE(IsActive, TRUE) = TRUE
      AND (COALESCE(UsageLimit, 0) <= 0 OR COALESCE(UsedCount, 0) < UsageLimit)
    RETURNING CouponId
  `, { code });

  if (!updRes.recordset || updRes.recordset.length === 0) {
    const err = new Error(`Mã giảm giá "${code}" đã hết lượt sử dụng hoặc đã bị tạm ngừng!`);
    err.status = 409;
    throw err;
  }

  const cid = Number(updRes.recordset[0].CouponId ?? updRes.recordset[0].couponid ?? 0) || null;
  const uid = authUser ? (authUser.userId || authUser.id) : null;

  // 2. Ghi nhật ký vào coupon_usages để khóa không cho cùng 1 user/phone/email dùng lại
  await runQuery(`
    INSERT INTO coupon_usages (coupon_id, code, order_id, order_code, user_id, phone, email)
    VALUES (@cid, @code, @oid, @ocode, @uid, @phone, @email)
  `, {
    cid,
    code,
    oid: orderId || null,
    ocode: orderCode || null,
    uid: uid || null,
    phone: phone ? String(phone).trim() : null,
    email: email ? String(email).trim().toLowerCase() : null
  });

  const mem = inMemoryCoupons.find(c => c.code.toUpperCase() === code);
  if (mem) mem.usedCount = (mem.usedCount || 0) + 1;
}

async function restoreCouponUsage(orderCode, qFn = null) {
  if (!orderCode) return;
  const runQuery = typeof qFn === 'function' ? qFn : db.query;
  try {
    const res = await runQuery(`
      SELECT code FROM coupon_usages WHERE order_code = @ocode LIMIT 1
    `, { ocode: orderCode });
    if (res.recordset && res.recordset.length > 0) {
      const code = res.recordset[0].code.toUpperCase();
      await runQuery(`
        UPDATE Coupons SET UsedCount = GREATEST(0, COALESCE(UsedCount, 0) - 1) WHERE UPPER(Code) = @code
      `, { code });
      await runQuery(`
        DELETE FROM coupon_usages WHERE order_code = @ocode
      `, { ocode: orderCode });
      const mem = inMemoryCoupons.find(c => c.code.toUpperCase() === code);
      if (mem && mem.usedCount > 0) mem.usedCount--;
    }
  } catch (err) {
    console.warn('[Coupon] restoreCouponUsage error:', err.message);
  }
}

module.exports = {
  VIP_TIER_COUPONS,
  listAdminCoupons,
  getCouponByCode,
  createCoupon,
  updateCoupon,
  deleteCoupon,
  validateAndApplyCoupon,
  recordCouponUsage,
  restoreCouponUsage
};
