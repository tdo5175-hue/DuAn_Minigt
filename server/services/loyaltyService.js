/**
 * LOYALTY SERVICE — HỆ THỐNG ĐIỂM TÍCH LŨY, NHIỆM VỤ CHỐNG GIAN LẬN & ĐỔI QUÀ THẬT
 * - Toàn bộ biến động điểm chạy trong transaction PostgreSQL với FOR UPDATE
 * - Tuyệt đối không dùng Promise.all bên trong cùng 1 transaction node-postgres
 */
const crypto = require('crypto');
const db = require('../config/db');
const { badRequest, notFound, conflict } = require('../utils/http');

const DEFAULT_LOYALTY_CONFIG = {
  daily_login_points: 5,
  daily_browse_15s_points: 5,
  welcome_first_login_points: 20,
  order_placed_points: 10,
  order_delivered_points: 30
};

const SYSTEM_CODE_BY_TYPE = {
  first_login: 'WELCOME_FIRST_LOGIN',
  daily_login: 'DAILY_LOGIN',
  daily_browse_15s: 'DAILY_BROWSE_15S',
  order_placed: 'ORDER_PLACED',
  order_delivered: 'ORDER_DELIVERED'
};

const CONFIG_KEY_BY_MISSION_CODE = {
  WELCOME_FIRST_LOGIN: 'welcome_first_login_points',
  DAILY_LOGIN: 'daily_login_points',
  DAILY_BROWSE_15S: 'daily_browse_15s_points',
  ORDER_PLACED: 'order_placed_points',
  ORDER_DELIVERED: 'order_delivered_points'
};

function getVnDateKey(date = new Date()) {
  const vnMs = date.getTime() + 7 * 3600 * 1000;
  return new Date(vnMs).toISOString().slice(0, 10);
}

function parseVnTimestamp(val, isEndOfDay = false) {
  if (val === undefined) return undefined;
  if (val === null || String(val).trim() === '') return null;
  const s = String(val).trim();
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(s)
    ? `${s}T${isEndOfDay ? '23:59:59.999' : '00:00:00.000'}+07:00`
    : s;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) {
    throw badRequest(`Định dạng thời gian không hợp lệ: "${s}"`);
  }
  return d;
}

function sanitizeConfig(raw = {}, fallback = DEFAULT_LOYALTY_CONFIG) {
  const numOr = (val, fb) => {
    const n = parseInt(val, 10);
    return Number.isFinite(n) && n >= 0 && n <= 100000 ? n : fb;
  };
  return {
    daily_login_points: numOr(raw.daily_login_points, fallback.daily_login_points),
    daily_browse_15s_points: numOr(raw.daily_browse_15s_points, fallback.daily_browse_15s_points),
    welcome_first_login_points: numOr(raw.welcome_first_login_points, fallback.welcome_first_login_points),
    order_placed_points: numOr(raw.order_placed_points, fallback.order_placed_points),
    order_delivered_points: numOr(raw.order_delivered_points, fallback.order_delivered_points)
  };
}

async function getConfig(q = db.query) {
  try {
    const res = await q("SELECT SettingValue FROM Settings WHERE SettingKey = 'loyalty_config' LIMIT 1");
    if (res.recordset && res.recordset[0]) {
      const parsed = JSON.parse(res.recordset[0].SettingValue ?? res.recordset[0].settingvalue ?? '{}');
      return sanitizeConfig(parsed, DEFAULT_LOYALTY_CONFIG);
    }
  } catch (_) {}
  return { ...DEFAULT_LOYALTY_CONFIG };
}

async function updateConfig(partial = {}) {
  const updated = await db.withTransaction(async (q) => {
    const current = await getConfig(q);
    const nextCfg = sanitizeConfig({ ...current, ...(partial || {}) }, current);

    await q(`
      INSERT INTO Settings (SettingKey, SettingValue, UpdatedAt)
      VALUES ('loyalty_config', @val, NOW())
      ON CONFLICT (SettingKey) DO UPDATE
      SET SettingValue = EXCLUDED.SettingValue, UpdatedAt = NOW()
    `, { val: JSON.stringify(nextCfg) });

    for (const [missionCode, cfgKey] of Object.entries(CONFIG_KEY_BY_MISSION_CODE)) {
      await q(`
        UPDATE loyalty_missions
        SET points_reward = @pts, updated_at = NOW()
        WHERE code = @code
      `, { pts: nextCfg[cfgKey], code: missionCode });
    }

    return nextCfg;
  });
  return updated;
}

function getEffectiveMissionPoints(mission, config) {
  const cfgKey = CONFIG_KEY_BY_MISSION_CODE[String(mission.code || '').toUpperCase()];
  if (cfgKey && config[cfgKey] !== undefined) {
    return Number(config[cfgKey]);
  }
  return Math.max(0, Number(mission.points_reward || 0));
}

function isWithinMissionWindow(mission, nowMs = Date.now()) {
  if (!mission || !mission.is_active) return false;
  if (mission.start_at && new Date(mission.start_at).getTime() > nowMs) return false;
  if (mission.end_at && new Date(mission.end_at).getTime() < nowMs) return false;
  return true;
}

function mapMission(m, config = DEFAULT_LOYALTY_CONFIG) {
  return {
    id: Number(m.id),
    code: String(m.code || '').toUpperCase(),
    title: m.title || '',
    description: m.description || '',
    mission_type: m.mission_type || 'custom',
    points_reward: getEffectiveMissionPoints(m, config),
    start_at: m.start_at || null,
    end_at: m.end_at || null,
    max_claims_per_user: m.max_claims_per_user != null ? Number(m.max_claims_per_user) : null,
    is_system: Boolean(m.is_system),
    is_active: Boolean(m.is_active),
    created_at: m.created_at || null,
    updated_at: m.updated_at || null
  };
}

function mapReward(r) {
  return {
    id: Number(r.id),
    title: r.title || '',
    description: r.description || '',
    reward_type: r.reward_type,
    points_cost: Number(r.points_cost || 0),
    discount_type: r.discount_type || 'amount',
    discount_value: Number(r.discount_value || 0),
    min_order_amount: Number(r.min_order_amount || 0),
    max_discount: r.max_discount != null ? Number(r.max_discount) : null,
    valid_days: r.valid_days != null ? Number(r.valid_days) : 30,
    product_id: r.product_id != null ? Number(r.product_id) : null,
    product_name: r.product_name || null,
    product_sku: r.product_sku || null,
    product_stock_box: r.product_stock_box != null ? Number(r.product_stock_box) : null,
    product_stock_card: r.product_stock_card != null ? Number(r.product_stock_card) : null,
    pack_type: r.pack_type || 'box',
    stock_limit: r.stock_limit != null ? Number(r.stock_limit) : null,
    redeemed_count: Number(r.redeemed_count || 0),
    image_url: r.image_url || r.product_image_url || null,
    is_active: Boolean(r.is_active),
    created_at: r.created_at || null,
    updated_at: r.updated_at || null
  };
}

async function applyPointDeltaInTx(q, { userId, deltaPoints, type, referenceId = null, note = '', disallowNegative = false }) {
  const uid = Number(userId);
  if (!Number.isInteger(uid) || uid <= 0) {
    throw badRequest('Tài khoản không hợp lệ để cập nhật điểm');
  }

  const uRes = await q('SELECT UserId, COALESCE(loyalty_points, 0)::int AS loyalty_points FROM Users WHERE UserId = @uid FOR UPDATE', { uid });
  if (!uRes.recordset || uRes.recordset.length === 0) {
    throw notFound('Không tìm thấy tài khoản hội viên');
  }

  const currentPts = Math.max(0, Number(uRes.recordset[0].loyalty_points || 0));
  const rawNext = currentPts + Number(deltaPoints || 0);
  if (disallowNegative && rawNext < 0) {
    throw badRequest(`Số dư điểm không đủ (hiện có ${currentPts} điểm)`);
  }

  const nextBalance = Math.max(0, rawNext);
  const actualDelta = nextBalance - currentPts;

  await q('UPDATE Users SET loyalty_points = @bal WHERE UserId = @uid', { bal: nextBalance, uid });
  const txRes = await q(`
    INSERT INTO loyalty_transactions (user_id, delta_points, balance_after, type, reference_id, note, created_at)
    VALUES (@uid, @delta, @bal, @type, @refId, @note, NOW())
    RETURNING *
  `, {
    uid,
    delta: actualDelta,
    bal: nextBalance,
    type: String(type || 'SYSTEM').slice(0, 50),
    refId: referenceId != null ? String(referenceId).slice(0, 100) : null,
    note: String(note || '').slice(0, 500)
  });

  return {
    previous_balance: currentPts,
    delta_points: actualDelta,
    balance_after: nextBalance,
    transaction: txRes.recordset?.[0] || null
  };
}

let legacySampleMissionsDisabled = false;
async function deactivateLegacySampleMissions(qFn = db.query) {
  if (legacySampleMissionsDisabled) return;
  try {
    await qFn(`
      UPDATE loyalty_missions
      SET is_active = FALSE, updated_at = NOW()
      WHERE is_system = FALSE
        AND is_active = TRUE
        AND (title ILIKE '%Đinh Mùi%' OR UPPER(code) LIKE 'TEST_%')
    `);
    legacySampleMissionsDisabled = true;
  } catch (_) {}
}

async function getUserOverview(userId) {
  await ensureRedemptionCols();
  await deactivateLegacySampleMissions();
  const uid = Number(userId);
  const [userRes, cfg, missionsRes, claimsRes, rewardsRes, txRes, redemptionsRes] = await Promise.all([
    db.query('SELECT UserId, COALESCE(loyalty_points, 0)::int AS loyalty_points FROM Users WHERE UserId = @uid LIMIT 1', { uid }),
    getConfig(),
    db.query('SELECT * FROM loyalty_missions ORDER BY is_system DESC, id ASC'),
    db.query('SELECT mission_code, period_key, points_awarded, created_at FROM loyalty_mission_claims WHERE user_id = @uid', { uid }),
    db.query(`
      SELECT r.*,
             p.Name AS product_name,
             p.SKU AS product_sku,
             p.StockBox AS product_stock_box,
             p.StockCard AS product_stock_card,
             p.ImageUrl AS product_image_url
      FROM loyalty_rewards r
      LEFT JOIN Products p ON p.ProductId = r.product_id
      WHERE r.is_active = TRUE
      ORDER BY r.points_cost ASC, r.id DESC
    `),
    db.query('SELECT * FROM loyalty_transactions WHERE user_id = @uid ORDER BY id DESC LIMIT 30', { uid }),
    db.query('SELECT * FROM loyalty_redemptions WHERE user_id = @uid ORDER BY id DESC LIMIT 20', { uid })
  ]);

  if (!userRes.recordset || userRes.recordset.length === 0) {
    throw notFound('Không tìm thấy tài khoản hội viên');
  }

  const points = Math.max(0, Number(userRes.recordset[0].loyalty_points || 0));
  const todayKey = getVnDateKey();
  const claims = claimsRes.recordset || [];
  const nowMs = Date.now();

  const missions = (missionsRes.recordset || [])
    .filter((m) => isWithinMissionWindow(m, nowMs))
    .map((m) => {
      const base = mapMission(m, cfg);
      const myClaims = claims.filter((c) => String(c.mission_code).toUpperCase() === base.code);
      let claimed = false;
      let claimable = false;

      if (base.mission_type === 'first_login') {
        claimed = myClaims.some((c) => c.period_key === 'ONCE');
        claimable = !claimed && base.points_reward > 0;
      } else if (base.mission_type === 'daily_login' || base.mission_type === 'daily_browse_15s') {
        claimed = myClaims.some((c) => c.period_key === todayKey);
        claimable = !claimed && base.points_reward > 0;
      } else if (base.mission_type === 'order_placed' || base.mission_type === 'order_delivered') {
        claimed = false;
        claimable = false;
      } else {
        const maxClaims = base.max_claims_per_user != null ? Math.max(1, base.max_claims_per_user) : 1;
        claimed = myClaims.length >= maxClaims;
        claimable = !claimed && base.points_reward > 0;
      }

      return {
        ...base,
        claimed,
        claimable,
        claims_count: myClaims.length
      };
    });

  const rewards = (rewardsRes.recordset || []).map((r) => {
    const mapped = mapReward(r);
    const outOfQuota = mapped.stock_limit !== null && mapped.redeemed_count >= mapped.stock_limit;
    const missingProduct = mapped.reward_type === 'product' && !mapped.product_id;
    return {
      ...mapped,
      out_of_stock: outOfQuota || missingProduct,
      can_redeem: !outOfQuota && !missingProduct && points >= mapped.points_cost
    };
  });

  return {
    points,
    vn_date: todayKey,
    config: cfg,
    missions,
    rewards,
    recent_transactions: txRes.recordset || [],
    redemptions: redemptionsRes.recordset || []
  };
}

async function claimMission(userId, missionIdentifier) {
  const rawIdent = String(missionIdentifier || '').trim();
  if (!rawIdent) {
    throw badRequest('Vui lòng chọn nhiệm vụ muốn nhận điểm (mission_code hoặc mission_type)');
  }
  const upperCode = SYSTEM_CODE_BY_TYPE[rawIdent.toLowerCase()] || rawIdent.toUpperCase();

  return db.withTransaction(async (q) => {
    const uRes = await q('SELECT UserId, COALESCE(loyalty_points, 0)::int AS loyalty_points FROM Users WHERE UserId = @uid FOR UPDATE', { uid: Number(userId) });
    if (!uRes.recordset || uRes.recordset.length === 0) {
      throw notFound('Không tìm thấy tài khoản hội viên');
    }

    const mRes = await q('SELECT * FROM loyalty_missions WHERE UPPER(code) = @code LIMIT 1', { code: upperCode });
    if (!mRes.recordset || mRes.recordset.length === 0) {
      throw notFound(`Không tìm thấy nhiệm vụ "${upperCode}"`);
    }
    const mission = mRes.recordset[0];
    if (!isWithinMissionWindow(mission, Date.now())) {
      throw badRequest('Nhiệm vụ hiện đang tắt hoặc đã hết thời gian áp dụng');
    }

    const mtype = String(mission.mission_type || '').toLowerCase();
    if (mtype === 'order_placed' || mtype === 'order_delivered') {
      throw badRequest('Điểm mua hàng và hoàn tất đơn được hệ thống cộng tự động theo trạng thái đơn, không thể nhận thủ công');
    }

    const cfg = await getConfig(q);
    const pts = getEffectiveMissionPoints(mission, cfg);
    if (pts <= 0) {
      throw badRequest('Mức điểm thưởng của nhiệm vụ hiện đang bằng 0');
    }

    let periodKey;
    if (mtype === 'first_login') {
      periodKey = 'ONCE';
    } else if (mtype === 'daily_login' || mtype === 'daily_browse_15s') {
      periodKey = getVnDateKey();
    } else {
      const maxClaims = mission.max_claims_per_user != null ? Math.max(1, Number(mission.max_claims_per_user)) : 1;
      const existingClaims = await q(
        'SELECT COUNT(*)::int AS cnt FROM loyalty_mission_claims WHERE user_id = @uid AND mission_code = @code',
        { uid: Number(userId), code: mission.code }
      );
      const curCnt = Number(existingClaims.recordset?.[0]?.cnt || 0);
      if (curCnt >= maxClaims) {
        throw conflict('Bạn đã đạt giới hạn số lần nhận thưởng cho nhiệm vụ sự kiện này');
      }
      periodKey = maxClaims === 1 ? `EVENT_${mission.id}` : `EVENT_${mission.id}_${curCnt + 1}`;
    }

    const claimIns = await q(`
      INSERT INTO loyalty_mission_claims (user_id, mission_code, period_key, points_awarded, created_at)
      VALUES (@uid, @code, @pkey, @pts, NOW())
      ON CONFLICT (user_id, mission_code, period_key) DO NOTHING
      RETURNING *
    `, { uid: Number(userId), code: mission.code, pkey: periodKey, pts });

    if (!claimIns.recordset || claimIns.recordset.length === 0) {
      throw conflict('Bạn đã nhận thưởng nhiệm vụ này trong kỳ hiện tại rồi!');
    }

    const ledger = await applyPointDeltaInTx(q, {
      userId,
      deltaPoints: pts,
      type: 'MISSION_CLAIM',
      referenceId: `${mission.code}:${periodKey}`,
      note: `Hoàn thành nhiệm vụ: ${mission.title}`
    });

    return {
      mission: mapMission(mission, cfg),
      period_key: periodKey,
      points_awarded: pts,
      points_balance: ledger.balance_after,
      transaction: ledger.transaction
    };
  });
}

async function awardOrderPlacedPointsInTx(q, { userId, orderId, orderCode, isRedemptionOrder = false } = {}) {
  const uid = Number(userId || 0);
  const oid = Number(orderId || 0);
  if (!uid || !oid || isRedemptionOrder) return null;

  const mRes = await q("SELECT * FROM loyalty_missions WHERE code = 'ORDER_PLACED' LIMIT 1");
  const mission = mRes.recordset?.[0];
  if (mission && !isWithinMissionWindow(mission, Date.now())) return null;

  const cfg = await getConfig(q);
  const pts = Math.max(0, Number(cfg.order_placed_points || 0));
  if (pts <= 0) return null;

  const pkey = `ORDER_${oid}`;
  const claimIns = await q(`
    INSERT INTO loyalty_mission_claims (user_id, mission_code, period_key, points_awarded, created_at)
    VALUES (@uid, 'ORDER_PLACED', @pkey, @pts, NOW())
    ON CONFLICT (user_id, mission_code, period_key) DO NOTHING
    RETURNING id
  `, { uid, pkey, pts });

  if (!claimIns.recordset || claimIns.recordset.length === 0) return null;

  return applyPointDeltaInTx(q, {
    userId: uid,
    deltaPoints: pts,
    type: 'ORDER_PLACED_REWARD',
    referenceId: String(oid),
    note: `Thưởng đặt đơn hàng #${orderCode || oid}`
  });
}

async function clawbackOrderPointsOnCancelInTx(q, { userId, orderId, orderCode } = {}) {
  const uid = Number(userId || 0);
  const oid = Number(orderId || 0);
  if (!uid || !oid) return null;

  const refStr = String(oid);
  const alreadyClawed = await q(`
    SELECT id FROM loyalty_transactions
    WHERE user_id = @uid AND reference_id = @refId AND type = 'ORDER_CANCEL_CLAWBACK'
    LIMIT 1
  `, { uid, refId: refStr });
  if (alreadyClawed.recordset && alreadyClawed.recordset.length > 0) return null;

  const awardedRes = await q(`
    SELECT COALESCE(SUM(CASE WHEN delta_points > 0 THEN delta_points ELSE 0 END), 0)::int AS awarded_pts
    FROM loyalty_transactions
    WHERE user_id = @uid
      AND reference_id = @refId
      AND type IN ('ORDER_PLACED_REWARD', 'ORDER_DELIVERED_REWARD')
  `, { uid, refId: refStr });

  const awardedPts = Number(awardedRes.recordset?.[0]?.awarded_pts || 0);
  if (awardedPts <= 0) return null;

  return applyPointDeltaInTx(q, {
    userId: uid,
    deltaPoints: -awardedPts,
    type: 'ORDER_CANCEL_CLAWBACK',
    referenceId: refStr,
    note: `Thu hồi ${awardedPts} điểm thưởng do hủy đơn #${orderCode || oid}`,
    disallowNegative: false
  });
}

async function awardOrderDeliveredPointsInTx(q, { userId, orderId, orderCode, isRedemptionOrder = false } = {}) {
  const uid = Number(userId || 0);
  const oid = Number(orderId || 0);
  if (!uid || !oid || isRedemptionOrder) return null;

  const mRes = await q("SELECT * FROM loyalty_missions WHERE code = 'ORDER_DELIVERED' LIMIT 1");
  const mission = mRes.recordset?.[0];
  if (mission && !isWithinMissionWindow(mission, Date.now())) return null;

  const cfg = await getConfig(q);
  const pts = Math.max(0, Number(cfg.order_delivered_points || 0));
  if (pts <= 0) return null;

  const pkey = `ORDER_${oid}`;
  const claimIns = await q(`
    INSERT INTO loyalty_mission_claims (user_id, mission_code, period_key, points_awarded, created_at)
    VALUES (@uid, 'ORDER_DELIVERED', @pkey, @pts, NOW())
    ON CONFLICT (user_id, mission_code, period_key) DO NOTHING
    RETURNING id
  `, { uid, pkey, pts });

  if (!claimIns.recordset || claimIns.recordset.length === 0) return null;

  return applyPointDeltaInTx(q, {
    userId: uid,
    deltaPoints: pts,
    type: 'ORDER_DELIVERED_REWARD',
    referenceId: String(oid),
    note: `Thưởng hoàn tất nhận đơn #${orderCode || oid}`
  });
}

function generateVoucherCode() {
  return `PTS-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function generateGiftRedemptionCode() {
  return `GIFT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

let redemptionColsEnsured = false;
async function ensureRedemptionCols(qFn = db.query) {
  if (redemptionColsEnsured || !db.shouldRunRuntimeDdl()) return;
  try {
    await qFn(`
      ALTER TABLE loyalty_redemptions
        ADD COLUMN IF NOT EXISTS redemption_code VARCHAR(40) NULL,
        ADD COLUMN IF NOT EXISTS status VARCHAR(30) NOT NULL DEFAULT 'PENDING_CONTACT'
    `);
    redemptionColsEnsured = true;
  } catch (_) {}
}

async function redeemReward(userId, payload = {}) {
  const uid = Number(userId);
  const rewardId = parseInt(payload.reward_id ?? payload.rewardId, 10);
  if (!Number.isInteger(rewardId) || rewardId <= 0) {
    throw badRequest('reward_id không hợp lệ');
  }

  return db.withTransaction(async (q) => {
    await ensureRedemptionCols(q);
    const rRes = await q('SELECT * FROM loyalty_rewards WHERE id = @rid FOR UPDATE', { rid: rewardId });
    if (!rRes.recordset || rRes.recordset.length === 0) {
      throw notFound('Không tìm thấy phần quà đổi điểm');
    }
    const reward = rRes.recordset[0];
    if (!reward.is_active) {
      throw badRequest('Phần quà này hiện đang tạm ngừng áp dụng');
    }
    if (reward.stock_limit != null && Number(reward.redeemed_count || 0) >= Number(reward.stock_limit)) {
      throw conflict('Phần quà này đã hết lượt đổi');
    }

    const uRes = await q('SELECT * FROM Users WHERE UserId = @uid FOR UPDATE', { uid });
    if (!uRes.recordset || uRes.recordset.length === 0) {
      throw notFound('Không tìm thấy tài khoản hội viên');
    }
    const user = uRes.recordset[0];
    const cost = Math.max(1, Number(reward.points_cost || 0));
    const currentPts = Math.max(0, Number(user.loyalty_points || 0));
    if (currentPts < cost) {
      throw badRequest(`Bạn cần ${cost} điểm để đổi quà này (hiện có ${currentPts} điểm)`);
    }

    let couponCode = null;
    let redemptionCode = null;
    let redemptionStatus = 'COMPLETED';

    if (reward.reward_type === 'voucher') {
      couponCode = generateVoucherCode();
      const validDays = Math.max(1, Number(reward.valid_days || 30));
      const endDate = new Date(Date.now() + validDays * 86400000).toISOString().slice(0, 10);
      const discType = String(reward.discount_type || 'amount').toLowerCase() === 'percent' ? 'percent' : 'amount';
      const discVal = Math.max(0, Number(reward.discount_value || 0));
      const minOrd = Math.max(0, Number(reward.min_order_amount || 0));
      const maxDisc = reward.max_discount != null ? Math.max(0, Number(reward.max_discount)) : null;

      await q(`
        INSERT INTO Coupons
          (Code, Description, DiscountType, DiscountValue, MinOrderAmount, MaxDiscount, UsageLimit, UsedCount, IsActive, EndDate, owner_user_id)
        VALUES
          (@code, @desc, @dtype, @dval, @minOrd, @maxDisc, 1, 0, TRUE, @endDate, @uid)
      `, {
        code: couponCode,
        desc: `[Đổi điểm] ${reward.title}`,
        dtype: discType,
        dval: discVal,
        minOrd,
        maxDisc,
        endDate,
        uid
      });
    } else if (reward.reward_type === 'product') {
      const pid = Number(reward.product_id || 0);
      if (!pid) {
        throw badRequest('Phần quà mô hình chưa được gắn sản phẩm hợp lệ');
      }
      // Không tự trừ kho bán lẻ và không tự tạo đơn trong Orders; cấp mã đổi quà để khách liên hệ Admin / Zalo 0981903400
      redemptionCode = generateGiftRedemptionCode();
      redemptionStatus = 'PENDING_CONTACT';
    } else {
      throw badRequest('Loại phần quà không hợp lệ');
    }

    const ledger = await applyPointDeltaInTx(q, {
      userId: uid,
      deltaPoints: -cost,
      type: reward.reward_type === 'voucher' ? 'REDEEM_VOUCHER' : 'REDEEM_PRODUCT',
      referenceId: couponCode || redemptionCode || String(rewardId),
      note: `Đổi quà "${reward.title}" (-${cost} điểm)${redemptionCode ? ` • Mã: ${redemptionCode}` : ''}`,
      disallowNegative: true
    });

    await q(`
      UPDATE loyalty_rewards
      SET redeemed_count = redeemed_count + 1, updated_at = NOW()
      WHERE id = @rid
    `, { rid: rewardId });

    const redIns = await q(`
      INSERT INTO loyalty_redemptions
        (user_id, reward_id, reward_type, reward_title, points_spent, coupon_code, order_id, order_code, redemption_code, status, created_at)
      VALUES
        (@uid, @rid, @rtype, @rtitle, @spent, @couponCode, NULL, @ocode, @rcode, @status, NOW())
      RETURNING *
    `, {
      uid,
      rid: rewardId,
      rtype: reward.reward_type,
      rtitle: reward.title,
      spent: cost,
      couponCode,
      ocode: redemptionCode,
      rcode: redemptionCode,
      status: redemptionStatus
    });

    return {
      redemption: redIns.recordset?.[0] || null,
      reward_type: reward.reward_type,
      reward_title: reward.title,
      coupon_code: couponCode,
      redemption_code: redemptionCode,
      status: redemptionStatus,
      zalo_phone: '0981903400',
      points_spent: cost,
      points_balance: ledger.balance_after,
      balance_after: ledger.balance_after,
      message: reward.reward_type === 'product'
        ? 'Đổi mô hình thành công! Vui lòng liên hệ Admin hoặc Zalo 0981903400 (kèm mã đổi quà và tài khoản của bạn) để trao đổi và Admin tạo đơn riêng cho bạn.'
        : `Đổi Voucher thành công! Mã của bạn: ${couponCode}`
    };
  });
}

async function getAdminDashboard() {
  await ensureRedemptionCols();
  await deactivateLegacySampleMissions();
  const [cfg, topUsersRes, missionsRes, rewardsRes, redemptionsRes] = await Promise.all([
    getConfig(),
    db.query(`
      SELECT
        u.UserId AS user_id,
        u.FullName AS full_name,
        u.Email AS email,
        u.Phone AS phone,
        COALESCE(u.loyalty_points, 0)::int AS loyalty_points,
        u.last_active_at,
        COALESCE(ord.delivered_count, 0)::int AS delivered_orders
      FROM Users u
      LEFT JOIN (
        SELECT UserId, COUNT(*)::int AS delivered_count
        FROM Orders
        WHERE UPPER(COALESCE(Status, '')) = 'DELIVERED'
        GROUP BY UserId
      ) ord ON ord.UserId = u.UserId
      WHERE LOWER(COALESCE(u.Role, 'customer')) = 'customer'
      ORDER BY u.loyalty_points DESC, u.UserId ASC
      LIMIT 50
    `),
    db.query('SELECT * FROM loyalty_missions ORDER BY is_system DESC, id ASC'),
    db.query(`
      SELECT r.*,
             p.Name AS product_name,
             p.SKU AS product_sku,
             p.StockBox AS product_stock_box,
             p.StockCard AS product_stock_card,
             p.ImageUrl AS product_image_url
      FROM loyalty_rewards r
      LEFT JOIN Products p ON p.ProductId = r.product_id
      ORDER BY r.id DESC
    `),
    db.query(`
      SELECT lr.*,
             u.FullName AS full_name,
             u.Email AS email,
             u.Phone AS phone
      FROM loyalty_redemptions lr
      LEFT JOIN Users u ON u.UserId = lr.user_id
      ORDER BY lr.id DESC
      LIMIT 100
    `)
  ]);

  return {
    config: cfg,
    leaderboard: topUsersRes.recordset || [],
    missions: (missionsRes.recordset || []).map((m) => mapMission(m, cfg)),
    rewards: (rewardsRes.recordset || []).map(mapReward),
    redemptions: redemptionsRes.recordset || []
  };
}

async function createMission(payload = {}) {
  const rawCode = String(payload.code || `EVENT_${Date.now()}`).trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_').slice(0, 80);
  const title = String(payload.title || '').trim().slice(0, 200);
  const description = String(payload.description || '').trim().slice(0, 500);
  const missionType = String(payload.mission_type || 'seasonal_event').trim().toLowerCase().slice(0, 40);
  const pts = Math.max(1, parseInt(payload.points_reward, 10) || 10);
  const startAt = parseVnTimestamp(payload.start_at, false);
  const endAt = parseVnTimestamp(payload.end_at, true);
  const maxClaims = payload.max_claims_per_user != null ? Math.max(1, parseInt(payload.max_claims_per_user, 10) || 1) : 1;
  const isActive = payload.is_active !== undefined ? Boolean(payload.is_active) : true;

  if (!title) throw badRequest('Vui lòng nhập tiêu đề nhiệm vụ');
  if (startAt && endAt && endAt.getTime() < startAt.getTime()) {
    throw badRequest('Thời gian kết thúc nhiệm vụ phải sau thời gian bắt đầu');
  }

  try {
    const res = await db.query(`
      INSERT INTO loyalty_missions
        (code, title, description, mission_type, points_reward, start_at, end_at, max_claims_per_user, is_system, is_active, created_at, updated_at)
      VALUES
        (@code, @title, @desc, @mtype, @pts, @startAt, @endAt, @maxClaims, FALSE, @isActive, NOW(), NOW())
      RETURNING *
    `, {
      code: rawCode,
      title,
      desc: description,
      mtype: missionType,
      pts,
      startAt: startAt || null,
      endAt: endAt || null,
      maxClaims,
      isActive
    });
    const cfg = await getConfig();
    return mapMission(res.recordset[0], cfg);
  } catch (err) {
    if (err.message && err.message.toLowerCase().includes('unique')) {
      throw conflict(`Mã nhiệm vụ "${rawCode}" đã tồn tại`);
    }
    throw err;
  }
}

async function updateMission(id, payload = {}) {
  const mid = parseInt(id, 10);
  if (!Number.isInteger(mid) || mid <= 0) throw badRequest('ID nhiệm vụ không hợp lệ');
  const curRes = await db.query('SELECT * FROM loyalty_missions WHERE id = @id LIMIT 1', { id: mid });
  const existing = curRes.recordset?.[0];
  if (!existing) return null;

  const title = payload.title !== undefined ? String(payload.title || '').trim().slice(0, 200) : existing.title;
  const description = payload.description !== undefined ? String(payload.description || '').trim().slice(0, 500) : existing.description;
  const pts = payload.points_reward !== undefined ? Math.max(0, parseInt(payload.points_reward, 10) || 0) : existing.points_reward;
  const startAt = payload.start_at !== undefined ? parseVnTimestamp(payload.start_at, false) : existing.start_at;
  const endAt = payload.end_at !== undefined ? parseVnTimestamp(payload.end_at, true) : existing.end_at;
  const maxClaims = payload.max_claims_per_user !== undefined
    ? (payload.max_claims_per_user === null ? null : Math.max(1, parseInt(payload.max_claims_per_user, 10) || 1))
    : existing.max_claims_per_user;
  const isActive = payload.is_active !== undefined ? Boolean(payload.is_active) : Boolean(existing.is_active);

  if (!title) throw badRequest('Tiêu đề nhiệm vụ không được để trống');
  if (startAt && endAt && new Date(endAt).getTime() < new Date(startAt).getTime()) {
    throw badRequest('Thời gian kết thúc nhiệm vụ phải sau thời gian bắt đầu');
  }

  const res = await db.query(`
    UPDATE loyalty_missions
    SET title = @title,
        description = @desc,
        points_reward = @pts,
        start_at = @startAt,
        end_at = @endAt,
        max_claims_per_user = @maxClaims,
        is_active = @isActive,
        updated_at = NOW()
    WHERE id = @id
    RETURNING *
  `, { id: mid, title, desc: description, pts, startAt: startAt || null, endAt: endAt || null, maxClaims, isActive });

  // Đồng bộ nếu chỉnh trực tiếp nhiệm vụ hệ thống
  const cfgKey = CONFIG_KEY_BY_MISSION_CODE[String(existing.code || '').toUpperCase()];
  if (cfgKey && payload.points_reward !== undefined) {
    await updateConfig({ [cfgKey]: pts });
  }
  const cfg = await getConfig();
  return mapMission(res.recordset[0], cfg);
}

async function deleteMission(id) {
  const mid = parseInt(id, 10);
  if (!Number.isInteger(mid) || mid <= 0) throw badRequest('ID nhiệm vụ không hợp lệ');
  const curRes = await db.query('SELECT * FROM loyalty_missions WHERE id = @id LIMIT 1', { id: mid });
  const existing = curRes.recordset?.[0];
  if (!existing) return null;
  if (existing.is_system) {
    throw badRequest('Không thể xóa nhiệm vụ hệ thống cố định; bạn có thể tắt hoặc chỉnh về 0 điểm.');
  }
  const del = await db.query('DELETE FROM loyalty_missions WHERE id = @id RETURNING id, code, title', { id: mid });
  return del.recordset?.[0] || null;
}

async function createReward(payload = {}) {
  const title = String(payload.title || '').trim().slice(0, 200);
  const description = String(payload.description || '').trim().slice(0, 500);
  const rewardType = String(payload.reward_type || '').trim().toLowerCase();
  const pointsCost = parseInt(payload.points_cost, 10);
  if (!title) throw badRequest('Vui lòng nhập tên phần quà');
  if (!['voucher', 'product'].includes(rewardType)) throw badRequest('reward_type phải là voucher hoặc product');
  if (!Number.isInteger(pointsCost) || pointsCost <= 0) throw badRequest('points_cost phải lớn hơn 0');

  let productId = payload.product_id != null ? parseInt(payload.product_id, 10) : null;
  if (rewardType === 'product') {
    if (!Number.isInteger(productId) || productId <= 0) {
      throw badRequest('Phần quà loại mô hình bắt buộc chọn product_id hợp lệ');
    }
    const pChk = await db.query('SELECT ProductId FROM Products WHERE ProductId = @pid LIMIT 1', { pid: productId });
    if (!pChk.recordset || pChk.recordset.length === 0) {
      throw notFound('Sản phẩm gắn vào quà tặng không tồn tại');
    }
  } else {
    productId = null;
  }

  const res = await db.query(`
    INSERT INTO loyalty_rewards
      (title, description, reward_type, points_cost, discount_type, discount_value, min_order_amount, max_discount, valid_days, product_id, pack_type, stock_limit, image_url, is_active, created_at, updated_at)
    VALUES
      (@title, @desc, @rtype, @cost, @dtype, @dval, @minOrd, @maxDisc, @vdays, @pid, @pack, @slimit, @img, @active, NOW(), NOW())
    RETURNING *
  `, {
    title,
    desc: description,
    rtype: rewardType,
    cost: pointsCost,
    dtype: String(payload.discount_type || 'amount').toLowerCase() === 'percent' ? 'percent' : 'amount',
    dval: Number(payload.discount_value || 0),
    minOrd: Math.max(0, Number(payload.min_order_amount || 0)),
    maxDisc: payload.max_discount != null ? Math.max(0, Number(payload.max_discount)) : null,
    vdays: Math.max(1, parseInt(payload.valid_days, 10) || 30),
    pid: productId,
    pack: String(payload.pack_type || 'box').toLowerCase() === 'card' ? 'card' : 'box',
    slimit: payload.stock_limit != null ? Math.max(1, parseInt(payload.stock_limit, 10) || 1) : null,
    img: payload.image_url ? String(payload.image_url).trim().slice(0, 500) : null,
    active: payload.is_active !== undefined ? Boolean(payload.is_active) : true
  });
  return mapReward(res.recordset[0]);
}

async function updateReward(id, payload = {}) {
  const rid = parseInt(id, 10);
  if (!Number.isInteger(rid) || rid <= 0) throw badRequest('ID quà đổi không hợp lệ');
  const curRes = await db.query('SELECT * FROM loyalty_rewards WHERE id = @id LIMIT 1', { id: rid });
  const existing = curRes.recordset?.[0];
  if (!existing) return null;

  const title = payload.title !== undefined ? String(payload.title || '').trim().slice(0, 200) : existing.title;
  if (!title) throw badRequest('Tên phần quà không được để trống');

  const pointsCost = payload.points_cost !== undefined ? parseInt(payload.points_cost, 10) : existing.points_cost;
  if (!Number.isInteger(pointsCost) || pointsCost <= 0) throw badRequest('points_cost phải lớn hơn 0');

  const res = await db.query(`
    UPDATE loyalty_rewards
    SET title = @title,
        description = @desc,
        points_cost = @cost,
        discount_type = @dtype,
        discount_value = @dval,
        min_order_amount = @minOrd,
        max_discount = @maxDisc,
        valid_days = @vdays,
        product_id = @pid,
        pack_type = @pack,
        stock_limit = @slimit,
        image_url = @img,
        is_active = @active,
        updated_at = NOW()
    WHERE id = @id
    RETURNING *
  `, {
    id: rid,
    title,
    desc: payload.description !== undefined ? String(payload.description || '').trim().slice(0, 500) : existing.description,
    cost: pointsCost,
    dtype: payload.discount_type !== undefined ? String(payload.discount_type || 'amount').toLowerCase() : existing.discount_type,
    dval: payload.discount_value !== undefined ? Number(payload.discount_value || 0) : existing.discount_value,
    minOrd: payload.min_order_amount !== undefined ? Math.max(0, Number(payload.min_order_amount || 0)) : existing.min_order_amount,
    maxDisc: payload.max_discount !== undefined ? (payload.max_discount != null ? Number(payload.max_discount) : null) : existing.max_discount,
    vdays: payload.valid_days !== undefined ? Math.max(1, parseInt(payload.valid_days, 10) || 30) : existing.valid_days,
    pid: payload.product_id !== undefined ? (payload.product_id ? parseInt(payload.product_id, 10) : null) : existing.product_id,
    pack: payload.pack_type !== undefined ? (String(payload.pack_type).toLowerCase() === 'card' ? 'card' : 'box') : existing.pack_type,
    slimit: payload.stock_limit !== undefined ? (payload.stock_limit != null ? Math.max(1, parseInt(payload.stock_limit, 10) || 1) : null) : existing.stock_limit,
    img: payload.image_url !== undefined ? (payload.image_url ? String(payload.image_url).trim().slice(0, 500) : null) : existing.image_url,
    active: payload.is_active !== undefined ? Boolean(payload.is_active) : Boolean(existing.is_active)
  });

  return mapReward(res.recordset[0]);
}

async function deleteReward(id) {
  const rid = parseInt(id, 10);
  if (!Number.isInteger(rid) || rid <= 0) throw badRequest('ID quà đổi không hợp lệ');
  const del = await db.query('DELETE FROM loyalty_rewards WHERE id = @id RETURNING id, title', { id: rid });
  return del.recordset?.[0] || null;
}

async function adjustUserPoints({ targetUserId, deltaPoints, reason = '', adminEmail = '' } = {}) {
  const uid = parseInt(targetUserId, 10);
  const delta = parseInt(deltaPoints, 10);
  const cleanReason = String(reason || '').trim().slice(0, 400);
  if (!Number.isInteger(uid) || uid <= 0) throw badRequest('user_id không hợp lệ');
  if (!Number.isInteger(delta) || delta === 0) throw badRequest('delta_points phải là số nguyên khác 0');
  if (!cleanReason) throw badRequest('Vui lòng nhập lý do điều chỉnh điểm');

  return db.withTransaction(async (q) => {
    const ledger = await applyPointDeltaInTx(q, {
      userId: uid,
      deltaPoints: delta,
      type: 'ADMIN_ADJUSTMENT',
      referenceId: adminEmail || 'admin',
      note: `Admin điều chỉnh (${delta > 0 ? `+${delta}` : delta}đ): ${cleanReason}`,
      disallowNegative: delta < 0
    });
    return {
      user_id: uid,
      ...ledger
    };
  });
}

async function getUserTransactions(userId, limit = 50) {
  const uid = parseInt(userId, 10);
  if (!Number.isInteger(uid) || uid <= 0) throw badRequest('user_id không hợp lệ');
  const safeLimit = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));
  const [uRes, txRes] = await Promise.all([
    db.query('SELECT UserId AS user_id, FullName AS full_name, Email AS email, Phone AS phone, COALESCE(loyalty_points, 0)::int AS loyalty_points FROM Users WHERE UserId = @uid LIMIT 1', { uid }),
    db.query('SELECT * FROM loyalty_transactions WHERE user_id = @uid ORDER BY id DESC LIMIT @lim', { uid, lim: safeLimit })
  ]);
  if (!uRes.recordset || uRes.recordset.length === 0) throw notFound('Không tìm thấy tài khoản hội viên');
  return {
    user: uRes.recordset[0],
    transactions: txRes.recordset || []
  };
}

async function updateRedemptionStatus(redemptionId, nextStatus) {
  await ensureRedemptionCols();
  const rid = parseInt(redemptionId, 10);
  const clean = String(nextStatus || '').trim().toUpperCase();
  if (!Number.isInteger(rid) || rid <= 0) throw badRequest('ID lượt đổi quà không hợp lệ');
  if (!['PENDING_CONTACT', 'COMPLETED', 'CANCELLED'].includes(clean)) {
    throw badRequest('Trạng thái đổi quà phải là PENDING_CONTACT, COMPLETED hoặc CANCELLED');
  }
  const res = await db.query(
    'UPDATE loyalty_redemptions SET status = @st WHERE id = @rid RETURNING *',
    { st: clean, rid }
  );
  return res.recordset?.[0] || null;
}

module.exports = {
  DEFAULT_LOYALTY_CONFIG,
  getVnDateKey,
  getConfig,
  updateConfig,
  getUserOverview,
  claimMission,
  awardOrderPlacedPointsInTx,
  clawbackOrderPointsOnCancelInTx,
  awardOrderDeliveredPointsInTx,
  redeemReward,
  getAdminDashboard,
  getUserTransactions,
  updateRedemptionStatus,
  createMission,
  updateMission,
  deleteMission,
  createReward,
  updateReward,
  deleteReward,
  adjustUserPoints
};
