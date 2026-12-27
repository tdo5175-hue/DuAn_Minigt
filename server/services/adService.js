/**
 * STORE ADS SERVICE — QUẢN LÝ QUẢNG CÁO THEO THỨ TỰ & THỜI HẠN (GIỜ VIỆT NAM UTC+7)
 */
const db = require('../config/db');
const { badRequest } = require('../utils/http');

let _adsSchemaPromise = null;
async function ensureAdsSchema() {
  if (!db.shouldRunRuntimeDdl()) return;
  if (!_adsSchemaPromise) {
    _adsSchemaPromise = db.query(`
      CREATE TABLE IF NOT EXISTS store_ads (
        id SERIAL PRIMARY KEY,
        title TEXT NULL DEFAULT '',
        image_url TEXT NOT NULL,
        link_url TEXT NULL DEFAULT '',
        sort_order INTEGER NOT NULL DEFAULT 1,
        start_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        end_at TIMESTAMPTZ NULL,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_store_ads_active_sort
        ON store_ads (is_active, sort_order ASC, id ASC);
      ALTER TABLE store_ads ADD COLUMN IF NOT EXISTS display_width INTEGER NOT NULL DEFAULT 640;
      ALTER TABLE store_ads ADD COLUMN IF NOT EXISTS aspect_ratio VARCHAR(20) NOT NULL DEFAULT 'auto';
      ALTER TABLE store_ads ADD COLUMN IF NOT EXISTS image_fit VARCHAR(16) NOT NULL DEFAULT 'contain';
    `).catch((err) => {
      _adsSchemaPromise = null;
      console.warn('[ADS SCHEMA INIT]:', err.message);
    });
  }
  return _adsSchemaPromise;
}

function parseVnDateInput(val, isEndOfDay = false) {
  if (val === undefined) return undefined;
  if (val === null || String(val).trim() === '') return null;
  const s = String(val).trim();
  const isoDate = /^\d{4}-\d{2}-\d{2}$/.test(s)
    ? `${s}T${isEndOfDay ? '23:59:59.999' : '00:00:00.000'}+07:00`
    : s;
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) {
    throw badRequest(`Định dạng ngày giờ không hợp lệ: "${s}"`);
  }
  return d;
}

function resolveAdWindow(payload = {}, existing = null) {
  const rawStart = payload.start_at !== undefined ? payload.start_at : payload.startAt;
  const rawEnd = payload.end_at !== undefined ? payload.end_at : payload.endAt;
  const rawDays = payload.duration_days !== undefined ? payload.duration_days : payload.durationDays;

  const hasExplicitStart = rawStart !== undefined && rawStart !== null && String(rawStart).trim() !== '';
  let startAt = hasExplicitStart
    ? parseVnDateInput(rawStart, false)
    : (existing?.start_at ? new Date(existing.start_at) : null);

  let endAt = null;
  let durationDays = null;

  if (rawEnd !== undefined && rawEnd !== null && String(rawEnd).trim() !== '') {
    endAt = parseVnDateInput(rawEnd, true);
  } else if (rawEnd !== undefined) {
    endAt = null;
  } else if (rawDays !== undefined && rawDays !== null && String(rawDays).trim() !== '') {
    const days = parseInt(rawDays, 10);
    if (!Number.isInteger(days) || days < 1 || days > 3650) {
      throw badRequest('duration_days phải là số nguyên từ 1 đến 3650 ngày');
    }
    if (startAt) {
      endAt = new Date(startAt.getTime() + days * 86400000);
    } else {
      // Evaluate DB NOW() + duration_days in SQL to avoid host/DB clock skew.
      durationDays = days;
    }
  } else {
    endAt = existing ? (existing.end_at ? new Date(existing.end_at) : null) : null;
  }

  if (startAt && endAt && endAt.getTime() < startAt.getTime()) {
    throw badRequest('Thời gian kết thúc quảng cáo phải sau thời gian bắt đầu');
  }
  return { startAt, endAt, durationDays };
}

const ALLOWED_AD_ASPECT_RATIOS = ['auto', '16/9', '4/3', '1/1', '4/5', '9/16'];

function normalizeAdSizing(payload = {}, existing = null) {
  const rawW = payload.display_width !== undefined ? payload.display_width : payload.displayWidth;
  const fallbackW = Number(existing?.display_width ?? existing?.displayWidth ?? 640) || 640;
  const parsedW = rawW !== undefined && rawW !== null && String(rawW).trim() !== '' ? parseInt(rawW, 10) : fallbackW;
  const displayWidth = Number.isFinite(parsedW) ? Math.max(320, Math.min(1080, parsedW)) : 640;

  const rawRatio = payload.aspect_ratio !== undefined ? payload.aspect_ratio : payload.aspectRatio;
  const fallbackRatio = String(existing?.aspect_ratio ?? existing?.aspectRatio ?? 'auto').trim();
  const candRatio = rawRatio !== undefined && rawRatio !== null ? String(rawRatio).trim() : fallbackRatio;
  const aspectRatio = ALLOWED_AD_ASPECT_RATIOS.includes(candRatio) ? candRatio : 'auto';

  const rawFit = payload.image_fit !== undefined ? payload.image_fit : payload.imageFit;
  const fallbackFit = String(existing?.image_fit ?? existing?.imageFit ?? 'contain').trim().toLowerCase();
  const candFit = rawFit !== undefined && rawFit !== null ? String(rawFit).trim().toLowerCase() : fallbackFit;
  const imageFit = candFit === 'cover' ? 'cover' : 'contain';

  return { displayWidth, aspectRatio, imageFit };
}

function mapAd(r) {
  if (!r) return null;
  const startAt = r.start_at ?? r.startAt ?? null;
  const endAt = r.end_at ?? r.endAt ?? null;
  const isActive = r.is_active !== undefined ? Boolean(r.is_active) : Boolean(r.isActive);
  const nowMs = Date.now();
  const startOk = !startAt || new Date(startAt).getTime() <= nowMs;
  const endOk = !endAt || new Date(endAt).getTime() >= nowMs;
  const isCurrentlyLive = r.db_is_currently_live !== undefined && r.db_is_currently_live !== null
    ? Boolean(r.db_is_currently_live)
    : (isActive && startOk && endOk);
  const displayWidth = Math.max(320, Math.min(1080, parseInt(r.display_width ?? r.displayWidth, 10) || 640));
  const rawRatio = String(r.aspect_ratio ?? r.aspectRatio ?? 'auto').trim();
  const aspectRatio = ALLOWED_AD_ASPECT_RATIOS.includes(rawRatio) ? rawRatio : 'auto';
  const imageFit = String(r.image_fit ?? r.imageFit ?? 'contain').trim().toLowerCase() === 'cover' ? 'cover' : 'contain';

  return {
    id: Number(r.id),
    title: r.title || '',
    image_url: r.image_url || '',
    imageUrl: r.image_url || '',
    link_url: r.link_url || '',
    linkUrl: r.link_url || '',
    sort_order: Number(r.sort_order ?? 1),
    sortOrder: Number(r.sort_order ?? 1),
    display_width: displayWidth,
    displayWidth,
    aspect_ratio: aspectRatio,
    aspectRatio,
    image_fit: imageFit,
    imageFit,
    start_at: startAt,
    startAt,
    end_at: endAt,
    endAt,
    start_at_vn: r.start_at_vn || null,
    end_at_vn: r.end_at_vn || null,
    is_active: isActive,
    isActive,
    is_currently_live: isCurrentlyLive,
    created_at: r.created_at || null,
    updated_at: r.updated_at || null
  };
}

const AD_SELECT = `
  SELECT *,
    TO_CHAR(start_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD HH24:MI:SS') AS start_at_vn,
    TO_CHAR(end_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD HH24:MI:SS') AS end_at_vn,
    (is_active = TRUE AND (start_at IS NULL OR start_at <= NOW()) AND (end_at IS NULL OR end_at >= NOW())) AS db_is_currently_live
  FROM store_ads
`;

async function listActiveAds() {
  await ensureAdsSchema();
  const res = await db.query(`
    ${AD_SELECT}
    WHERE is_active = TRUE
      AND (start_at IS NULL OR start_at <= NOW())
      AND (end_at IS NULL OR end_at >= NOW())
    ORDER BY sort_order ASC, id ASC
  `);
  return (res.recordset || []).map(mapAd);
}

async function listAdminAds() {
  await ensureAdsSchema();
  const res = await db.query(`${AD_SELECT} ORDER BY sort_order ASC, id ASC`);
  return (res.recordset || []).map(mapAd);
}

async function createAd(payload = {}) {
  await ensureAdsSchema();
  const title = payload.title != null ? String(payload.title).trim().slice(0, 200) : '';
  const imageUrl = String(payload.image_url ?? payload.imageUrl ?? '').trim();
  const linkUrl = String(payload.link_url ?? payload.linkUrl ?? '').trim().slice(0, 500);
  const isActive = payload.is_active !== undefined
    ? Boolean(payload.is_active)
    : (payload.isActive !== undefined ? Boolean(payload.isActive) : true);

  if (!imageUrl) throw badRequest('Vui lòng cung cấp ảnh quảng cáo');

  let sortOrder = parseInt(payload.sort_order ?? payload.sortOrder, 10);
  if (!Number.isFinite(sortOrder) || sortOrder < 1) {
    const maxRes = await db.query('SELECT COALESCE(MAX(sort_order), 0) + 1 AS next_sort FROM store_ads');
    sortOrder = Number(maxRes.recordset?.[0]?.next_sort ?? 1) || 1;
  }

  const { startAt, endAt, durationDays } = resolveAdWindow(payload, null);
  const { displayWidth, aspectRatio, imageFit } = normalizeAdSizing(payload, null);
  const res = await db.query(`
    INSERT INTO store_ads (title, image_url, link_url, sort_order, display_width, aspect_ratio, image_fit, start_at, end_at, is_active, created_at, updated_at)
    VALUES (
      @title,
      @imageUrl,
      @linkUrl,
      @sortOrder,
      @displayWidth,
      @aspectRatio,
      @imageFit,
      COALESCE(@startAt::timestamptz, NOW()),
      CASE
        WHEN @endAt::timestamptz IS NOT NULL THEN @endAt::timestamptz
        WHEN @durationDays::int IS NOT NULL THEN COALESCE(@startAt::timestamptz, NOW()) + (@durationDays::int * INTERVAL '1 day')
        ELSE NULL
      END,
      @isActive,
      NOW(),
      NOW()
    )
    RETURNING *,
      TO_CHAR(start_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD HH24:MI:SS') AS start_at_vn,
      TO_CHAR(end_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD HH24:MI:SS') AS end_at_vn,
      (is_active = TRUE AND (start_at IS NULL OR start_at <= NOW()) AND (end_at IS NULL OR end_at >= NOW())) AS db_is_currently_live
  `, { title, imageUrl, linkUrl, sortOrder, displayWidth, aspectRatio, imageFit, startAt, endAt, durationDays, isActive });

  return mapAd(res.recordset?.[0]);
}

async function updateAd(id, payload = {}) {
  await ensureAdsSchema();
  const adId = parseInt(id, 10);
  if (!adId || adId < 1) throw badRequest('ID quảng cáo không hợp lệ');

  const curRes = await db.query('SELECT * FROM store_ads WHERE id = @id LIMIT 1', { id: adId });
  const existing = curRes.recordset?.[0];
  if (!existing) return null;

  const title = payload.title !== undefined
    ? (payload.title != null ? String(payload.title).trim().slice(0, 200) : '')
    : (existing.title || '');
  const imageUrl = (payload.image_url !== undefined || payload.imageUrl !== undefined)
    ? String(payload.image_url ?? payload.imageUrl ?? '').trim()
    : existing.image_url;
  const linkUrl = (payload.link_url !== undefined || payload.linkUrl !== undefined)
    ? String(payload.link_url ?? payload.linkUrl ?? '').trim().slice(0, 500)
    : existing.link_url;
  const rawSort = payload.sort_order ?? payload.sortOrder;
  const sortOrder = rawSort !== undefined && Number.isFinite(Number(rawSort))
    ? Math.max(1, parseInt(rawSort, 10))
    : Number(existing.sort_order || 1);
  const isActive = payload.is_active !== undefined
    ? Boolean(payload.is_active)
    : (payload.isActive !== undefined ? Boolean(payload.isActive) : Boolean(existing.is_active));

  if (!imageUrl) throw badRequest('Ảnh quảng cáo không được để trống');

  const { startAt, endAt, durationDays } = resolveAdWindow(payload, existing);
  const { displayWidth, aspectRatio, imageFit } = normalizeAdSizing(payload, existing);
  const res = await db.query(`
    UPDATE store_ads
    SET title = @title,
        image_url = @imageUrl,
        link_url = @linkUrl,
        sort_order = @sortOrder,
        display_width = @displayWidth,
        aspect_ratio = @aspectRatio,
        image_fit = @imageFit,
        start_at = COALESCE(@startAt::timestamptz, start_at, NOW()),
        end_at = CASE
          WHEN @endAt::timestamptz IS NOT NULL THEN @endAt::timestamptz
          WHEN @durationDays::int IS NOT NULL THEN COALESCE(@startAt::timestamptz, start_at, NOW()) + (@durationDays::int * INTERVAL '1 day')
          ELSE @endAt::timestamptz
        END,
        is_active = @isActive,
        updated_at = NOW()
    WHERE id = @id
    RETURNING *,
      TO_CHAR(start_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD HH24:MI:SS') AS start_at_vn,
      TO_CHAR(end_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD HH24:MI:SS') AS end_at_vn,
      (is_active = TRUE AND (start_at IS NULL OR start_at <= NOW()) AND (end_at IS NULL OR end_at >= NOW())) AS db_is_currently_live
  `, { id: adId, title, imageUrl, linkUrl, sortOrder, displayWidth, aspectRatio, imageFit, startAt, endAt, durationDays, isActive });

  return mapAd(res.recordset?.[0]);
}

async function reorderAds(orderedIds = []) {
  await ensureAdsSchema();
  const ids = (Array.isArray(orderedIds) ? orderedIds : [])
    .map(x => parseInt(x, 10))
    .filter(n => Number.isInteger(n) && n > 0);
  const uniqIds = [...new Set(ids)];
  if (!uniqIds.length) throw badRequest('Danh sách orderedIds không hợp lệ');

  await db.withTransaction(async (q) => {
    const allRes = await q('SELECT id FROM store_ads ORDER BY sort_order ASC, id ASC');
    const existingIds = (allRes.recordset || []).map(r => Number(r.id));
    const finalOrder = [...uniqIds.filter(id => existingIds.includes(id)), ...existingIds.filter(id => !uniqIds.includes(id))];
    for (let i = 0; i < finalOrder.length; i++) {
      await q('UPDATE store_ads SET sort_order = @ord, updated_at = NOW() WHERE id = @id', {
        ord: i + 1,
        id: finalOrder[i]
      });
    }
  });
  return listAdminAds();
}

async function deleteAd(id) {
  await ensureAdsSchema();
  const adId = parseInt(id, 10);
  if (!adId || adId < 1) throw badRequest('ID quảng cáo không hợp lệ');
  const res = await db.query('DELETE FROM store_ads WHERE id = @id RETURNING id, title', { id: adId });
  return res.recordset?.[0] || null;
}

module.exports = {
  ensureAdsSchema,
  listActiveAds,
  listAdminAds,
  createAd,
  updateAd,
  reorderAds,
  deleteAd
};
