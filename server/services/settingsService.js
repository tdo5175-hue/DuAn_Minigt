/**
 * SETTINGS SERVICE — cấu hình cửa hàng lưu trong bảng Settings (cache 60s)
 */
const db = require('../config/db');

const PUBLIC_KEYS = [
  'store_name', 'store_hotline', 'store_email', 'store_address',
  'shipping_fee', 'free_shipping_threshold', 'deposit_rate', 'preorder_deadline',
  'bank_id', 'bank_name', 'bank_account_no', 'bank_account_name', 'announcement',
  'store_theme_config', 'store_menu_config'
];
const JSON_KEYS = ['store_theme_config', 'store_menu_config', 'custom_ribbon_presets', 'custom_ribbon_logos'];
const EDITABLE_KEYS = [
  ...PUBLIC_KEYS,
  'low_stock_threshold',
  'newsletter_batch_name',
  'newsletter_mail_subject',
  'newsletter_mail_body',
  'custom_ribbon_presets',
  'custom_ribbon_logos'
];
const NUMERIC_KEYS = ['shipping_fee', 'free_shipping_threshold', 'deposit_rate', 'low_stock_threshold'];
const LONG_TEXT_KEYS = ['newsletter_mail_body', 'store_theme_config', 'store_menu_config', 'custom_ribbon_presets', 'custom_ribbon_logos'];

const ALLOWED_THEME_KEYS = ['default', 'christmas', 'tet', 'f1_racing', 'halloween', 'black_friday'];
const DEFAULT_THEME_CONFIG = {
  theme_key: 'default',
  enable_effects: false,
  theme_chatbot: true
};
const DEFAULT_MENU_CONFIG = {
  layout_preset: 'classic_showroom',
  items: [
    { id: 'home', label: 'Trang chủ', href: '#home', type: 'scroll', visible: true, order: 1 },
    { id: 'preorder', label: 'Pre-Order 2026', href: '#catalog', filterTag: 'pre_order', badge: 'HOT', visible: true, order: 2 },
    { id: 'lbwk', label: 'Liberty Walk LBWK', href: '#catalog', filterTag: 'lbwk', visible: true, order: 3 },
    { id: 'f1', label: 'IMSA GT3 & F1', href: '#catalog', filterTag: 'f1', visible: true, order: 4 },
    { id: 'chase', label: 'Secret Chase', href: '#catalog', filterTag: 'chase', visible: true, order: 5 },
    { id: 'utility', label: 'Tiện ích 1:64', href: '#collector-tools', type: 'scroll', visible: true, order: 6 },
    { id: 'spx', label: 'Tra cứu SPX', href: 'https://spx.vn/vi', external: true, visible: true, order: 7 }
  ],
  hero_banner: {
    title: 'MINI GT STORE BIÊN HÒA',
    subtitle: 'Mô hình xe Die-cast 1:64 chính hãng TSM-Model, LBWK & Pop Race',
    image_url: 'image/hero-banner.jpg',
    cta_label: 'Khám phá Showroom',
    cta_link: '#catalog'
  }
};

function normalizeThemeConfig(raw, { strict = false, reset = false } = {}) {
  if (reset || !raw) return { ...DEFAULT_THEME_CONFIG };
  let obj = raw;
  if (typeof obj === 'string') {
    try { obj = JSON.parse(obj); } catch (_) { obj = {}; }
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) obj = {};

  const rawKey = String(obj.theme_key ?? obj.themeKey ?? 'default').trim().toLowerCase();
  if (strict && !ALLOWED_THEME_KEYS.includes(rawKey)) {
    const err = new Error(`Chủ đề giao diện "${rawKey}" không hợp lệ (hỗ trợ: ${ALLOWED_THEME_KEYS.join(', ')})`);
    err.status = 400;
    throw err;
  }
  const themeKey = ALLOWED_THEME_KEYS.includes(rawKey) ? rawKey : 'default';
  const rawEffects = obj.enable_effects ?? obj.enableEffects;
  const rawChatbot = obj.theme_chatbot ?? obj.themeChatbot;

  return {
    theme_key: themeKey,
    enable_effects: rawEffects !== undefined ? Boolean(rawEffects) : (themeKey !== 'default'),
    theme_chatbot: rawChatbot !== undefined ? Boolean(rawChatbot) : true
  };
}

function normalizeMenuConfig(raw) {
  let obj = raw;
  if (typeof obj === 'string') {
    try { obj = JSON.parse(obj); } catch (_) { obj = {}; }
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) obj = {};

  const layoutPreset = String(obj.layout_preset ?? obj.layoutPreset ?? DEFAULT_MENU_CONFIG.layout_preset)
    .trim().slice(0, 60) || DEFAULT_MENU_CONFIG.layout_preset;

  const rawItems = Array.isArray(obj.items) ? obj.items : DEFAULT_MENU_CONFIG.items;
  const items = rawItems
    .filter(it => it && typeof it === 'object')
    .slice(0, 30)
    .map((it, idx) => ({
      id: String(it.id || `menu_${idx + 1}`).trim().slice(0, 40),
      label: String(it.label || '').trim().slice(0, 80) || `Mục ${idx + 1}`,
      href: String(it.href || '#catalog').trim().slice(0, 300),
      ...(it.type ? { type: String(it.type).trim().slice(0, 30) } : {}),
      ...(it.filterTag ? { filterTag: String(it.filterTag).trim().slice(0, 40) } : {}),
      ...(it.badge ? { badge: String(it.badge).trim().slice(0, 20) } : {}),
      ...(it.external ? { external: true } : {}),
      visible: it.visible !== false,
      order: Number.isFinite(Number(it.order)) ? Number(it.order) : (idx + 1)
    }))
    .sort((a, b) => a.order - b.order);

  const hb = (obj.hero_banner && typeof obj.hero_banner === 'object') ? obj.hero_banner : {};
  const heroBanner = {
    title: String(hb.title ?? DEFAULT_MENU_CONFIG.hero_banner.title).trim().slice(0, 160),
    subtitle: String(hb.subtitle ?? DEFAULT_MENU_CONFIG.hero_banner.subtitle).trim().slice(0, 300),
    image_url: String(hb.image_url ?? hb.imageUrl ?? DEFAULT_MENU_CONFIG.hero_banner.image_url).trim().slice(0, 500),
    cta_label: String(hb.cta_label ?? hb.ctaLabel ?? DEFAULT_MENU_CONFIG.hero_banner.cta_label).trim().slice(0, 60),
    cta_link: String(hb.cta_link ?? hb.ctaLink ?? DEFAULT_MENU_CONFIG.hero_banner.cta_link).trim().slice(0, 300)
  };

  return { layout_preset: layoutPreset, items, hero_banner: heroBanner };
}

const DEFAULT_SETTINGS = {
  store_name: 'MINI GT STORE BIÊN HÒA',
  store_hotline: '0981.903.400',
  store_email: 'quocthinh.admin@minigt.vn',
  store_address: '38/2 Võ Thị Sáu, P. Quyết Thắng, TP. Biên Hòa, Đồng Nai',
  shipping_fee: 11000,
  free_shipping_threshold: 1000000,
  deposit_rate: 0.3,
  low_stock_threshold: 5,
  preorder_deadline: 'Tháng 12/2026',
  bank_id: 'MB',
  bank_name: 'Ngân hàng Quân Đội (MB Bank)',
  bank_account_no: '87654321082007',
  bank_account_name: 'DO QUOC THINH',
  announcement: 'Chào mừng bạn đến với MINI GT STORE BIÊN HÒA - Hệ thống phân phối mô hình tĩnh 1:64 chính hãng!',
  store_theme_config: { ...DEFAULT_THEME_CONFIG },
  store_menu_config: JSON.parse(JSON.stringify(DEFAULT_MENU_CONFIG)),
  custom_ribbon_presets: [],
  custom_ribbon_logos: [],
  newsletter_batch_name: 'Đợt mở cọc MINI GT & LBWK sắp tới',
  newsletter_mail_subject: '[MINI GT BIÊN HÒA] Xác nhận đăng ký nhận lịch mở cọc — {batch_name}',
  newsletter_mail_body: [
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
  ].join('\n')
};

function normalizeRibbonPresets(raw) {
  let arr = raw;
  if (typeof arr === 'string') {
    try { arr = JSON.parse(arr); } catch (_) { arr = []; }
  }
  if (!Array.isArray(arr)) return [];
  const out = [];
  const seen = new Set();
  for (const it of arr) {
    if (!it || typeof it !== 'object') continue;
    const label = String(it.label || '').trim().slice(0, 32);
    if (!label) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const color = String(it.color || '#e10600').trim().slice(0, 20) || '#e10600';
    const rawRot = Number(it.rot);
    const rot = Number.isFinite(rawRot) ? Math.max(-90, Math.min(90, Math.round(rawRot))) : 45;
    out.push({ label, color, rot });
    if (out.length >= 50) break;
  }
  return out;
}

function normalizeRibbonLogos(raw) {
  let arr = raw;
  if (typeof arr === 'string') {
    try { arr = JSON.parse(arr); } catch (_) { arr = []; }
  }
  if (!Array.isArray(arr)) return [];
  const out = [];
  const seen = new Set();
  for (const it of arr) {
    if (!it || typeof it !== 'object') continue;
    const url = String(it.url || it.src || '').trim().slice(0, 500);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    const label = String(it.label || 'Logo tùy chỉnh').trim().slice(0, 40) || 'Logo tùy chỉnh';
    const w = Math.max(16, Math.min(160, parseInt(it.w, 10) || 64));
    const h = Math.max(12, Math.min(90, parseInt(it.h, 10) || 24));
    const orient = it.orient === 'diagonal' ? 'diagonal' : 'horizontal';
    const rawRot = Number(it.rot);
    const rot = Number.isFinite(rawRot) ? Math.max(-90, Math.min(90, Math.round(rawRot))) : (orient === 'diagonal' ? 45 : 0);
    out.push({ url, label, w, h, orient, rot });
    if (out.length >= 50) break;
  }
  return out;
}

let ensuredTextCol = false;
async function ensureSettingsTextColumn() {
  if (ensuredTextCol) return;
  try {
    await db.query('ALTER TABLE Settings ALTER COLUMN SettingValue TYPE TEXT');
    ensuredTextCol = true;
  } catch (_) {}
}

let cache = null;
let cacheAt = 0;

async function getAll(force = false) {
  if (!force && cache && Date.now() - cacheAt < 3000) return cache;
  const out = { ...DEFAULT_SETTINGS };
  try {
    const r = await db.query('SELECT SettingKey, SettingValue FROM Settings');
    for (const row of (r.recordset || [])) {
      const k = row.SettingKey || row.settingkey;
      const v = row.SettingValue ?? row.settingvalue;
      if (k) {
        if (k === 'store_theme_config') {
          out[k] = normalizeThemeConfig(v);
        } else if (k === 'store_menu_config') {
          out[k] = normalizeMenuConfig(v);
        } else if (k === 'custom_ribbon_presets') {
          out[k] = normalizeRibbonPresets(v);
        } else if (k === 'custom_ribbon_logos') {
          out[k] = normalizeRibbonLogos(v);
        } else {
          out[k] = NUMERIC_KEYS.includes(k) ? (Number(v) || 0) : v;
        }
      }
    }
  } catch (err) {
    console.warn('Lỗi đọc bảng Settings từ DB, dùng cấu hình mặc định:', err.message);
  }
  cache = out;
  cacheAt = Date.now();
  return out;
}

async function getPublic() {
  const all = await getAll(true);
  const pub = {};
  for (const k of PUBLIC_KEYS) pub[k] = all[k] ?? null;
  return pub;
}

async function update(values) {
  await ensureSettingsTextColumn();
  const entries = Object.entries(values || {}).filter(([k]) => EDITABLE_KEYS.includes(k));
  for (const [k, v] of entries) {
    let val;
    if (k === 'store_theme_config') {
      val = JSON.stringify(normalizeThemeConfig(v, { strict: true }));
    } else if (k === 'store_menu_config') {
      val = JSON.stringify(normalizeMenuConfig(v));
    } else if (k === 'custom_ribbon_presets') {
      val = JSON.stringify(normalizeRibbonPresets(v));
    } else if (k === 'custom_ribbon_logos') {
      val = JSON.stringify(normalizeRibbonLogos(v));
    } else {
      const maxLen = LONG_TEXT_KEYS.includes(k) ? 10000 : 1000;
      val = v === null || v === undefined ? '' : String(v).trim().slice(0, maxLen);
    }
    if (NUMERIC_KEYS.includes(k)) {
      const n = Number(val);
      if (!Number.isFinite(n) || n < 0) {
        const e = new Error(`Giá trị "${k}" phải là số không âm`); e.status = 400; throw e;
      }
      if (k === 'deposit_rate' && n > 1) {
        const e = new Error('Tỉ lệ cọc phải trong khoảng 0 – 1 (VD: 0.3 = 30%)'); e.status = 400; throw e;
      }
      val = String(n);
    }
    await db.query(`
      INSERT INTO Settings (SettingKey, SettingValue, UpdatedAt)
      VALUES (@k, @v, NOW())
      ON CONFLICT (SettingKey)
      DO UPDATE SET SettingValue = EXCLUDED.SettingValue, UpdatedAt = NOW()
    `, { k, v: val });
  }
  return getAll(true);
}

function shippingFeeFor(settings, method, subtotal) {
  if (method === 'PICKUP') return 0;
  const threshold = Number(settings.free_shipping_threshold) || 0;
  if (threshold > 0 && subtotal >= threshold) return 0;
  return Number(settings.shipping_fee) || 0;
}

function buildVietQr(settings, amount, orderCode) {
  if (!settings.bank_id || !settings.bank_account_no) return null;
  const content = `MINI GT ${orderCode}`;
  return {
    bankId: settings.bank_id,
    bankName: settings.bank_name,
    accountNo: settings.bank_account_no,
    accountName: settings.bank_account_name,
    amount,
    content,
    qrUrl: `https://img.vietqr.io/image/${encodeURIComponent(settings.bank_id)}-${encodeURIComponent(settings.bank_account_no)}-compact2.png?amount=${Math.round(amount)}&addInfo=${encodeURIComponent(content)}&accountName=${encodeURIComponent(settings.bank_account_name || '')}`
  };
}

async function updateAppearance(payload = {}) {
  const isReset = Boolean(payload.reset) || String(payload.action || '').toLowerCase() === 'reset';
  const current = await getAll(true);
  const nextValues = {};

  if (isReset) {
    nextValues.store_theme_config = { ...DEFAULT_THEME_CONFIG };
    if (payload.resetMenu === true || payload.reset_menu === true) {
      nextValues.store_menu_config = JSON.parse(JSON.stringify(DEFAULT_MENU_CONFIG));
    }
  } else {
    const rawTheme = payload.store_theme_config || (
      (payload.theme_key !== undefined || payload.themeKey !== undefined ||
       payload.enable_effects !== undefined || payload.enableEffects !== undefined ||
       payload.theme_chatbot !== undefined || payload.themeChatbot !== undefined)
        ? { ...(current.store_theme_config || DEFAULT_THEME_CONFIG), ...payload }
        : null
    );
    if (rawTheme) {
      nextValues.store_theme_config = normalizeThemeConfig(rawTheme, { strict: true });
    }

    const rawMenu = payload.store_menu_config || (
      (payload.layout_preset !== undefined || payload.layoutPreset !== undefined ||
       payload.items !== undefined || payload.hero_banner !== undefined || payload.heroBanner !== undefined)
        ? { ...(current.store_menu_config || DEFAULT_MENU_CONFIG), ...payload }
        : null
    );
    if (rawMenu) {
      nextValues.store_menu_config = normalizeMenuConfig(rawMenu);
    }
  }

  if (!Object.keys(nextValues).length) {
    const err = new Error('Thiếu dữ liệu store_theme_config hoặc store_menu_config để cập nhật');
    err.status = 400;
    throw err;
  }

  const updated = await update(nextValues);
  return {
    store_theme_config: updated.store_theme_config,
    store_menu_config: updated.store_menu_config
  };
}

module.exports = {
  getAll,
  getSettings: getAll,
  getPublic,
  update,
  updateAppearance,
  normalizeThemeConfig,
  normalizeMenuConfig,
  shippingFeeFor,
  buildVietQr,
  EDITABLE_KEYS,
  ALLOWED_THEME_KEYS,
  DEFAULT_THEME_CONFIG,
  DEFAULT_MENU_CONFIG
};
