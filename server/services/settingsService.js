/**
 * SETTINGS SERVICE — cấu hình cửa hàng lưu trong bảng Settings (cache 60s)
 */
const db = require('../config/db');

const PUBLIC_KEYS = [
  'store_name', 'store_hotline', 'store_email', 'store_address',
  'shipping_fee', 'free_shipping_threshold', 'deposit_rate', 'preorder_deadline',
  'bank_id', 'bank_name', 'bank_account_no', 'bank_account_name', 'announcement',
  'store_theme_config', 'store_menu_config', 'hero_banners_config'
];
const JSON_KEYS = ['store_theme_config', 'store_menu_config', 'hero_banners_config', 'custom_ribbon_presets', 'custom_ribbon_logos', 'newsletter_topics_config'];
const EDITABLE_KEYS = [
  ...PUBLIC_KEYS,
  'low_stock_threshold',
  'newsletter_batch_name',
  'newsletter_mail_subject',
  'newsletter_mail_body',
  'newsletter_topics_config',
  'custom_ribbon_presets',
  'custom_ribbon_logos',
  'ai_daily_quota_limit',
  'ai_groq_daily_quota_limit'
];
const NUMERIC_KEYS = ['shipping_fee', 'free_shipping_threshold', 'deposit_rate', 'low_stock_threshold', 'ai_daily_quota_limit', 'ai_groq_daily_quota_limit'];
const LONG_TEXT_KEYS = ['newsletter_mail_body', 'newsletter_topics_config', 'store_theme_config', 'store_menu_config', 'hero_banners_config', 'custom_ribbon_presets', 'custom_ribbon_logos'];

const NEWSLETTER_TOPICS = [
  { key: 'preorder', label: 'Pre-Order Đợt Mới', shortLabel: 'Pre-Order' },
  { key: 'lbwk', label: 'Liberty Walk LBWK', shortLabel: 'LBWK' },
  { key: 'f1', label: 'Formula 1 & Motorsport', shortLabel: 'Formula 1' },
  { key: 'ao_racing', label: 'AO Racing / GT3', shortLabel: 'AO Racing' },
  { key: 'promo', label: 'Ưu Đãi & Voucher VIP', shortLabel: 'Ưu đãi' }
];
const NEWSLETTER_TOPIC_KEYS = NEWSLETTER_TOPICS.map(t => t.key);

const DEFAULT_NEWSLETTER_TOPICS_CONFIG = {
  preorder: {
    batchName: 'Đợt mở cọc MINI GT & LBWK sắp tới',
    subject: '[MINI GT BIÊN HÒA] Xác nhận đăng ký nhận lịch mở cọc — {batch_name}',
    body: [
      'Xin chào {email},',
      '',
      'Cảm ơn bạn đã đăng ký nhận thông báo sớm cho chủ đề {topic_name} ({batch_name}) tại {store_name}.',
      '',
      'Hệ thống đã lưu email của bạn vào danh sách ưu tiên. Ngay khi có lịch mở cọc chính thức, giá Box / Card và số lượng slot mới, chúng tôi sẽ gửi thông báo trực tiếp tới hộp thư này.',
      '',
      'Mọi nhu cầu tra cứu mẫu xe hoặc hỗ trợ đặt cọc nhanh, vui lòng liên hệ Hotline / Zalo: {hotline}.',
      '',
      'Trân trọng,',
      '{store_name}'
    ].join('\n')
  },
  lbwk: {
    batchName: 'Đợt mở cọc Liberty Walk LBWK mới nhất',
    subject: '[MINI GT BIÊN HÒA] Thông báo đợt xe Liberty Walk LBWK — {batch_name}',
    body: [
      'Xin chào {email},',
      '',
      'Bạn đã đăng ký theo dõi nhóm chủ đề {topic_name} ({batch_name}) tại {store_name}.',
      '',
      'Các mẫu LB-Silhouette WORKS (Silvia S15, GT-R R35, Huracán, Supra...) có số lượng giới hạn và thường hết suất cọc rất nhanh. Hệ thống sẽ ưu tiên gửi báo giá Box / Card và link giữ suất cọc 30% sớm nhất tới email này.',
      '',
      'Hotline / Zalo hỗ trợ: {hotline}',
      '{store_name}'
    ].join('\n')
  },
  f1: {
    batchName: 'Đợt xe Formula 1 & Motorsport 1:64 mới',
    subject: '[MINI GT BIÊN HÒA] Lịch xe Formula 1 1:64 — {batch_name}',
    body: [
      'Xin chào {email},',
      '',
      'Cảm ơn bạn đã đăng ký nhận tin nhóm {topic_name} ({batch_name}) tại {store_name}.',
      '',
      'Ngay khi các mẫu xe đua F1 bản quyền (Red Bull RB, Aston Martin AMR, McLaren, Lotus Classic...) mở cọc hoặc cập kho Biên Hòa, chúng tôi sẽ gửi thông báo kèm giá bản Box & Vỉ Card tới bạn ngay lập tức.',
      '',
      'Hotline / Zalo hỗ trợ: {hotline}',
      '{store_name}'
    ].join('\n')
  },
  ao_racing: {
    batchName: 'Đợt xe IMSA AO Racing (Rexy / Roxy / Skeleton)',
    subject: '[MINI GT BIÊN HÒA] Thông báo đợt xe AO Racing & GT3 — {batch_name}',
    body: [
      'Xin chào {email},',
      '',
      'Email của bạn đã được thêm vào danh sách ưu tiên nhóm {topic_name} ({batch_name}) tại {store_name}.',
      '',
      'Các phiên bản Porsche 911 GT3 R AO Racing (Rexy #80, Roxy #77, Skeleton...) và dòng GT3 IMSA sẽ được gửi thông báo sớm nhất kèm lịch về hàng và tỉ lệ săn Secret Chase 1/24.',
      '',
      'Hotline / Zalo hỗ trợ: {hotline}',
      '{store_name}'
    ].join('\n')
  },
  promo: {
    batchName: 'Ưu đãi Thành viên & Voucher Săn Xe 1:64',
    subject: '[MINI GT BIÊN HÒA] Mã ưu đãi & Deal hot 1:64 — {batch_name}',
    body: [
      'Xin chào {email},',
      '',
      'Cảm ơn bạn đã đăng ký nhận tin {topic_name} ({batch_name}) từ {store_name}.',
      '',
      'Bạn sẽ nhận được mã giảm giá riêng cho thành viên, thông báo xả kho cuối tuần và các combo săn xe 1:64 giá tốt nhất qua hộp thư này.',
      '',
      'Hotline / Zalo hỗ trợ: {hotline}',
      '{store_name}'
    ].join('\n')
  }
};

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
    { id: 'spx', label: 'Tra cứu đơn cọc', href: '#track-order', type: 'modal', external: false, visible: true, order: 7 }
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

const DEFAULT_HERO_BANNERS_CONFIG = {
  autoplay_seconds: 6,
  logos_curated_v2: true,
  slides: [
    {
      id: 'slide_hotspot_default',
      name: 'Slide 1 — Hạm đội MINI GT Pre-Order 2026',
      type: 'hotspot',
      enabled: true,
      image_url: 'image/hero-banner.jpg',
      image_fit: 'contain',
      image_scale: 100,
      link_url: '',
      logos: [],
      logo_position: 'top_left',
      text_theme: 'auto',
      accent_color: '#e10600',
      hotspots: [
        { id: 'hs_1', x: 25.0, y: 72.0, product_id: 56, sku: 'MGT01391' },
        { id: 'hs_2', x: 42.0, y: 53.5, product_id: 57, sku: 'MGT01392' },
        { id: 'hs_3', x: 37.0, y: 78.0, product_id: 59, sku: 'MGT01394' },
        { id: 'hs_4', x: 47.5, y: 76.0, product_id: 60, sku: 'MGT01395' },
        { id: 'hs_5', x: 58.5, y: 63.0, product_id: 3,  sku: 'MGT01396' },
        { id: 'hs_6', x: 64.5, y: 72.5, product_id: 2,  sku: 'MGT01413' },
        { id: 'hs_7', x: 71.5, y: 77.5, product_id: 58, sku: 'MGT01393' }
      ]
    },
    {
      id: 'slide_spotlight_s15',
      name: 'Slide 2 — Nissan Silvia S15 LBWK',
      type: 'spotlight',
      enabled: true,
      theme_style: 'lbwk',
      bg_image: 'image/s15_lbwk_live.jpg',
      bg_fit: 'cover',
      bg_position: 'center right',
      overlay_opacity: 72,
      text_theme: 'auto',
      accent_color: '#e10600',
      logos: [
        { url: 'image/logoherobanner/logolbwk2.png', mode: 'free', x: 93, y: 16, height: 62, rot: 5, effect: 'glow', style: 'clean' },
        { url: 'image/logoherobanner/logolbwks15.webp', mode: 'free', x: 52, y: 13, height: 36, rot: -3, effect: 'float', style: 'pill' }
      ],
      logo_position: 'above_title',
      product_id: 10,
      sku: 'MGT00465',
      product_image: 'image/Minigt_s15chop_lbwk.jpg',
      product_scale: 100,
      product_fit: 'contain',
      badge: 'LIBERTY WALK OFFICIAL LICENSED',
      title: 'NISSAN SILVIA S15 LB-SUPER SILHOUETTE',
      desc: 'Phiên bản độ thân rộng Widebody chính thức từ LB★WORKS Japan. Thiết kế khí động học Group 5 đặc trưng với vòm bánh tán đinh, cánh gió đuôi lớn và hai tùy chọn đóng gói Hộp Giấy (Box) hoặc Vỉ Nhựa (Blister Card).',
      btn1_label: 'Mua ngay Bản Box ➔',
      btn1_action: 'buy_product',
      btn1_value: '10',
      btn2_label: 'Xem chi tiết S15 #465',
      btn2_action: 'open_product',
      btn2_value: '10'
    },
    {
      id: 'slide_spotlight_f1',
      name: 'Slide 3 — Oracle Red Bull Racing F1',
      type: 'spotlight',
      enabled: true,
      theme_style: 'f1',
      bg_image: 'image/f1-redbull-live.webp',
      bg_fit: 'cover',
      bg_position: 'center right',
      overlay_opacity: 72,
      text_theme: 'auto',
      accent_color: '#e10600',
      logos: [
        { url: 'image/logoherobanner/logoformula1.jpg', mode: 'free', x: 90, y: 14, height: 36, rot: 0, effect: 'pulse', style: 'pill' }
      ],
      logo_position: 'above_title',
      product_id: 4,
      sku: 'MGT00550',
      product_image: 'image/f1_redbull.jpg',
      product_scale: 100,
      product_fit: 'contain',
      badge: 'OFFICIAL FORMULA 1 COLLECTION',
      title: 'ORACLE RED BULL RACING F1 — MAX VERSTAPPEN #1',
      desc: 'Tái hiện mẫu xe vô địch thế giới Oracle Red Bull Racing RB18 / RB19 tỷ lệ 1:64 chuẩn xác: Cánh gió trước sau nhiều tầng, lốp Pirelli P-Zero và tem đấu bản quyền chính hãng từ MINI GT.',
      btn1_label: 'Mua ngay Bản Box ➔',
      btn1_action: 'buy_product',
      btn1_value: '4',
      btn2_label: 'Xem chi tiết RB18 #1',
      btn2_action: 'open_product',
      btn2_value: '4'
    },
    {
      id: 'slide_collection_ao',
      name: 'Slide 4 — Bộ 3 AO Racing Porsche GT3 R',
      type: 'collection',
      enabled: true,
      bg_image: 'image/roxy_rexy_minigt.webp',
      bg_fit: 'cover',
      bg_position: 'center',
      overlay_opacity: 72,
      text_theme: 'auto',
      accent_color: '#e10600',
      logos: [
        { url: 'image/logoherobanner/logorexy.png', mode: 'free', x: 34, y: 14, height: 54, rot: -7, effect: 'float', style: 'clean' },
        { url: 'image/logoherobanner/logoroxy.png', mode: 'free', x: 94, y: 13, height: 54, rot: 7, effect: 'float', style: 'clean' },
        { url: 'image/logoherobanner/logoskeleton.png', mode: 'free', x: 34, y: 87, height: 50, rot: -5, effect: 'glow', style: 'clean' }
      ],
      logo_position: 'above_title',
      poster_image: 'image/roxy-rexy-ske-3.jpg',
      art_image: 'image/roxy_rexy_minigt.webp',
      product_ids: [8, 7, 6],
      product_scale: 112,
      badge: 'IMSA WEATHERTECH GTD PRO • AO RACING',
      title: 'PORSCHE 911 GT3 R: REXY • ROXY • SKELETON',
      desc: 'Trọn bộ 3 mẫu Porsche 911 GT3 R được săn đón nhất của đội đua AO Racing: Khủng long xanh Rexy #80, Khủng long hồng Roxy #77 và bản giới hạn Skeleton #77 Petit Le Mans.',
      btn1_label: 'Xem Bộ 3 AO Racing ➔',
      btn1_action: 'scroll_section',
      btn1_value: 'gt3-paddock',
      btn2_label: 'Lọc xe AO Racing',
      btn2_action: 'filter_tag',
      btn2_value: 'ao_racing'
    }
  ]
};

function normalizeHeroBannersConfig(raw, { reset = false } = {}) {
  if (reset || !raw) return JSON.parse(JSON.stringify(DEFAULT_HERO_BANNERS_CONFIG));
  let obj = raw;
  if (typeof obj === 'string') {
    try { obj = JSON.parse(obj); } catch (_) { obj = {}; }
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return JSON.parse(JSON.stringify(DEFAULT_HERO_BANNERS_CONFIG));
  }
  const rawSec = Number(obj.autoplay_seconds ?? obj.autoplaySeconds);
  const autoplaySeconds = Number.isFinite(rawSec) ? Math.max(0, Math.min(60, Math.round(rawSec))) : 6;
  const rawSlides = Array.isArray(obj.slides) ? obj.slides : null;
  if (!rawSlides || rawSlides.length === 0) {
    return { autoplay_seconds: autoplaySeconds, slides: JSON.parse(JSON.stringify(DEFAULT_HERO_BANNERS_CONFIG.slides)) };
  }
  const allowedActions = ['open_product', 'buy_product', 'filter_tag', 'scroll_section', 'url'];
  const allowedLogoPos = ['above_title', 'top_left', 'top_right', 'showcase_corner'];
  const allowedBgPos = ['center', 'center right', 'center left', 'top center', 'bottom center'];
  const allowedTextThemes = ['auto', 'dark', 'light'];
  const clamp = (v, min, max, fb) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n * 10) / 10)) : fb;
  };
  const allowedEffects = ['none', 'float', 'pulse', 'glow', 'tilt'];
  const allowedLogoStyles = ['clean', 'pill', 'glass', 'multiply'];
  const defaultStyleForUrl = (u) => {
    const low = String(u || '').toLowerCase();
    return (/\.(jpe?g)(\?|$)/.test(low) || low.includes('logolbwks15')) ? 'pill' : 'clean';
  };
  const normLogos = (arr) => (Array.isArray(arr) ? arr : [])
    .filter(l => l && typeof l === 'object' && String(l.url || '').trim())
    .slice(0, 6)
    .map((l, li) => {
      const url = String(l.url).trim().slice(0, 500);
      const hasCoords = l.x !== undefined || l.y !== undefined;
      const mode = l.mode === 'free' ? 'free' : (l.mode === 'flow' ? 'flow' : (hasCoords ? 'free' : 'flow'));
      const style = allowedLogoStyles.includes(String(l.style || '')) ? String(l.style) : defaultStyleForUrl(url);
      return {
        url,
        mode,
        x: clamp(l.x, 0, 100, Math.min(92, 14 + li * 14)),
        y: clamp(l.y, 0, 100, 16),
        height: Math.round(clamp(l.height, 16, 320, 44)),
        rot: Math.round(clamp(l.rot, -45, 45, 0)),
        effect: allowedEffects.includes(String(l.effect || '')) ? String(l.effect) : 'none',
        style
      };
    });
  const shouldAutoCurateLogos = !obj.logos_curated_v2;
  const pickCuratedLogos = (s) => {
    if (!shouldAutoCurateLogos || s.type === 'hotspot') return null;
    const hasFree = Array.isArray(s.logos) && s.logos.some(l => l && l.mode === 'free');
    if (hasFree) return null;
    const idLow = String(s.id || '').toLowerCase();
    const nameLow = String(s.name || s.title || '').toLowerCase();
    if (s.type === 'spotlight' && (idLow.includes('s15') || s.theme_style === 'lbwk' || nameLow.includes('silvia') || nameLow.includes('lbwk'))) {
      return DEFAULT_HERO_BANNERS_CONFIG.slides[1].logos;
    }
    if (s.type === 'spotlight' && (idLow.includes('f1') || s.theme_style === 'f1' || nameLow.includes('red bull') || nameLow.includes('formula'))) {
      return DEFAULT_HERO_BANNERS_CONFIG.slides[2].logos;
    }
    if (s.type === 'collection' && (idLow.includes('ao') || nameLow.includes('rexy') || nameLow.includes('roxy') || nameLow.includes('ao racing'))) {
      return DEFAULT_HERO_BANNERS_CONFIG.slides[3].logos;
    }
    return null;
  };
  const normHex = (val) => {
    const c = String(val || '').trim();
    return /^#[0-9a-fA-F]{3,8}$/.test(c) ? c : '';
  };
  const slides = rawSlides.filter(s => s && typeof s === 'object').slice(0, 12).map((s, idx) => {
    const rawType = String(s.type || 'hotspot').trim().toLowerCase();
    const type = ['hotspot', 'spotlight', 'collection'].includes(rawType) ? rawType : 'hotspot';
    const base = {
      id: String(s.id || `slide_${idx + 1}`).trim().slice(0, 60),
      name: String(s.name || s.title || `Slide ${idx + 1}`).trim().slice(0, 100),
      type,
      enabled: s.enabled !== false,
      logos: normLogos(pickCuratedLogos(s) || s.logos),
      logo_position: allowedLogoPos.includes(String(s.logo_position || '')) ? String(s.logo_position) : (type === 'hotspot' ? 'top_left' : 'above_title'),
      text_theme: allowedTextThemes.includes(String(s.text_theme || '')) ? String(s.text_theme) : 'auto',
      accent_color: normHex(s.accent_color) || '#e10600'
    };
    if (type === 'hotspot') {
      const hotspots = (Array.isArray(s.hotspots) ? s.hotspots : []).filter(h => h && typeof h === 'object').slice(0, 20).map((h, hIdx) => ({
        id: String(h.id || `hs_${hIdx + 1}`).trim().slice(0, 40),
        x: clamp(h.x, 0, 100, 50),
        y: clamp(h.y, 0, 100, 50),
        product_id: parseInt(h.product_id ?? h.productId, 10) || 0,
        sku: String(h.sku || '').trim().slice(0, 40)
      }));
      return {
        ...base,
        image_url: String(s.image_url ?? s.imageUrl ?? 'image/hero-banner.jpg').trim().slice(0, 500) || 'image/hero-banner.jpg',
        image_fit: s.image_fit === 'cover' ? 'cover' : 'contain',
        image_scale: Math.round(clamp(s.image_scale ?? s.imageScale, 50, 130, 100)),
        link_url: String(s.link_url ?? s.linkUrl ?? '').trim().slice(0, 300),
        hotspots
      };
    }
    const cleanAct = (a, fb) => (allowedActions.includes(String(a || '')) ? String(a) : fb);
    const bgPos = allowedBgPos.includes(String(s.bg_position || '')) ? String(s.bg_position) : (type === 'spotlight' ? 'center right' : 'center');
    if (type === 'spotlight') {
      return {
        ...base,
        theme_style: s.theme_style === 'f1' ? 'f1' : 'lbwk',
        bg_image: String(s.bg_image ?? s.bgImage ?? 'image/s15_lbwk_live.jpg').trim().slice(0, 500),
        bg_fit: s.bg_fit === 'contain' ? 'contain' : 'cover',
        bg_position: bgPos,
        overlay_opacity: Math.round(clamp(s.overlay_opacity ?? s.overlayOpacity, 0, 95, 72)),
        product_id: parseInt(s.product_id ?? s.productId, 10) || 0,
        sku: String(s.sku || '').trim().slice(0, 40),
        product_image: String(s.product_image ?? s.productImage ?? '').trim().slice(0, 500),
        product_scale: Math.round(clamp(s.product_scale ?? s.productScale, 60, 140, 100)),
        product_fit: s.product_fit === 'cover' ? 'cover' : 'contain',
        badge: String(s.badge || '').trim().slice(0, 100),
        title: String(s.title || '').trim().slice(0, 160),
        desc: String(s.desc || '').trim().slice(0, 500),
        btn1_label: String(s.btn1_label || 'Mua ngay ➔').trim().slice(0, 60),
        btn1_action: cleanAct(s.btn1_action, 'buy_product'),
        btn1_value: String(s.btn1_value ?? '').trim().slice(0, 200),
        btn2_label: String(s.btn2_label || 'Xem chi tiết').trim().slice(0, 60),
        btn2_action: cleanAct(s.btn2_action, 'open_product'),
        btn2_value: String(s.btn2_value ?? '').trim().slice(0, 200)
      };
    }
    const prodIds = (Array.isArray(s.product_ids) ? s.product_ids : [])
      .map(id => parseInt(id, 10))
      .filter(id => Number.isInteger(id) && id > 0)
      .slice(0, 3);
    return {
      ...base,
      bg_image: String(s.bg_image ?? s.bgImage ?? 'image/roxy_rexy_minigt.webp').trim().slice(0, 500),
      bg_fit: s.bg_fit === 'contain' ? 'contain' : 'cover',
      bg_position: bgPos,
      overlay_opacity: Math.round(clamp(s.overlay_opacity ?? s.overlayOpacity, 0, 95, 72)),
      poster_image: String(s.poster_image ?? s.posterImage ?? '').trim().slice(0, 500),
      art_image: String(s.art_image ?? s.artImage ?? '').trim().slice(0, 500),
      product_ids: prodIds,
      product_scale: Math.round(clamp(s.product_scale ?? s.productScale, 60, 140, 100)),
      badge: String(s.badge || '').trim().slice(0, 100),
      title: String(s.title || '').trim().slice(0, 160),
      desc: String(s.desc || '').trim().slice(0, 500),
      btn1_label: String(s.btn1_label || 'Xem Bộ Sưu Tập ➔').trim().slice(0, 60),
      btn1_action: cleanAct(s.btn1_action, 'scroll_section'),
      btn1_value: String(s.btn1_value ?? 'catalog').trim().slice(0, 200),
      btn2_label: String(s.btn2_label || 'Lọc danh mục').trim().slice(0, 60),
      btn2_action: cleanAct(s.btn2_action, 'filter_tag'),
      btn2_value: String(s.btn2_value ?? '').trim().slice(0, 200)
    };
  });
  return { autoplay_seconds: autoplaySeconds, logos_curated_v2: Boolean(obj.logos_curated_v2), slides };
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
  hero_banners_config: JSON.parse(JSON.stringify(DEFAULT_HERO_BANNERS_CONFIG)),
  custom_ribbon_presets: [],
  custom_ribbon_logos: [],
  newsletter_batch_name: 'Đợt mở cọc MINI GT & LBWK sắp tới',
  newsletter_mail_subject: '[MINI GT BIÊN HÒA] Xác nhận đăng ký nhận lịch mở cọc — {batch_name}',
  newsletter_mail_body: DEFAULT_NEWSLETTER_TOPICS_CONFIG.preorder.body,
  newsletter_topics_config: DEFAULT_NEWSLETTER_TOPICS_CONFIG
};

function normalizeNewsletterTopicsConfig(raw, legacy = {}) {
  let obj = raw;
  if (typeof obj === 'string') {
    try { obj = JSON.parse(obj); } catch (_) { obj = {}; }
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) obj = {};
  const out = {};
  for (const t of NEWSLETTER_TOPICS) {
    const def = DEFAULT_NEWSLETTER_TOPICS_CONFIG[t.key];
    const src = (obj[t.key] && typeof obj[t.key] === 'object') ? obj[t.key] : {};
    const fallbackBatch = (t.key === 'preorder' && legacy.newsletter_batch_name) ? legacy.newsletter_batch_name : def.batchName;
    const fallbackSubj = (t.key === 'preorder' && legacy.newsletter_mail_subject) ? legacy.newsletter_mail_subject : def.subject;
    const fallbackBody = (t.key === 'preorder' && legacy.newsletter_mail_body) ? legacy.newsletter_mail_body : def.body;
    out[t.key] = {
      batchName: String(src.batchName ?? fallbackBatch).trim().slice(0, 200) || def.batchName,
      subject: String(src.subject ?? fallbackSubj).trim().slice(0, 250) || def.subject,
      body: String(src.body ?? fallbackBody).trim().slice(0, 10000) || def.body
    };
  }
  return out;
}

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
  if (ensuredTextCol || !db.shouldRunRuntimeDdl()) return;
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
        } else if (k === 'hero_banners_config') {
          out[k] = normalizeHeroBannersConfig(v);
        } else if (k === 'custom_ribbon_presets') {
          out[k] = normalizeRibbonPresets(v);
        } else if (k === 'custom_ribbon_logos') {
          out[k] = normalizeRibbonLogos(v);
        } else if (k === 'newsletter_topics_config') {
          out[k] = normalizeNewsletterTopicsConfig(v, out);
        } else {
          out[k] = NUMERIC_KEYS.includes(k) ? (Number(v) || 0) : v;
        }
      }
    }
    out.newsletter_topics_config = normalizeNewsletterTopicsConfig(out.newsletter_topics_config, out);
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
  const topicsCfg = normalizeNewsletterTopicsConfig(all.newsletter_topics_config, all);
  pub.newsletter_public_info = {
    defaultBatchName: topicsCfg.preorder.batchName,
    topics: NEWSLETTER_TOPICS.map(t => ({
      key: t.key,
      label: t.label,
      shortLabel: t.shortLabel,
      batchName: topicsCfg[t.key]?.batchName || t.label
    }))
  };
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
    } else if (k === 'hero_banners_config') {
      val = JSON.stringify(normalizeHeroBannersConfig(v));
    } else if (k === 'custom_ribbon_presets') {
      val = JSON.stringify(normalizeRibbonPresets(v));
    } else if (k === 'custom_ribbon_logos') {
      val = JSON.stringify(normalizeRibbonLogos(v));
    } else if (k === 'newsletter_topics_config') {
      val = JSON.stringify(normalizeNewsletterTopicsConfig(v));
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
    if (payload.resetHeroBanners === true || payload.reset_hero_banners === true) {
      nextValues.hero_banners_config = JSON.parse(JSON.stringify(DEFAULT_HERO_BANNERS_CONFIG));
    }
  } else {
    if (payload.resetHeroBanners === true || payload.reset_hero_banners === true) {
      nextValues.hero_banners_config = JSON.parse(JSON.stringify(DEFAULT_HERO_BANNERS_CONFIG));
    } else if (payload.hero_banners_config !== undefined) {
      nextValues.hero_banners_config = normalizeHeroBannersConfig(payload.hero_banners_config);
    }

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
    const err = new Error('Thiếu dữ liệu store_theme_config, store_menu_config hoặc hero_banners_config để cập nhật');
    err.status = 400;
    throw err;
  }

  const updated = await update(nextValues);
  return {
    store_theme_config: updated.store_theme_config,
    store_menu_config: updated.store_menu_config,
    hero_banners_config: updated.hero_banners_config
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
  normalizeHeroBannersConfig,
  normalizeNewsletterTopicsConfig,
  shippingFeeFor,
  buildVietQr,
  EDITABLE_KEYS,
  ALLOWED_THEME_KEYS,
  DEFAULT_THEME_CONFIG,
  DEFAULT_MENU_CONFIG,
  DEFAULT_HERO_BANNERS_CONFIG,
  NEWSLETTER_TOPICS,
  NEWSLETTER_TOPIC_KEYS,
  DEFAULT_NEWSLETTER_TOPICS_CONFIG
};
