/**
 * MIGRATION 008: NÂNG CẤP NEWSLETTER TỰ ĐỘNG GỬI EMAIL & MẪU BẢN TIN MỞ CỌC
 * - Idempotent 100% (chạy lặp lại nhiều lần an toàn)
 * - Mở rộng Settings.SettingValue sang TEXT để lưu nội dung email dài
 * - Bổ sung cột theo dõi gửi mail trong bảng Newsletter
 * - Tuân thủ quy tắc: KHÔNG dùng Promise.all bên trong cùng 1 transaction node-postgres
 */
const db = require('../config/db');

const DEFAULT_BATCH_NAME = 'Đợt mở cọc MINI GT & LBWK sắp tới';
const DEFAULT_MAIL_SUBJECT = '[MINI GT BIÊN HÒA] Xác nhận đăng ký nhận lịch mở cọc — {batch_name}';
const DEFAULT_MAIL_BODY = [
  'Xin chào {email},',
  '',
  'Cảm ơn bạn đã đăng ký nhận thông báo sớm cho {batch_name} tại {store_name}.',
  '',
  'Hệ thống đã ghi nhận địa chỉ email của bạn vào danh sách ưu tiên. Ngay khi có lịch phát hành chính thức, giá cọc dự kiến và số lượng slot Pre-Order mới, chúng tôi sẽ gửi thông báo trực tiếp tới hộp thư này.',
  '',
  'Mọi nhu cầu tra cứu mẫu xe hoặc hỗ trợ đặt cọc nhanh, vui lòng liên hệ Hotline / Zalo: {hotline}.',
  '',
  'Trân trọng,',
  '{store_name}'
].join('\n');

async function migrate(closePool = true) {
  console.log('[Migration 008] Bắt đầu nâng cấp schema Newsletter Template & Email tracking...');

  await db.withTransaction(async (q) => {
    await q(`
      ALTER TABLE settings
        ALTER COLUMN settingvalue TYPE TEXT
    `);

    await q(`
      ALTER TABLE newsletter
        ADD COLUMN IF NOT EXISTS lastmailsentat TIMESTAMPTZ NULL,
        ADD COLUMN IF NOT EXISTS mailstatus VARCHAR(30) DEFAULT 'pending'
    `);

    await q(`
      INSERT INTO settings (settingkey, settingvalue, updatedat)
      VALUES
        ('newsletter_batch_name', @batchName, NOW()),
        ('newsletter_mail_subject', @mailSubject, NOW()),
        ('newsletter_mail_body', @mailBody, NOW())
      ON CONFLICT (settingkey) DO NOTHING
    `, {
      batchName: DEFAULT_BATCH_NAME,
      mailSubject: DEFAULT_MAIL_SUBJECT,
      mailBody: DEFAULT_MAIL_BODY
    });
  });

  console.log('[Migration 008] Hoàn tất nâng cấp Newsletter Template & Email tracking!');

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
      console.error('❌ [Migration 008] Lỗi:', err.message);
      process.exit(1);
    });
}

migrate.migrate = migrate;
migrate.DEFAULT_NEWSLETTER_TEMPLATE = {
  batchName: DEFAULT_BATCH_NAME,
  subject: DEFAULT_MAIL_SUBJECT,
  body: DEFAULT_MAIL_BODY
};
module.exports = migrate;
