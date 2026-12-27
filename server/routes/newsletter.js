/**
 * NEWSLETTER PUBLIC API ROUTE — ĐĂNG KÝ THEO CHỦ ĐỀ, GHI NHẬN LỊCH SỬ ĐỢT & TỰ GỬI MAIL ĐÚNG CHỦ ĐỀ
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { badRequest, ok, created } = require('../utils/http');
const v = require('../utils/validators');
const settingsService = require('../services/settingsService');
const mailService = require('../services/mailService');

// Chống spam SMTP liên tiếp cho cùng email + cùng đợt + cùng chủ đề
const recentNewsletterSends = new Map();
const COOLDOWN_MS = 45 * 1000;

let ensuredNewsletterCols = false;
async function ensureNewsletterColumns() {
  if (ensuredNewsletterCols || !db.shouldRunRuntimeDdl()) return;
  try {
    await db.query(`
      ALTER TABLE Newsletter
        ADD COLUMN IF NOT EXISTS LastMailSentAt TIMESTAMPTZ NULL,
        ADD COLUMN IF NOT EXISTS MailStatus VARCHAR(30) DEFAULT 'pending',
        ADD COLUMN IF NOT EXISTS Topics JSONB NOT NULL DEFAULT '["preorder"]'::jsonb,
        ADD COLUMN IF NOT EXISTS LastWave VARCHAR(200) NULL,
        ADD COLUMN IF NOT EXISTS WaveHistory JSONB NOT NULL DEFAULT '[]'::jsonb,
        ADD COLUMN IF NOT EXISTS Note TEXT NULL,
        ADD COLUMN IF NOT EXISTS UpdatedAt TIMESTAMPTZ NOT NULL DEFAULT NOW()
    `);
    ensuredNewsletterCols = true;
  } catch (_) {}
}

function sanitizeTopics(raw) {
  const allowed = settingsService.NEWSLETTER_TOPIC_KEYS || ['preorder', 'lbwk', 'f1', 'ao_racing', 'promo'];
  let list = [];
  if (Array.isArray(raw)) list = raw;
  else if (typeof raw === 'string' && raw.trim()) list = raw.split(',');
  const out = [];
  for (const item of list) {
    const key = String(item || '').trim().toLowerCase();
    if (allowed.includes(key) && !out.includes(key)) out.push(key);
  }
  return out.length ? out : ['preorder'];
}

function getTopicLabels(topicKeys) {
  const map = new Map((settingsService.NEWSLETTER_TOPICS || []).map(t => [t.key, t.label]));
  return topicKeys.map(k => map.get(k) || k);
}

function parseJsonArray(val, fallback = []) {
  if (Array.isArray(val)) return val;
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed : fallback;
    } catch (_) {
      return fallback;
    }
  }
  return fallback;
}

router.post('/', async (req, res, next) => {
  try {
    const email = v.str(req.body.email, 150).toLowerCase();
    if (!v.isEmail(email)) {
      throw badRequest('Vui lòng nhập địa chỉ email hợp lệ');
    }

    await ensureNewsletterColumns();

    const topics = sanitizeTopics(req.body.topics ?? req.body.topic);
    const primaryTopic = topics[0];
    const topicLabels = getTopicLabels(topics);
    const topicNameStr = topicLabels.join(', ');

    const settings = await settingsService.getAll();
    const topicsCfg = settingsService.normalizeNewsletterTopicsConfig(settings.newsletter_topics_config, settings);
    const tpl = topicsCfg[primaryTopic] || topicsCfg.preorder;
    const waveName = tpl.batchName;

    const check = await db.query(
      'SELECT SubscriberId, Email, LastMailSentAt, Topics, LastWave, WaveHistory FROM Newsletter WHERE LOWER(Email) = @email LIMIT 1',
      { email }
    );
    const existingRow = check.recordset && check.recordset.length > 0 ? check.recordset[0] : null;
    const isExisting = Boolean(existingRow);

    const prevTopics = existingRow ? sanitizeTopics(parseJsonArray(existingRow.Topics ?? existingRow.topics, ['preorder'])) : [];
    const prevWave = String(existingRow?.LastWave ?? existingRow?.lastwave ?? '').trim();
    const prevHistory = existingRow ? parseJsonArray(existingRow.WaveHistory ?? existingRow.wavehistory, []) : [];

    const topicsChanged = isExisting && JSON.stringify([...prevTopics].sort()) !== JSON.stringify([...topics].sort());
    const isNewWave = isExisting && prevWave !== waveName;

    // Ghi nhận lịch sử đợt đăng ký (giữ tối đa 20 đợt gần nhất; chống lặp nếu cùng đợt+chủ đề < 5 phút)
    const nowIso = new Date().toISOString();
    const nextHistory = [...prevHistory];
    const lastEntry = nextHistory[0];
    const isRecentSameEntry = lastEntry
      && lastEntry.wave === waveName
      && JSON.stringify([...(lastEntry.topics || [])].sort()) === JSON.stringify([...topics].sort())
      && (Date.now() - new Date(lastEntry.subscribedAt || 0).getTime()) < 5 * 60 * 1000;

    if (!isRecentSameEntry) {
      nextHistory.unshift({
        wave: waveName,
        primaryTopic,
        topics,
        topicLabels,
        subscribedAt: nowIso
      });
      if (nextHistory.length > 20) nextHistory.length = 20;
    }

    if (!isExisting) {
      await db.query(
        `INSERT INTO Newsletter (Email, CreatedAt, UpdatedAt, MailStatus, Topics, LastWave, WaveHistory)
         VALUES (@email, NOW(), NOW(), 'pending', CAST(@topics AS JSONB), @lastWave, CAST(@history AS JSONB))`,
        {
          email,
          topics: JSON.stringify(topics),
          lastWave: waveName,
          history: JSON.stringify(nextHistory)
        }
      );
    } else {
      await db.query(
        `UPDATE Newsletter
         SET Topics = CAST(@topics AS JSONB),
             LastWave = @lastWave,
             WaveHistory = CAST(@history AS JSONB),
             UpdatedAt = NOW()
         WHERE LOWER(Email) = @email`,
        {
          email,
          topics: JSON.stringify(topics),
          lastWave: waveName,
          history: JSON.stringify(nextHistory)
        }
      );
    }

    const cooldownKey = `${email}|${waveName}|${[...topics].sort().join(',')}`;
    const lastSentLocal = recentNewsletterSends.get(cooldownKey) || 0;
    const withinCooldown = isExisting && !isNewWave && !topicsChanged && (Date.now() - lastSentLocal < COOLDOWN_MS);

    let mailResult = { sent: false, skippedCooldown: false };
    if (withinCooldown) {
      mailResult = { sent: true, skippedCooldown: true };
    } else {
      mailResult = await mailService.sendNewsletterWelcomeEmail(email, {
        ...settings,
        newsletter_batch_name: waveName,
        newsletter_mail_subject: tpl.subject,
        newsletter_mail_body: tpl.body,
        topicName: topicNameStr
      });
      if (mailResult.sent) {
        recentNewsletterSends.set(cooldownKey, Date.now());
      }
      const nextStatus = mailResult.sent ? 'sent' : (mailResult.error === 'SMTP_NOT_CONFIGURED' ? 'pending_smtp' : 'failed');
      await db.query(
        `UPDATE Newsletter
         SET LastMailSentAt = CASE WHEN @sent THEN NOW() ELSE LastMailSentAt END,
             MailStatus = @status,
             UpdatedAt = NOW()
         WHERE LOWER(Email) = @email`,
        { email, sent: Boolean(mailResult.sent), status: nextStatus }
      ).catch(() => {});
    }

    const payload = {
      email,
      isNew: !isExisting,
      isNewWave,
      topicsChanged,
      topics,
      topicLabels,
      primaryTopic,
      mailSent: Boolean(mailResult.sent),
      batchName: waveName,
      waveCount: nextHistory.length
    };

    if (isExisting) {
      let msg;
      if (isNewWave) {
        msg = mailResult.sent && !mailResult.skippedCooldown
          ? `Chào mừng quay lại! Đã ghi nhận ${email} đăng ký đợt "${waveName}" (${topicNameStr}) và gửi email mới nhất.`
          : `Chào mừng quay lại! Đã ghi nhận ${email} vào danh sách đợt "${waveName}" (${topicNameStr}).`;
      } else if (topicsChanged) {
        msg = mailResult.sent && !mailResult.skippedCooldown
          ? `Đã cập nhật chủ đề quan tâm (${topicNameStr}) cho ${email} và gửi email tương ứng!`
          : `Đã cập nhật chủ đề quan tâm (${topicNameStr}) cho ${email} trong đợt "${waveName}".`;
      } else {
        msg = mailResult.sent && !mailResult.skippedCooldown
          ? `Email ${email} đã đăng ký đợt "${waveName}" (${topicNameStr}) — đã gửi lại thông tin mới nhất vào hộp thư.`
          : `Email ${email} đã nằm trong danh sách ưu tiên đợt "${waveName}" (${topicNameStr}).`;
      }
      return ok(res, payload, msg);
    }

    const msg = mailResult.sent
      ? `Đăng ký thành công đợt "${waveName}" (${topicNameStr})! Email xác nhận đã được gửi tới ${email}.`
      : `Đăng ký thành công đợt "${waveName}" (${topicNameStr})! Hệ thống đã lưu ${email} vào danh sách ưu tiên.`;
    return created(res, payload, msg);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
