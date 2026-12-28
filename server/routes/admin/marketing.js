/**
 * ADMIN MARKETING ROUTES (NEWSLETTER, ADS, COUPONS & LOYALTY)
 */
const express = require('express');
const router = express.Router();
const db = require('../../config/db');
const auditService = require('../../services/auditService');
const aiChatService = require('../../services/aiChatService');
const { ok, created, badRequest, notFound, conflict, forbidden } = require('../../utils/http');
const v = require('../../utils/validators');
const adService = require('../../services/adService');
const couponService = require('../../services/couponService');
const mailService = require('../../services/mailService');
const loyaltyService = require('../../services/loyaltyService');
const settingsService = require('../../services/settingsService');
const { requireSuperAdmin } = require('../../middleware/auth');

// =====================================================================
// 5. QUẢN LÝ BẢN TIN (NEWSLETTER SUBSCRIBERS — PHÂN CHỦ ĐỀ, CHỈNH SỬA & GỬI HÀNG LOẠT)
// =====================================================================
function parseNlJsonArr(raw, fallback = []) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    try { const p = JSON.parse(raw); return Array.isArray(p) ? p : fallback; } catch (_) { return fallback; }
  }
  return fallback;
}

function sanitizeNlTopics(raw) {
  const allowed = settingsService.NEWSLETTER_TOPIC_KEYS || ['preorder', 'lbwk', 'f1', 'ao_racing', 'promo'];
  const arr = Array.isArray(raw) ? raw : (typeof raw === 'string' && raw.trim() ? raw.split(',') : []);
  const out = [];
  for (const item of arr) {
    const k = String(item || '').trim().toLowerCase();
    if (allowed.includes(k) && !out.includes(k)) out.push(k);
  }
  return out.length ? out : ['preorder'];
}

function formatSubscriberRow(row) {
  const topics = sanitizeNlTopics(parseNlJsonArr(row.Topics ?? row.topics, ['preorder']));
  const waveHistory = parseNlJsonArr(row.WaveHistory ?? row.wavehistory, []);
  return {
    SubscriberId: row.SubscriberId ?? row.subscriberid,
    Email: row.Email ?? row.email,
    CreatedAt: row.CreatedAt ?? row.createdat,
    UpdatedAt: row.UpdatedAt ?? row.updatedat ?? row.CreatedAt ?? row.createdat,
    LastMailSentAt: row.LastMailSentAt ?? row.lastmailsentat ?? null,
    MailStatus: row.MailStatus ?? row.mailstatus ?? 'pending',
    Topics: topics,
    LastWave: row.LastWave ?? row.lastwave ?? '',
    WaveHistory: waveHistory,
    Note: row.Note ?? row.note ?? ''
  };
}

router.get('/subscribers', async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const topicFilter = String(req.query.topic || '').trim().toLowerCase();
    const clauses = [];
    const params = {};
    if (search) {
      clauses.push('(Email ILIKE @search OR COALESCE(LastWave, \'\') ILIKE @search OR COALESCE(Note, \'\') ILIKE @search)');
      params.search = `%${search}%`;
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const result = await db.query(`SELECT * FROM Newsletter ${where} ORDER BY COALESCE(UpdatedAt, CreatedAt) DESC, SubscriberId DESC`, params);
    const allRows = (result.recordset || []).map(formatSubscriberRow);

    const topicCounts = { all: allRows.length };
    for (const t of (settingsService.NEWSLETTER_TOPICS || [])) topicCounts[t.key] = 0;
    for (const s of allRows) {
      for (const k of s.Topics) {
        if (topicCounts[k] !== undefined) topicCounts[k] += 1;
      }
    }

    const filtered = (topicFilter && topicFilter !== 'all')
      ? allRows.filter(s => s.Topics.includes(topicFilter))
      : allRows;

    return ok(res, filtered, 'Lấy danh sách bản tin thành công', {
      count: filtered.length,
      totalAll: allRows.length,
      topicCounts
    });
  } catch (error) {
    next(error);
  }
});

router.put('/subscribers/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw badRequest('ID người đăng ký không hợp lệ');

    const existingRes = await db.query('SELECT * FROM Newsletter WHERE SubscriberId = @id LIMIT 1', { id });
    if (!existingRes.recordset || existingRes.recordset.length === 0) {
      throw notFound('Không tìm thấy email đăng ký bản tin');
    }
    const prev = formatSubscriberRow(existingRes.recordset[0]);

    const nextEmail = req.body.email !== undefined ? v.str(req.body.email, 150).toLowerCase() : prev.Email;
    if (!v.isEmail(nextEmail)) throw badRequest('Địa chỉ email không hợp lệ');
    const nextTopics = req.body.topics !== undefined ? sanitizeNlTopics(req.body.topics) : prev.Topics;
    const nextWave = req.body.lastWave !== undefined ? v.str(req.body.lastWave, 200) : prev.LastWave;
    const nextNote = req.body.note !== undefined ? v.str(req.body.note, 500) : prev.Note;

    if (nextEmail !== prev.Email.toLowerCase()) {
      const dup = await db.query('SELECT SubscriberId FROM Newsletter WHERE LOWER(Email) = @email AND SubscriberId <> @id LIMIT 1', { email: nextEmail, id });
      if (dup.recordset && dup.recordset.length > 0) {
        throw badRequest(`Email ${nextEmail} đã tồn tại trong danh sách đăng ký`);
      }
    }

    const nextHistory = [...prev.WaveHistory];
    if (nextWave && nextWave !== prev.LastWave) {
      const labelMap = new Map((settingsService.NEWSLETTER_TOPICS || []).map(t => [t.key, t.label]));
      nextHistory.unshift({
        wave: nextWave,
        primaryTopic: nextTopics[0],
        topics: nextTopics,
        topicLabels: nextTopics.map(k => labelMap.get(k) || k),
        subscribedAt: new Date().toISOString(),
        editedByAdmin: true
      });
      if (nextHistory.length > 20) nextHistory.length = 20;
    }

    const upd = await db.query(`
      UPDATE Newsletter
      SET Email = @email,
          Topics = CAST(@topics AS JSONB),
          LastWave = @lastWave,
          WaveHistory = CAST(@history AS JSONB),
          Note = @note,
          UpdatedAt = NOW()
      WHERE SubscriberId = @id
      RETURNING *
    `, {
      id,
      email: nextEmail,
      topics: JSON.stringify(nextTopics),
      lastWave: nextWave || null,
      history: JSON.stringify(nextHistory),
      note: nextNote || null
    });

    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'UPDATE_SUBSCRIBER',
      targetType: 'subscriber',
      targetId: String(id),
      summary: `Cập nhật đăng ký bản tin ${nextEmail} (Chủ đề: ${nextTopics.join(', ')})`
    });

    return ok(res, formatSubscriberRow(upd.recordset[0]), 'Đã cập nhật thông tin đăng ký nhận tin');
  } catch (error) {
    next(error);
  }
});

router.post('/subscribers/bulk-send', async (req, res, next) => {
  try {
    const rawIds = Array.isArray(req.body.subscriberIds) ? req.body.subscriberIds : [];
    const ids = [...new Set(rawIds.map(x => parseInt(x, 10)).filter(n => Number.isInteger(n) && n > 0))];
    if (!ids.length) throw badRequest('Vui lòng chọn ít nhất 1 email để gửi');
    if (ids.length > 100) throw badRequest('Mỗi lần gửi tối đa 100 email để đảm bảo ổn định SMTP');

    const mode = req.body.mode === 'specific_topic' ? 'specific_topic' : 'match_topic';
    const topicKeys = settingsService.NEWSLETTER_TOPIC_KEYS || ['preorder', 'lbwk', 'f1', 'ao_racing', 'promo'];
    const specificKey = topicKeys.includes(String(req.body.topicKey || '').toLowerCase())
      ? String(req.body.topicKey).toLowerCase()
      : 'preorder';

    const settings = await settingsService.getAll(true);
    const topicsCfg = settingsService.normalizeNewsletterTopicsConfig(settings.newsletter_topics_config, settings);
    const topicLabelMap = new Map((settingsService.NEWSLETTER_TOPICS || []).map(t => [t.key, t.label]));

    const override = req.body.customOverride && typeof req.body.customOverride === 'object' ? req.body.customOverride : null;
    const rowsRes = await db.query(
      `SELECT * FROM Newsletter WHERE SubscriberId = ANY($1::int[]) ORDER BY SubscriberId DESC`,
      [ids]
    );
    const targets = (rowsRes.recordset || []).map(formatSubscriberRow);
    if (!targets.length) throw badRequest('Không tìm thấy email hợp lệ nào trong danh sách đã chọn');

    const results = [];
    let sentCount = 0;
    let failedCount = 0;
    let smtpNotConfigured = false;

    const CONCURRENCY = 3;
    for (let i = 0; i < targets.length; i += CONCURRENCY) {
      const chunk = targets.slice(i, i + CONCURRENCY);
      const chunkRes = await Promise.all(chunk.map(async (sub) => {
        const chosenTopicKey = mode === 'specific_topic' ? specificKey : (sub.Topics[0] || 'preorder');
        const baseTpl = topicsCfg[chosenTopicKey] || topicsCfg.preorder;
        const batchName = (mode === 'specific_topic' && override?.batchName)
          ? v.str(override.batchName, 200)
          : baseTpl.batchName;
        const subject = (mode === 'specific_topic' && override?.subject)
          ? v.str(override.subject, 250)
          : baseTpl.subject;
        const body = (mode === 'specific_topic' && override?.body)
          ? v.str(override.body, 10000)
          : baseTpl.body;
        const topicName = mode === 'specific_topic'
          ? (topicLabelMap.get(chosenTopicKey) || chosenTopicKey)
          : sub.Topics.map(k => topicLabelMap.get(k) || k).join(', ');

        const mailRes = await mailService.sendNewsletterWelcomeEmail(sub.Email, {
          ...settings,
          newsletter_batch_name: batchName,
          newsletter_mail_subject: subject,
          newsletter_mail_body: body,
          topicName
        });

        const okSent = Boolean(mailRes.sent);
        if (okSent) sentCount += 1;
        else {
          failedCount += 1;
          if (mailRes.error === 'SMTP_NOT_CONFIGURED') smtpNotConfigured = true;
        }

        const nextStatus = okSent ? 'sent' : (mailRes.error === 'SMTP_NOT_CONFIGURED' ? 'pending_smtp' : 'failed');
        const nextHistory = [...sub.WaveHistory];
        if (okSent) {
          nextHistory.unshift({
            wave: batchName,
            primaryTopic: chosenTopicKey,
            topics: mode === 'specific_topic' ? [chosenTopicKey] : sub.Topics,
            topicLabels: [topicName],
            subscribedAt: new Date().toISOString(),
            sentByAdminCampaign: true
          });
          if (nextHistory.length > 20) nextHistory.length = 20;
        }

        await db.query(`
          UPDATE Newsletter
          SET LastMailSentAt = CASE WHEN @sent THEN NOW() ELSE LastMailSentAt END,
              MailStatus = @status,
              LastWave = CASE WHEN @sent THEN @lastWave ELSE LastWave END,
              WaveHistory = CAST(@history AS JSONB),
              UpdatedAt = NOW()
          WHERE SubscriberId = @id
        `, {
          id: sub.SubscriberId,
          sent: okSent,
          status: nextStatus,
          lastWave: batchName,
          history: JSON.stringify(nextHistory)
        }).catch(() => {});

        return {
          subscriberId: sub.SubscriberId,
          email: sub.Email,
          topicKey: chosenTopicKey,
          batchName,
          sent: okSent,
          error: mailRes.error || null
        };
      }));
      results.push(...chunkRes);
    }

    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'BULK_SEND_NEWSLETTER',
      targetType: 'newsletter_campaign',
      targetId: mode === 'specific_topic' ? specificKey : 'match_topic',
      summary: `Gửi chiến dịch email (${mode === 'specific_topic' ? specificKey : 'đúng chủ đề từng khách'}): thành công ${sentCount}/${targets.length}`
    });

    const msg = smtpNotConfigured
      ? 'Máy chủ chưa cấu hình EMAIL_USER / EMAIL_PASS để gửi SMTP'
      : `Đã gửi thành công ${sentCount}/${targets.length} email${failedCount > 0 ? ` (${failedCount} lỗi)` : ''}!`;

    return ok(res, { total: targets.length, sentCount, failedCount, smtpNotConfigured, results }, msg);
  } catch (error) {
    next(error);
  }
});

router.delete('/subscribers/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const existing = await db.query('SELECT Email FROM Newsletter WHERE SubscriberId = @id LIMIT 1', { id });
    const subEmail = existing.recordset?.[0]?.Email || existing.recordset?.[0]?.email || '';
    await db.query('DELETE FROM Newsletter WHERE SubscriberId = @id', { id });
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'DELETE_SUBSCRIBER',
      targetType: 'subscriber',
      targetId: String(id),
      summary: `Xóa email đăng ký nhận tin ${subEmail || `#${id}`}`
    });
    return ok(res, { subscriberId: id }, 'Đã xóa email khỏi danh sách đăng ký nhận tin');
  } catch (error) {
    next(error);
  }
});

// Lấy mẫu email bản tin mở cọc (hỗ trợ đa chủ đề)
router.get('/newsletter-template', async (req, res, next) => {
  try {
    const settings = settingsService.getAll ? await settingsService.getAll(true) : {};
    const templates = settingsService.normalizeNewsletterTopicsConfig(settings.newsletter_topics_config, settings);
    return ok(res, {
      topics: settingsService.NEWSLETTER_TOPICS,
      templates,
      batchName: templates.preorder.batchName,
      subject: templates.preorder.subject,
      body: templates.preorder.body
    }, 'Lấy mẫu email bản tin thành công');
  } catch (error) {
    next(error);
  }
});

// Lưu mẫu email bản tin theo từng chủ đề
router.put('/newsletter-template', async (req, res, next) => {
  try {
    const topicKeys = settingsService.NEWSLETTER_TOPIC_KEYS || ['preorder', 'lbwk', 'f1', 'ao_racing', 'promo'];
    const rawKey = String(req.body.topicKey || 'preorder').trim().toLowerCase();
    const topicKey = topicKeys.includes(rawKey) ? rawKey : 'preorder';

    const batchName = v.str(req.body.batchName ?? req.body.newsletter_batch_name, 200);
    const subject = v.str(req.body.subject ?? req.body.newsletter_mail_subject, 250);
    const body = v.str(req.body.body ?? req.body.newsletter_mail_body, 10000);

    if (!subject) throw badRequest('Vui lòng nhập tiêu đề email (Subject)');
    if (!body) throw badRequest('Vui lòng nhập nội dung email');

    const currentSettings = await settingsService.getAll(true);
    const templates = settingsService.normalizeNewsletterTopicsConfig(currentSettings.newsletter_topics_config, currentSettings);
    templates[topicKey] = {
      batchName: batchName || templates[topicKey].batchName,
      subject,
      body
    };

    const updatePayload = {
      newsletter_topics_config: templates
    };
    if (topicKey === 'preorder') {
      updatePayload.newsletter_batch_name = templates.preorder.batchName;
      updatePayload.newsletter_mail_subject = templates.preorder.subject;
      updatePayload.newsletter_mail_body = templates.preorder.body;
    }

    const updated = await settingsService.update(updatePayload);
    const savedTemplates = settingsService.normalizeNewsletterTopicsConfig(updated.newsletter_topics_config, updated);

    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'UPDATE_NEWSLETTER_TEMPLATE',
      targetType: 'newsletter_template',
      targetId: topicKey,
      summary: `Cập nhật mẫu email bản tin [${topicKey}]: "${subject.slice(0, 80)}"`
    });
    return ok(res, {
      topicKey,
      topics: settingsService.NEWSLETTER_TOPICS,
      templates: savedTemplates,
      batchName: savedTemplates[topicKey].batchName,
      subject: savedTemplates[topicKey].subject,
      body: savedTemplates[topicKey].body
    }, `Đã lưu mẫu email cho chủ đề thành công`);
  } catch (error) {
    next(error);
  }
});

// Gửi thử mẫu email bản tin theo chủ đề
router.post('/newsletter-template/test', async (req, res, next) => {
  try {
    const testEmail = v.str(req.body.testEmail || req.body.email, 150).toLowerCase();
    if (!v.isEmail(testEmail)) {
      throw badRequest('Vui lòng nhập địa chỉ email nhận thử hợp lệ');
    }
    const topicKeys = settingsService.NEWSLETTER_TOPIC_KEYS || ['preorder', 'lbwk', 'f1', 'ao_racing', 'promo'];
    const rawKey = String(req.body.topicKey || 'preorder').trim().toLowerCase();
    const topicKey = topicKeys.includes(rawKey) ? rawKey : 'preorder';
    const topicMeta = (settingsService.NEWSLETTER_TOPICS || []).find(t => t.key === topicKey);

    const settings = settingsService.getAll ? await settingsService.getAll() : {};
    const templates = settingsService.normalizeNewsletterTopicsConfig(settings.newsletter_topics_config, settings);
    const tpl = templates[topicKey] || templates.preorder;

    const merged = {
      ...settings,
      newsletter_batch_name: v.str(req.body.batchName, 200) || tpl.batchName,
      newsletter_mail_subject: v.str(req.body.subject, 250) || tpl.subject,
      newsletter_mail_body: v.str(req.body.body, 10000) || tpl.body,
      topicName: topicMeta ? topicMeta.label : topicKey
    };
    const result = await mailService.sendNewsletterWelcomeEmail(testEmail, merged);
    if (!result.sent) {
      return res.status(502).json({
        success: false,
        message: result.error === 'SMTP_NOT_CONFIGURED'
          ? 'Máy chủ chưa cấu hình EMAIL_USER / EMAIL_PASS để gửi SMTP'
          : `Không gửi được email thử: ${result.error || 'Lỗi SMTP'}`,
        data: result
      });
    }
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'TEST_NEWSLETTER_TEMPLATE',
      targetType: 'newsletter_template',
      targetId: `${topicKey}:${testEmail}`,
      summary: `Gửi thử email bản tin [${topicKey}] tới ${testEmail}`
    });
    return ok(res, result, `Đã gửi thử email chủ đề "${merged.topicName}" tới ${testEmail}`);
  } catch (error) {
    next(error);
  }
});


// =====================================================================
// 6C. QUẢN LÝ QUẢNG CÁO THEO THỨ TỰ & THỜI HẠN (store_ads)
// =====================================================================
router.get('/ads', async (req, res, next) => {
  try {
    const ads = await adService.listAdminAds();
    return ok(res, ads, 'Lấy danh sách quảng cáo thành công');
  } catch (error) {
    next(error);
  }
});

router.post('/ads', async (req, res, next) => {
  try {
    const body = { ...(req.body || {}) };
    const rawImg = body.image_url ?? body.imageUrl;
    if (rawImg) {
      const persisted = await persistImageIfBase64(rawImg, 'ad');
      body.image_url = persisted || rawImg;
    }
    const createdAd = await adService.createAd(body);
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'CREATE_AD',
      targetType: 'store_ad',
      targetId: String(createdAd?.id || ''),
      summary: `Tạo quảng cáo "${createdAd?.title}" (sort=${createdAd?.sort_order}, end=${createdAd?.end_at_vn || 'không giới hạn'})`
    });
    return created(res, createdAd, 'Tạo quảng cáo thành công!');
  } catch (error) {
    next(error);
  }
});

router.put('/ads/reorder', async (req, res, next) => {
  try {
    const orderedIds = req.body?.orderedIds || req.body?.ordered_ids || req.body?.ids;
    const ads = await adService.reorderAds(orderedIds);
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'REORDER_ADS',
      targetType: 'store_ad',
      targetId: 'reorder',
      summary: `Sắp xếp thứ tự ${ads.length} quảng cáo`
    });
    return ok(res, ads, 'Cập nhật thứ tự quảng cáo thành công!');
  } catch (error) {
    next(error);
  }
});

router.put('/ads/:id', async (req, res, next) => {
  try {
    const body = { ...(req.body || {}) };
    const rawImg = body.image_url ?? body.imageUrl;
    if (rawImg !== undefined && rawImg) {
      const persisted = await persistImageIfBase64(rawImg, `ad_${req.params.id}`);
      body.image_url = persisted || rawImg;
    }
    const updatedAd = await adService.updateAd(req.params.id, body);
    if (!updatedAd) throw notFound('Không tìm thấy quảng cáo');
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'UPDATE_AD',
      targetType: 'store_ad',
      targetId: String(updatedAd.id),
      summary: `Cập nhật quảng cáo #${updatedAd.id} "${updatedAd.title}" (active=${updatedAd.is_active})`
    });
    return ok(res, updatedAd, 'Cập nhật quảng cáo thành công!');
  } catch (error) {
    next(error);
  }
});

router.delete('/ads/:id', async (req, res, next) => {
  try {
    const deletedAd = await adService.deleteAd(req.params.id);
    if (!deletedAd) throw notFound('Không tìm thấy quảng cáo để xóa');
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'DELETE_AD',
      targetType: 'store_ad',
      targetId: String(req.params.id),
      summary: `Xóa quảng cáo #${req.params.id} "${deletedAd.title || ''}"`
    });
    return ok(res, { id: Number(req.params.id) }, 'Đã xóa quảng cáo thành công!');
  } catch (error) {
    next(error);
  }
});

// =====================================================================
// 7. QUẢN LÝ MÃ GIẢM GIÁ & VOUCHER (COUPON MANAGEMENT)
// =====================================================================
router.get('/coupons', async (req, res, next) => {
  try {
    const [list, vipCountsRes] = await Promise.all([
      couponService.listAdminCoupons(),
      db.query(`
        SELECT
          COUNT(*) FILTER (WHERE spent <= 200000)::int AS vip1,
          COUNT(*) FILTER (WHERE spent > 200000 AND spent <= 500000)::int AS vip2,
          COUNT(*) FILTER (WHERE spent > 500000 AND spent <= 1000000)::int AS vip3,
          COUNT(*) FILTER (WHERE spent > 1000000 AND spent <= 5000000)::int AS vip4,
          COUNT(*) FILTER (WHERE spent > 5000000)::int AS vip5
        FROM (
          SELECT
            u.UserId,
            COALESCE(SUM(CASE WHEN o.Status IN ('DELIVERED', 'COMPLETED') THEN GREATEST(0, COALESCE(o.Total, 0) - COALESCE(o.ShippingFee, 0)) ELSE 0 END), 0)::numeric AS spent
          FROM Users u
          LEFT JOIN Orders o ON o.UserId = u.UserId
          WHERE LOWER(COALESCE(u.Role, 'customer')) = 'customer'
          GROUP BY u.UserId
        ) t
      `).catch(() => ({ recordset: [] }))
    ]);
    const vc = vipCountsRes.recordset?.[0] || {};
    return res.status(200).json({
      success: true,
      data: list,
      vipTiers: couponService.VIP_TIER_COUPONS,
      vipTierCounts: {
        1: Number(vc.vip1 || 0),
        2: Number(vc.vip2 || 0),
        3: Number(vc.vip3 || 0),
        4: Number(vc.vip4 || 0),
        5: Number(vc.vip5 || 0)
      }
    });
  } catch (error) {
    next(error);
  }
});

router.post('/coupons', async (req, res, next) => {
  try {
    const coupon = await couponService.createCoupon(req.body);
    aiChatService.invalidateStoreCache();
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'CREATE_VOUCHER',
      targetType: 'coupon',
      targetId: String(coupon.couponId || coupon.id || coupon.code),
      summary: `Tạo voucher "${coupon.code}" (${coupon.discountType === 'percent' ? `${coupon.discountValue}%` : `${coupon.discountValue}đ`})`
    });
    return res.status(201).json({
      success: true,
      message: `Tạo mã giảm giá "${coupon.code}" thành công!`,
      data: coupon
    });
  } catch (error) {
    next(error);
  }
});

router.put('/coupons/:id', async (req, res, next) => {
  try {
    const coupon = await couponService.updateCoupon(req.params.id, req.body);
    if (!coupon) throw notFound('Không tìm thấy mã giảm giá để cập nhật');
    aiChatService.invalidateStoreCache();
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'UPDATE_VOUCHER',
      targetType: 'coupon',
      targetId: String(coupon.couponId || coupon.id || req.params.id),
      summary: `Cập nhật voucher "${coupon.code}" (${coupon.isActive ? 'kích hoạt' : 'tạm tắt'})`
    });
    return res.status(200).json({
      success: true,
      message: 'Cập nhật mã giảm giá thành công!',
      data: coupon
    });
  } catch (error) {
    next(error);
  }
});

router.delete('/coupons/:id', async (req, res, next) => {
  try {
    const existing = await couponService.listAdminCoupons().then(
      list => list.find(c => Number(c.couponId || c.id) === Number(req.params.id))
    ).catch(() => null);
    await couponService.deleteCoupon(req.params.id);
    aiChatService.invalidateStoreCache();
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'DELETE_VOUCHER',
      targetType: 'coupon',
      targetId: String(req.params.id),
      summary: `Xóa voucher ${existing ? `"${existing.code}"` : `#${req.params.id}`}`
    });
    return res.status(200).json({
      success: true,
      message: 'Đã xóa mã giảm giá thành công!'
    });
  } catch (error) {
    next(error);
  }
});


// =====================================================================
// 9. QUẢN LÝ ĐIỂM TÍCH LŨY, NHIỆM VỤ & QUÀ ĐỔI (ADMIN + AUDIT LOG)
// =====================================================================
router.get('/loyalty/dashboard', async (req, res, next) => {
  try {
    const data = await loyaltyService.getAdminDashboard();
    return ok(res, data, 'OK');
  } catch (error) {
    next(error);
  }
});

router.put('/loyalty/config', async (req, res, next) => {
  try {
    const cfg = await loyaltyService.updateConfig(req.body || {});
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'UPDATE_LOYALTY_CONFIG',
      targetType: 'loyalty_config',
      targetId: 'loyalty_config',
      summary: `Cập nhật cấu hình điểm tích lũy: welcome=${cfg.welcome_first_login_points}, login=${cfg.daily_login_points}, browse15s=${cfg.daily_browse_15s_points}, order=${cfg.order_placed_points}, delivered=${cfg.order_delivered_points}`
    });
    return ok(res, cfg, 'Cập nhật cấu hình điểm thưởng thành công!');
  } catch (error) {
    next(error);
  }
});

router.post('/loyalty/missions', async (req, res, next) => {
  try {
    const createdMission = await loyaltyService.createMission(req.body || {});
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'CREATE_LOYALTY_MISSION',
      targetType: 'loyalty_mission',
      targetId: String(createdMission.id),
      summary: `Tạo nhiệm vụ "${createdMission.title}" (${createdMission.code}, +${createdMission.points_reward} điểm)`
    });
    return created(res, createdMission, 'Tạo nhiệm vụ tích điểm thành công!');
  } catch (error) {
    next(error);
  }
});

router.put('/loyalty/missions/:id', async (req, res, next) => {
  try {
    const updated = await loyaltyService.updateMission(req.params.id, req.body || {});
    if (!updated) throw notFound('Không tìm thấy nhiệm vụ');
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'UPDATE_LOYALTY_MISSION',
      targetType: 'loyalty_mission',
      targetId: String(updated.id),
      summary: `Cập nhật nhiệm vụ "${updated.title}" (${updated.code}, ${updated.points_reward} điểm, active=${updated.is_active})`
    });
    return ok(res, updated, 'Cập nhật nhiệm vụ thành công!');
  } catch (error) {
    next(error);
  }
});

router.delete('/loyalty/missions/:id', async (req, res, next) => {
  try {
    const deleted = await loyaltyService.deleteMission(req.params.id);
    if (!deleted) throw notFound('Không tìm thấy nhiệm vụ để xóa');
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'DELETE_LOYALTY_MISSION',
      targetType: 'loyalty_mission',
      targetId: String(req.params.id),
      summary: `Xóa nhiệm vụ "${deleted.title || ''}" (${deleted.code || ''})`
    });
    return ok(res, deleted, 'Đã xóa nhiệm vụ thành công!');
  } catch (error) {
    next(error);
  }
});

router.post('/loyalty/rewards', async (req, res, next) => {
  try {
    const createdItem = await loyaltyService.createReward(req.body || {});
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'CREATE_LOYALTY_REWARD',
      targetType: 'loyalty_reward',
      targetId: String(createdItem.id),
      summary: `Tạo quà đổi điểm "${createdItem.title}" (${createdItem.reward_type}, ${createdItem.points_cost} điểm)`
    });
    return created(res, createdItem, 'Tạo quà đổi điểm thành công!');
  } catch (error) {
    next(error);
  }
});

router.put('/loyalty/rewards/:id', async (req, res, next) => {
  try {
    const updated = await loyaltyService.updateReward(req.params.id, req.body || {});
    if (!updated) throw notFound('Không tìm thấy quà đổi điểm');
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'UPDATE_LOYALTY_REWARD',
      targetType: 'loyalty_reward',
      targetId: String(updated.id),
      summary: `Cập nhật quà đổi "${updated.title}" (${updated.points_cost} điểm, active=${updated.is_active})`
    });
    return ok(res, updated, 'Cập nhật quà đổi điểm thành công!');
  } catch (error) {
    next(error);
  }
});

router.delete('/loyalty/rewards/:id', async (req, res, next) => {
  try {
    const deleted = await loyaltyService.deleteReward(req.params.id);
    if (!deleted) throw notFound('Không tìm thấy quà đổi điểm để xóa');
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'DELETE_LOYALTY_REWARD',
      targetType: 'loyalty_reward',
      targetId: String(req.params.id),
      summary: `Xóa quà đổi điểm #${req.params.id} "${deleted.title || ''}"`
    });
    return ok(res, deleted, 'Đã xóa quà đổi điểm thành công!');
  } catch (error) {
    next(error);
  }
});

router.post('/loyalty/adjust-points', async (req, res, next) => {
  try {
    const targetUserId = req.body?.user_id ?? req.body?.userId;
    const deltaPoints = req.body?.delta_points ?? req.body?.deltaPoints;
    const reason = req.body?.reason ?? req.body?.note ?? '';
    const result = await loyaltyService.adjustUserPoints({
      targetUserId,
      deltaPoints,
      reason,
      adminEmail: req.dbUser?.Email || ''
    });
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'ADJUST_LOYALTY_POINTS',
      targetType: 'user',
      targetId: String(result.user_id),
      summary: `Điều chỉnh điểm user #${result.user_id}: ${result.delta_points > 0 ? `+${result.delta_points}` : result.delta_points} điểm (${result.previous_balance} -> ${result.balance_after}). Lý do: ${reason}`
    });
    return ok(res, result, 'Điều chỉnh điểm tích lũy thành công!');
  } catch (error) {
    next(error);
  }
});

router.get('/loyalty/users/:id/transactions', async (req, res, next) => {
  try {
    const data = await loyaltyService.getUserTransactions(req.params.id, req.query.limit);
    return ok(res, data, 'OK');
  } catch (error) {
    next(error);
  }
});

router.put('/loyalty/redemptions/:id/status', async (req, res, next) => {
  try {
    const updated = await loyaltyService.updateRedemptionStatus(req.params.id, req.body?.status);
    if (!updated) throw notFound('Không tìm thấy lượt đổi quà');
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'UPDATE_LOYALTY_REDEMPTION',
      targetType: 'loyalty_redemption',
      targetId: String(updated.id),
      summary: `Cập nhật trạng thái đổi quà #${updated.id} (${updated.redemption_code || updated.order_code || updated.reward_title}) -> ${updated.status}`
    });
    return ok(res, updated, 'Đã cập nhật trạng thái xử lý đổi quà!');
  } catch (error) {
    next(error);
  }
});

module.exports = router;
