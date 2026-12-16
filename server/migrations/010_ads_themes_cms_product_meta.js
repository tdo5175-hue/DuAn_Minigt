/**
 * MIGRATION 010: METADATA SẢN PHẨM (RIBBON, LOGO, THÔNG SỐ), QUẢNG CÁO CÓ THỜI HẠN (store_ads),
 * VÀ CẤU HÌNH GIAO DIỆN / CHỦ ĐỀ / MENU CMS (store_theme_config, store_menu_config)
 * - Idempotent 100%, không dùng Promise.all bên trong cùng 1 transaction node-postgres
 */
const db = require('../config/db');
const { DEFAULT_THEME_CONFIG, DEFAULT_MENU_CONFIG } = require('../services/settingsService');

async function migrate(closePool = true) {
  console.log('[Migration 010] Bắt đầu nâng cấp schema Product Meta, Store Ads & Appearance CMS...');

  await db.withTransaction(async (q) => {
    // 1. Đảm bảo Settings.SettingValue đủ dài lưu JSON cấu hình Theme & Menu
    await q(`ALTER TABLE Settings ALTER COLUMN SettingValue TYPE TEXT`);

    // 2. Bổ sung metadata hiển thị cho bảng products
    await q(`
      ALTER TABLE products
        ADD COLUMN IF NOT EXISTS ribbon_label TEXT NULL,
        ADD COLUMN IF NOT EXISTS ribbon_color TEXT NULL,
        ADD COLUMN IF NOT EXISTS brand_logo_key TEXT NULL,
        ADD COLUMN IF NOT EXISTS spec_attributes JSONB NOT NULL DEFAULT '[]'::jsonb
    `);

    // 3. Tạo bảng store_ads quản lý banner/popup quảng cáo theo thứ tự và thời hạn VN
    await q(`
      CREATE TABLE IF NOT EXISTS store_ads (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL,
        image_url TEXT NOT NULL,
        link_url TEXT NULL DEFAULT '',
        sort_order INTEGER NOT NULL DEFAULT 1,
        start_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        end_at TIMESTAMPTZ NULL,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await q(`
      CREATE INDEX IF NOT EXISTS idx_store_ads_active_sort
        ON store_ads (is_active, sort_order ASC, id ASC)
    `);

    // 4. Khởi tạo mặc định store_theme_config & store_menu_config (không ghi đè cấu hình đang có)
    await q(`
      INSERT INTO Settings (SettingKey, SettingValue, UpdatedAt)
      VALUES ('store_theme_config', @val, NOW())
      ON CONFLICT (SettingKey) DO NOTHING
    `, { val: JSON.stringify(DEFAULT_THEME_CONFIG) });

    await q(`
      INSERT INTO Settings (SettingKey, SettingValue, UpdatedAt)
      VALUES ('store_menu_config', @val, NOW())
      ON CONFLICT (SettingKey) DO NOTHING
    `, { val: JSON.stringify(DEFAULT_MENU_CONFIG) });
  });

  console.log('[Migration 010] Hoàn tất nâng cấp Product Meta, Store Ads & Appearance CMS!');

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
      console.error('❌ [Migration 010] Lỗi:', err.message);
      process.exit(1);
    });
}

migrate.migrate = migrate;
module.exports = migrate;
