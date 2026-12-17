/**
 * MIGRATION 011: HỆ THỐNG ĐIỂM TÍCH LŨY & NHIỆM VỤ CHỐNG GIAN LẬN,
 * THEO DÕI HÀNH VI KHÁCH HÀNG NHẸ (SUPER ADMIN), TÙY CHỌN TẮT CHỦ ĐỀ & QUẢNG CÁO KHÔNG BẮT BUỘC TIÊU ĐỀ
 * - Idempotent 100%, không dùng Promise.all bên trong cùng 1 transaction node-postgres
 */
const db = require('../config/db');

const DEFAULT_LOYALTY_CONFIG = {
  daily_login_points: 5,
  daily_browse_15s_points: 5,
  welcome_first_login_points: 20,
  order_placed_points: 10,
  order_delivered_points: 30
};

const SYSTEM_MISSIONS = [
  {
    code: 'WELCOME_FIRST_LOGIN',
    title: 'Thưởng chào mừng hội viên mới',
    description: 'Nhận thưởng 1 lần duy nhất cho lần đăng nhập đầu tiên sau khi tạo tài khoản.',
    mission_type: 'first_login',
    points_reward: 20,
    max_claims_per_user: 1
  },
  {
    code: 'DAILY_LOGIN',
    title: 'Điểm danh đăng nhập hằng ngày',
    description: 'Đăng nhập mỗi ngày (theo giờ Việt Nam UTC+7) để nhận điểm tích lũy.',
    mission_type: 'daily_login',
    points_reward: 5,
    max_claims_per_user: 1
  },
  {
    code: 'DAILY_BROWSE_15S',
    title: 'Khám phá showroom 15 giây mỗi ngày',
    description: 'Ở lại xem mô hình xe trên Storefront tối thiểu 15 giây mỗi ngày.',
    mission_type: 'daily_browse_15s',
    points_reward: 5,
    max_claims_per_user: 1
  },
  {
    code: 'ORDER_PLACED',
    title: 'Đặt đơn hàng mới thành công',
    description: 'Tự động cộng điểm khi đặt đơn hợp lệ (tự thu hồi nếu hủy đơn).',
    mission_type: 'order_placed',
    points_reward: 10,
    max_claims_per_user: null
  },
  {
    code: 'ORDER_DELIVERED',
    title: 'Hoàn tất nhận đơn hàng thành công',
    description: 'Tự động cộng điểm thưởng khi đơn giao thành công (mỗi đơn tối đa 1 lần).',
    mission_type: 'order_delivered',
    points_reward: 30,
    max_claims_per_user: null
  }
];

async function migrate(closePool = true) {
  console.log('[Migration 011] Bắt đầu nâng cấp schema Loyalty, Behavior Tracking, User Prefs & Optional Ad Title...');

  await db.withTransaction(async (q) => {
    // 1. Nới lỏng tiêu đề quảng cáo (không bắt buộc nhập title)
    await q(`
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'store_ads') THEN
          ALTER TABLE store_ads ALTER COLUMN title DROP NOT NULL;
          ALTER TABLE store_ads ALTER COLUMN title SET DEFAULT '';
        END IF;
      END $$;
    `);

    // 2. Mở rộng bảng Users: tùy chọn tắt chủ đề, hoạt động gần nhất & điểm tích lũy mặc định 0
    await q(`
      ALTER TABLE Users
        ADD COLUMN IF NOT EXISTS disable_seasonal_theme BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ NULL,
        ADD COLUMN IF NOT EXISTS loyalty_points INTEGER NOT NULL DEFAULT 0
    `);

    await q(`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'points'
        ) THEN
          ALTER TABLE Users ALTER COLUMN points SET DEFAULT 0;
        END IF;
      END $$;
    `);

    // 3. Cho phép gắn chủ sở hữu cá nhân cho coupon đổi từ điểm tích lũy
    await q(`
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'coupons') THEN
          ALTER TABLE Coupons ADD COLUMN IF NOT EXISTS owner_user_id INTEGER NULL;
        END IF;
      END $$;
    `);

    // 4. Bảng theo dõi hành vi cộng dồn siêu nhẹ (không lưu log thô)
    await q(`
      CREATE TABLE IF NOT EXISTS product_click_stats (
        product_id INTEGER PRIMARY KEY REFERENCES Products(ProductId) ON DELETE CASCADE,
        total_clicks INTEGER NOT NULL DEFAULT 0,
        unique_user_clicks INTEGER NOT NULL DEFAULT 0,
        last_clicked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await q(`
      CREATE TABLE IF NOT EXISTS user_product_clicks (
        user_id INTEGER NOT NULL REFERENCES Users(UserId) ON DELETE CASCADE,
        product_id INTEGER NOT NULL REFERENCES Products(ProductId) ON DELETE CASCADE,
        click_count INTEGER NOT NULL DEFAULT 0,
        last_clicked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (user_id, product_id)
      )
    `);

    await q(`
      CREATE INDEX IF NOT EXISTS idx_user_product_clicks_user
        ON user_product_clicks (user_id, click_count DESC, last_clicked_at DESC)
    `);

    // 5. Cấu hình & sổ cái điểm tích lũy chống gian lận
    await q(`
      INSERT INTO Settings (SettingKey, SettingValue, UpdatedAt)
      VALUES ('loyalty_config', @val, NOW())
      ON CONFLICT (SettingKey) DO NOTHING
    `, { val: JSON.stringify(DEFAULT_LOYALTY_CONFIG) });

    await q(`
      CREATE TABLE IF NOT EXISTS loyalty_missions (
        id SERIAL PRIMARY KEY,
        code VARCHAR(80) NOT NULL UNIQUE,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        mission_type VARCHAR(40) NOT NULL,
        points_reward INTEGER NOT NULL DEFAULT 5,
        start_at TIMESTAMPTZ NULL,
        end_at TIMESTAMPTZ NULL,
        max_claims_per_user INTEGER NULL DEFAULT 1,
        is_system BOOLEAN NOT NULL DEFAULT FALSE,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    for (const m of SYSTEM_MISSIONS) {
      await q(`
        INSERT INTO loyalty_missions
          (code, title, description, mission_type, points_reward, max_claims_per_user, is_system, is_active, created_at, updated_at)
        VALUES
          (@code, @title, @desc, @mtype, @pts, @maxClaims, TRUE, TRUE, NOW(), NOW())
        ON CONFLICT (code) DO NOTHING
      `, {
        code: m.code,
        title: m.title,
        desc: m.description,
        mtype: m.mission_type,
        pts: m.points_reward,
        maxClaims: m.max_claims_per_user
      });
    }

    await q(`
      CREATE TABLE IF NOT EXISTS loyalty_mission_claims (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES Users(UserId) ON DELETE CASCADE,
        mission_code VARCHAR(80) NOT NULL,
        period_key VARCHAR(80) NOT NULL,
        points_awarded INTEGER NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT uq_loyalty_user_mission_period UNIQUE (user_id, mission_code, period_key)
      )
    `);

    await q(`
      CREATE TABLE IF NOT EXISTS loyalty_transactions (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES Users(UserId) ON DELETE CASCADE,
        delta_points INTEGER NOT NULL,
        balance_after INTEGER NOT NULL,
        type VARCHAR(50) NOT NULL,
        reference_id VARCHAR(100) NULL,
        note TEXT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await q(`
      CREATE INDEX IF NOT EXISTS idx_loyalty_tx_user_created
        ON loyalty_transactions (user_id, created_at DESC, id DESC)
    `);

    await q(`
      CREATE INDEX IF NOT EXISTS idx_loyalty_tx_ref_type
        ON loyalty_transactions (reference_id, type)
    `);

    await q(`
      CREATE TABLE IF NOT EXISTS loyalty_rewards (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        reward_type VARCHAR(20) NOT NULL CHECK (reward_type IN ('voucher', 'product')),
        points_cost INTEGER NOT NULL CHECK (points_cost > 0),
        discount_type VARCHAR(20) NULL DEFAULT 'amount',
        discount_value NUMERIC NULL DEFAULT 0,
        min_order_amount NUMERIC NULL DEFAULT 0,
        max_discount NUMERIC NULL,
        valid_days INTEGER NULL DEFAULT 30,
        product_id INTEGER NULL REFERENCES Products(ProductId) ON DELETE SET NULL,
        pack_type VARCHAR(16) NULL DEFAULT 'box',
        stock_limit INTEGER NULL,
        redeemed_count INTEGER NOT NULL DEFAULT 0,
        image_url TEXT NULL,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    const rCountRes = await q('SELECT COUNT(*)::int AS cnt FROM loyalty_rewards');
    if (Number(rCountRes.recordset?.[0]?.cnt || 0) === 0) {
      await q(`
        INSERT INTO loyalty_rewards
          (title, description, reward_type, points_cost, discount_type, discount_value, min_order_amount, max_discount, valid_days, is_active, created_at, updated_at)
        VALUES
          ('Voucher giảm 30.000đ', 'Mã giảm trực tiếp 30.000đ cho đơn từ 300.000đ (hạn dùng 30 ngày).', 'voucher', 50, 'amount', 30000, 300000, 30000, 30, TRUE, NOW(), NOW())
      `);
    }

    await q(`
      CREATE TABLE IF NOT EXISTS loyalty_redemptions (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES Users(UserId) ON DELETE CASCADE,
        reward_id INTEGER NULL REFERENCES loyalty_rewards(id) ON DELETE SET NULL,
        reward_type VARCHAR(20) NOT NULL,
        reward_title TEXT NOT NULL,
        points_spent INTEGER NOT NULL,
        coupon_code VARCHAR(50) NULL,
        order_id INTEGER NULL,
        order_code VARCHAR(40) NULL,
        redemption_code VARCHAR(40) NULL,
        status VARCHAR(30) NOT NULL DEFAULT 'PENDING_CONTACT',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await q(`
      ALTER TABLE loyalty_redemptions
        ADD COLUMN IF NOT EXISTS redemption_code VARCHAR(40) NULL,
        ADD COLUMN IF NOT EXISTS status VARCHAR(30) NOT NULL DEFAULT 'PENDING_CONTACT'
    `);
  });

  console.log('[Migration 011] Hoàn tất nâng cấp schema Loyalty, Behavior Tracking, User Prefs & Optional Ad Title!');

  if (closePool) {
    const pool = db.getPool();
    if (pool && typeof pool.end === 'function') {
      await pool.end();
    }
  }
}

if (require.main === module) {
  migrate(true)
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('❌ [Migration 011] Lỗi:', err.message);
      process.exit(1);
    });
}

migrate.migrate = migrate;
migrate.DEFAULT_LOYALTY_CONFIG = DEFAULT_LOYALTY_CONFIG;
module.exports = migrate;
