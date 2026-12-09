/**
 * MIGRATION 006: ĐỒNG BỘ ĐA THIẾT BỊ — THÔNG BÁO (USER & ADMIN) & GHIM CHAT KHÁCH VÃNG LAI
 * - Idempotent 100% (chạy lặp lại nhiều lần an toàn)
 * - Tương thích Supabase PostgreSQL
 */
const db = require('../config/db');

async function migrate() {
  console.log('[Migration 006] Bắt đầu khởi tạo/đồng bộ bảng notifications và cột ghim chat_conversations...');

  await db.query(`
    ALTER TABLE chat_conversations
      ADD COLUMN IF NOT EXISTS is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS pinned_at TIMESTAMP NULL,
      ADD COLUMN IF NOT EXISTS pinned_by INTEGER NULL
  `);

  await db.query(`
    CREATE INDEX IF NOT EXISTS idx_chat_conv_guest_prune
      ON chat_conversations (user_id, is_pinned, created_at)
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS notifications (
      id SERIAL PRIMARY KEY,
      audience VARCHAR(20) NOT NULL DEFAULT 'customer',
      user_id INTEGER NULL,
      order_id INTEGER NULL,
      order_code VARCHAR(50) NULL,
      event_type VARCHAR(50) NOT NULL,
      title VARCHAR(255) NOT NULL,
      message TEXT NOT NULL,
      title_en VARCHAR(255) NULL,
      message_en TEXT NULL,
      metadata JSONB NULL DEFAULT '{}'::jsonb,
      is_read BOOLEAN NOT NULL DEFAULT FALSE,
      read_at TIMESTAMP NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `);

  await db.query(`
    CREATE INDEX IF NOT EXISTS idx_notif_customer_unread
      ON notifications (audience, user_id, is_read, created_at DESC)
  `);

  await db.query(`
    CREATE INDEX IF NOT EXISTS idx_notif_admin_feed
      ON notifications (audience, is_read, created_at DESC)
  `);

  await db.query(`
    CREATE INDEX IF NOT EXISTS idx_notif_order_id
      ON notifications (order_id)
  `);

  console.log('[Migration 006] Hoàn tất đồng bộ schema notifications & chat_conversations!');
}

if (require.main === module) {
  migrate()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('❌ [Migration 006] Lỗi:', err.message);
      process.exit(1);
    });
}

module.exports = migrate;
