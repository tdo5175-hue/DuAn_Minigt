/**
 * NEWSLETTER PUBLIC API ROUTE — LƯU DB & TỰ ĐỘNG GỬI EMAIL MỞ CỌC THEO MẪU ADMIN
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { badRequest, ok, created } = require('../utils/http');
const v = require('../utils/validators');
const settingsService = require('../services/settingsService');
const mailService = require('../services/mailService');

// Chống spam SMTP liên tiếp trong 60 giây cho cùng một địa chỉ email
const recentNewsletterSends = new Map();
const COOLDOWN_MS = 60 * 1000;

let ensuredNewsletterCols = false;
async function ensureNewsletterColumns() {
  if (ensuredNewsletterCols || !db.shouldRunRuntimeDdl()) return;
  try {
    await db.query(`
      ALTER TABLE Newsletter
        ADD COLUMN IF NOT EXISTS LastMailSentAt TIMESTAMPTZ NULL,
        ADD COLUMN IF NOT EXISTS MailStatus VARCHAR(30) DEFAULT 'pending'
    `);
    ensuredNewsletterCols = true;
  } catch (_) {}
}

router.post('/', async (req, res, next) => {
  try {
    const email = v.str(req.body.email, 150).toLowerCase();
    if (!v.isEmail(email)) {
      throw badRequest('Vui lòng nhập địa chỉ email hợp lệ');
    }

    await ensureNewsletterColumns();

    const check = await db.query(
      'SELECT SubscriberId, Email, LastMailSentAt FROM Newsletter WHERE LOWER(Email) = @email LIMIT 1',
      { email }
    );
    const isExisting = check.recordset && check.recordset.length > 0;

    if (!isExisting) {
      await db.query(
        `INSERT INTO Newsletter (Email, CreatedAt, MailStatus) VALUES (@email, NOW(), 'pending')`,
        { email }
      );
    }

    const settings = await settingsService.getAll();
    const lastSentLocal = recentNewsletterSends.get(email) || 0;
    const withinCooldown = isExisting && (Date.now() - lastSentLocal < COOLDOWN_MS);

    let mailResult = { sent: false, skippedCooldown: false };
    if (withinCooldown) {
      mailResult = { sent: true, skippedCooldown: true };
    } else {
      mailResult = await mailService.sendNewsletterWelcomeEmail(email, settings);
      if (mailResult.sent) {
        recentNewsletterSends.set(email, Date.now());
      }
      const nextStatus = mailResult.sent ? 'sent' : (mailResult.error === 'SMTP_NOT_CONFIGURED' ? 'pending_smtp' : 'failed');
      await db.query(
        `UPDATE Newsletter
         SET LastMailSentAt = CASE WHEN @sent THEN NOW() ELSE LastMailSentAt END,
             MailStatus = @status
         WHERE LOWER(Email) = @email`,
        { email, sent: Boolean(mailResult.sent), status: nextStatus }
      ).catch(() => {});
    }

    const payload = {
      email,
      isNew: !isExisting,
      mailSent: Boolean(mailResult.sent),
      batchName: settings.newsletter_batch_name || ''
    };

    if (isExisting) {
      return ok(
        res,
        payload,
        mailResult.sent && !mailResult.skippedCooldown
          ? 'Email đã có trong danh sách — đã gửi lại thông tin mở cọc mới nhất vào hộp thư của bạn.'
          : 'Email của bạn đã nằm trong danh sách ưu tiên nhận thông báo mở cọc.'
      );
    }

    const msg = mailResult.sent
      ? 'Đăng ký thành công! Hệ thống đã gửi email thông báo đợt mở cọc tới hộp thư của bạn.'
      : 'Đăng ký nhận lịch mở cọc thành công! Hệ thống đã lưu email vào danh sách ưu tiên.';
    return created(res, payload, msg);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
