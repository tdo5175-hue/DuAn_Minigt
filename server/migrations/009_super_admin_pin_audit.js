/**
 * MIGRATION 009: HỆ THỐNG PHÂN QUYỀN ADMIN 2 CẤP (SUPER ADMIN CỐ ĐỊNH VS ADMIN THƯỜNG),
 * LỚP BẢO MẬT MÃ PIN 6 SỐ, NHẬT KÝ HOẠT ĐỘNG BẤT BIẾN (AUDIT LOG) & CẬP NHẬT AVATAR ĐÌNH NAM
 * - Idempotent 100% (chạy lặp lại nhiều lần an toàn, không ghi đè PIN đã đổi)
 * - Tuân thủ quy tắc: KHÔNG dùng Promise.all bên trong cùng 1 transaction node-postgres
 */
const bcrypt = require('bcryptjs');
const db = require('../config/db');

const SUPER_ADMIN_CONFIGS = [
  {
    email: 'quocthinh.admin@minigt.vn',
    defaultName: 'Đỗ Quốc Thịnh (Super Admin)',
    avatarUrl: 'image/DoQuocThinh_anhthe.jpg',
    forceAvatarUpdate: false
  },
  {
    email: 'dinhnam.admin@minigt.vn',
    defaultName: 'Nguyễn Đình Nam (Super Admin)',
    avatarUrl: 'image/Anh_The_Dinh_Nam.jpg',
    forceAvatarUpdate: true
  }
];

async function migrate(closePool = true) {
  console.log('[Migration 009] Bắt đầu nâng cấp schema Super Admin, 6-digit PIN & Admin Audit Logs...');

  const defaultPinHash = await bcrypt.hash('210807', 10);
  const defaultPasswordHash = await bcrypt.hash('Admin@2026', 10);

  await db.withTransaction(async (q) => {
    // 1. Bổ sung cột phân quyền Super Admin, PIN 6 số & ghi chú Admin vào bảng users
    await q(`
      ALTER TABLE users
        ADD COLUMN IF NOT EXISTS is_super_admin BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS admin_pin_hash TEXT NULL,
        ADD COLUMN IF NOT EXISTS pin_failed_attempts INT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS pin_locked_until TIMESTAMPTZ NULL,
        ADD COLUMN IF NOT EXISTS admin_notes TEXT NULL
    `);

    // 2. Đảm bảo 2 Super Admin cố định tồn tại, có cờ cao nhất, avatar chuẩn & PIN mặc định 210807 (nếu chưa có PIN)
    for (const cfg of SUPER_ADMIN_CONFIGS) {
      const existing = await q(
        `SELECT userid FROM users WHERE LOWER(TRIM(email)) = @email LIMIT 1`,
        { email: cfg.email }
      );

      if (existing.recordset && existing.recordset.length > 0) {
        const uid = Number(existing.recordset[0].userid ?? existing.recordset[0].UserId);
        if (cfg.forceAvatarUpdate) {
          await q(`
            UPDATE users
            SET role = 'admin',
                isactive = TRUE,
                is_super_admin = TRUE,
                avatarurl = @avatarUrl,
                admin_pin_hash = COALESCE(NULLIF(admin_pin_hash, ''), @pinHash)
            WHERE userid = @uid
          `, {
            uid,
            avatarUrl: cfg.avatarUrl,
            pinHash: defaultPinHash
          });
        } else {
          await q(`
            UPDATE users
            SET role = 'admin',
                isactive = TRUE,
                is_super_admin = TRUE,
                avatarurl = CASE
                  WHEN avatarurl IS NULL OR TRIM(avatarurl) = '' OR avatarurl = 'image/anh-clone.jpg'
                  THEN @avatarUrl
                  ELSE avatarurl
                END,
                admin_pin_hash = COALESCE(NULLIF(admin_pin_hash, ''), @pinHash)
            WHERE userid = @uid
          `, {
            uid,
            avatarUrl: cfg.avatarUrl,
            pinHash: defaultPinHash
          });
        }
      } else {
        await q(`
          INSERT INTO users (
            fullname,
            email,
            passwordhash,
            avatarurl,
            authprovider,
            role,
            isactive,
            is_super_admin,
            admin_pin_hash
          )
          VALUES (
            @fullName,
            @email,
            @passwordHash,
            @avatarUrl,
            'local',
            'admin',
            TRUE,
            TRUE,
            @pinHash
          )
        `, {
          fullName: cfg.defaultName,
          email: cfg.email,
          passwordHash: defaultPasswordHash,
          avatarUrl: cfg.avatarUrl,
          pinHash: defaultPinHash
        });
      }
    }

    // 3. Đảm bảo chỉ 2 tài khoản cố định mới có is_super_admin = TRUE
    await q(`
      UPDATE users
      SET is_super_admin = FALSE
      WHERE LOWER(TRIM(email)) NOT IN ('quocthinh.admin@minigt.vn', 'dinhnam.admin@minigt.vn')
        AND is_super_admin = TRUE
    `);

    // 4. Tạo bảng nhật ký hoạt động bất biến admin_audit_logs ("Hộp đen")
    await q(`
      CREATE TABLE IF NOT EXISTS admin_audit_logs (
        id SERIAL PRIMARY KEY,
        admin_id INTEGER NULL,
        admin_email VARCHAR(255) NOT NULL,
        admin_name VARCHAR(255) NOT NULL DEFAULT '',
        admin_role VARCHAR(50) NOT NULL DEFAULT 'admin',
        action VARCHAR(100) NOT NULL,
        target_type VARCHAR(100) NULL,
        target_id VARCHAR(120) NULL,
        summary TEXT NOT NULL DEFAULT '',
        ip_address VARCHAR(100) NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await q(`
      CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
        ON admin_audit_logs (created_at DESC)
    `);

    await q(`
      CREATE INDEX IF NOT EXISTS idx_audit_logs_admin_email
        ON admin_audit_logs (LOWER(admin_email), created_at DESC)
    `);

    await q(`
      CREATE INDEX IF NOT EXISTS idx_audit_logs_action
        ON admin_audit_logs (action, created_at DESC)
    `);
  });

  console.log('[Migration 009] Hoàn tất nâng cấp Super Admin, 6-digit PIN & Admin Audit Logs!');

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
      console.error('❌ [Migration 009] Lỗi:', err.message);
      process.exit(1);
    });
}

migrate.migrate = migrate;
module.exports = migrate;
