/**
 * AI AGENT SERVICE — TOOL-CALLING + CONTROLLED THINKING + 4-TIER FALLBACK + QUOTA TELEMETRY
 * -----------------------------------------------------------------------------------------
 * Tier 1: Google Gemini (Thinking + Native Function Calling against live PostgreSQL)
 * Tier 2: Groq Cloud (Fast OpenAI-compatible Function Calling backup on 429/timeout)
 * Tier 3: Cloudflare Workers AI (OpenAI-compatible Edge LLM backup — 10,000 Neurons/day free)
 * Tier 4: Local Rule Engine (runEngine() in aiChatService.js — zero-token guaranteed uptime)
 *
 * Security & Integrity Guardrails:
 * - Zero hallucinated prices/stock/orders: all numbers come strictly from backend tools.
 * - Strict PII isolation: personal order/loyalty tools use ONLY verified JWT userId.
 * - Anti-spam per-session rate guard protects daily Free Tier RPD quota.
 * - Daily usage telemetry aggregated cleanly in PostgreSQL `ai_usage_daily` (UTC+7).
 */
const db = require('../config/db');
const settingsService = require('./settingsService');
const couponService = require('./couponService');
const orderService = require('./orderService');
const loyaltyService = require('./loyaltyService');

const DEFAULT_GEMINI_MODELS = [
  process.env.GEMINI_MODEL || 'gemini-3-flash-preview',
  'gemini-3.1-flash-lite-preview',
  'gemini-3.5-flash-lite'
];

const DEFAULT_GROQ_MODELS = [
  process.env.GROQ_MODEL || process.env.LLM_MODEL || 'qwen/qwen3.8-27b',
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b'
];

const DEFAULT_CLOUDFLARE_MODELS = [
  process.env.CLOUDFLARE_AI_MODEL || '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
  '@cf/meta/llama-3.1-8b-instruct-fast'
];

const LLM_TIMEOUT_MS = Math.max(3500, Number(process.env.GEMINI_TIMEOUT_MS) || 9000);
const MAX_TOOL_ROUNDS = 3;
const MAX_HISTORY_TURNS = 6;
const MAX_HISTORY_CHARS = 500;
const SESSION_RATE_WINDOW_MS = 60 * 1000;
const SESSION_MAX_MSGS_PER_MIN = 8;
const COOLDOWN_ON_429_MS = 45 * 1000;

const providerCooldownUntil = { gemini: 0, groq: 0, cloudflare: 0 };

function hasCloudflareWorkersAi() {
  return Boolean(process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN);
}
const sessionBuckets = new Map();

// =====================================================================
// 1. DATABASE TELEMETRY & DAILY QUOTA TRACKING (UTC+7)
// =====================================================================
let usageTableReadyPromise = null;

function ensureAiUsageTable() {
  if (!usageTableReadyPromise) {
    usageTableReadyPromise = db.query(`
      CREATE TABLE IF NOT EXISTS ai_usage_daily (
        usage_date DATE NOT NULL,
        provider VARCHAR(32) NOT NULL,
        api_calls INT NOT NULL DEFAULT 0,
        chat_replies INT NOT NULL DEFAULT 0,
        tool_calls INT NOT NULL DEFAULT 0,
        rate_limit_429 INT NOT NULL DEFAULT 0,
        errors INT NOT NULL DEFAULT 0,
        prompt_tokens BIGINT NOT NULL DEFAULT 0,
        completion_tokens BIGINT NOT NULL DEFAULT 0,
        total_latency_ms BIGINT NOT NULL DEFAULT 0,
        last_model VARCHAR(80),
        last_error TEXT,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (usage_date, provider)
      );
    `).catch((err) => {
      usageTableReadyPromise = null;
      console.warn('[AI USAGE SCHEMA]:', err.message);
    });
  }
  return usageTableReadyPromise;
}

async function recordAiUsage({
  provider,
  apiCalls = 0,
  chatReplies = 0,
  toolCalls = 0,
  rateLimit429 = 0,
  errors = 0,
  promptTokens = 0,
  completionTokens = 0,
  latencyMs = 0,
  model = null,
  errorMsg = null
}) {
  if (!provider) return;
  try {
    await ensureAiUsageTable();
    await db.query(`
      INSERT INTO ai_usage_daily (
        usage_date, provider, api_calls, chat_replies, tool_calls,
        rate_limit_429, errors, prompt_tokens, completion_tokens,
        total_latency_ms, last_model, last_error, updated_at
      )
      VALUES (
        (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,
        @provider, @apiCalls, @chatReplies, @toolCalls,
        @rate429, @errors, @pTok, @cTok,
        @lat, @model, @err, NOW()
      )
      ON CONFLICT (usage_date, provider) DO UPDATE SET
        api_calls = ai_usage_daily.api_calls + EXCLUDED.api_calls,
        chat_replies = ai_usage_daily.chat_replies + EXCLUDED.chat_replies,
        tool_calls = ai_usage_daily.tool_calls + EXCLUDED.tool_calls,
        rate_limit_429 = ai_usage_daily.rate_limit_429 + EXCLUDED.rate_limit_429,
        errors = ai_usage_daily.errors + EXCLUDED.errors,
        prompt_tokens = ai_usage_daily.prompt_tokens + EXCLUDED.prompt_tokens,
        completion_tokens = ai_usage_daily.completion_tokens + EXCLUDED.completion_tokens,
        total_latency_ms = ai_usage_daily.total_latency_ms + EXCLUDED.total_latency_ms,
        last_model = COALESCE(EXCLUDED.last_model, ai_usage_daily.last_model),
        last_error = CASE WHEN EXCLUDED.last_error IS NOT NULL THEN EXCLUDED.last_error ELSE ai_usage_daily.last_error END,
        updated_at = NOW();
    `, {
      provider: String(provider).slice(0, 32),
      apiCalls: Math.max(0, Number(apiCalls) || 0),
      chatReplies: Math.max(0, Number(chatReplies) || 0),
      toolCalls: Math.max(0, Number(toolCalls) || 0),
      rate429: Math.max(0, Number(rateLimit429) || 0),
      errors: Math.max(0, Number(errors) || 0),
      pTok: Math.max(0, Math.round(Number(promptTokens) || 0)),
      cTok: Math.max(0, Math.round(Number(completionTokens) || 0)),
      lat: Math.max(0, Math.round(Number(latencyMs) || 0)),
      model: model ? String(model).slice(0, 80) : null,
      err: errorMsg ? String(errorMsg).slice(0, 300) : null
    });
  } catch (e) {
    console.warn('[AI USAGE RECORD]:', e.message);
  }
}

async function getAiUsageDashboard() {
  await ensureAiUsageTable();
  const [cfg, todayRes, monthRes] = await Promise.all([
    settingsService.getAll().catch(() => ({})),
    db.query(`
      SELECT provider, api_calls, chat_replies, tool_calls, rate_limit_429, errors,
             prompt_tokens, completion_tokens, total_latency_ms, last_model, last_error, updated_at,
             (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date::text AS today_vn
      FROM ai_usage_daily
      WHERE usage_date = (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
    `),
    db.query(`
      SELECT provider,
             COALESCE(SUM(api_calls), 0)::int AS api_calls,
             COALESCE(SUM(chat_replies), 0)::int AS chat_replies,
             COALESCE(SUM(tool_calls), 0)::int AS tool_calls,
             COALESCE(SUM(rate_limit_429), 0)::int AS rate_limit_429,
             COALESCE(SUM(prompt_tokens + completion_tokens), 0)::bigint AS total_tokens
      FROM ai_usage_daily
      WHERE usage_date >= ((NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - 29)
      GROUP BY provider
    `)
  ]);

  const geminiDailyLimit = Math.max(10, parseInt(cfg?.ai_daily_quota_limit, 10) || 500);
  const groqDailyLimit = Math.max(10, parseInt(cfg?.ai_groq_daily_quota_limit, 10) || 1000);
  const cfDailyLimit = Math.max(10, parseInt(cfg?.ai_cf_daily_quota_limit, 10) || 250);

  const geminiKey = Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY);
  const groqKey = Boolean(process.env.GROQ_API_KEY);
  const cfKey = hasCloudflareWorkersAi();
  const openaiKey = Boolean(process.env.OPENAI_API_KEY || process.env.OPENROUTER_API_KEY || process.env.LLM_API_KEY);

  const emptyRow = (prov) => ({
    provider: prov,
    apiCalls: 0,
    chatReplies: 0,
    toolCalls: 0,
    rateLimit429: 0,
    errors: 0,
    promptTokens: 0,
    completionTokens: 0,
    totalTokens: 0,
    avgLatencyMs: 0,
    lastModel: null,
    lastError: null,
    updatedAt: null
  });

  const byProv = {
    gemini: emptyRow('gemini'),
    groq: emptyRow('groq'),
    cloudflare: emptyRow('cloudflare'),
    local_fallback: emptyRow('local_fallback')
  };

  let todayDate = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
  for (const r of (todayRes.recordset || [])) {
    const p = String(r.provider || '').toLowerCase();
    if (r.today_vn) todayDate = r.today_vn;
    if (!byProv[p]) byProv[p] = emptyRow(p);
    const calls = Number(r.api_calls || 0);
    const replies = Number(r.chat_replies || 0);
    const pTok = Number(r.prompt_tokens || 0);
    const cTok = Number(r.completion_tokens || 0);
    const lat = Number(r.total_latency_ms || 0);
    byProv[p] = {
      provider: p,
      apiCalls: calls,
      chatReplies: replies,
      toolCalls: Number(r.tool_calls || 0),
      rateLimit429: Number(r.rate_limit_429 || 0),
      errors: Number(r.errors || 0),
      promptTokens: pTok,
      completionTokens: cTok,
      totalTokens: pTok + cTok,
      avgLatencyMs: replies > 0 ? Math.round(lat / replies) : (calls > 0 ? Math.round(lat / calls) : 0),
      lastModel: r.last_model || null,
      lastError: r.last_error || null,
      updatedAt: r.updated_at || null
    };
  }

  const month30d = {};
  for (const r of (monthRes.recordset || [])) {
    month30d[String(r.provider || '').toLowerCase()] = {
      apiCalls: Number(r.api_calls || 0),
      chatReplies: Number(r.chat_replies || 0),
      toolCalls: Number(r.tool_calls || 0),
      rateLimit429: Number(r.rate_limit_429 || 0),
      totalTokens: Number(r.total_tokens || 0)
    };
  }

  const now = Date.now();
  const gemUsed = byProv.gemini.apiCalls;
  const groqUsed = byProv.groq.apiCalls;
  const cfUsed = byProv.cloudflare.apiCalls;

  return {
    dateVn: todayDate,
    providers: {
      gemini: {
        configured: geminiKey,
        defaultModel: DEFAULT_GEMINI_MODELS[0],
        fallbackModels: DEFAULT_GEMINI_MODELS.slice(1),
        cooldownSec: Math.max(0, Math.ceil((providerCooldownUntil.gemini - now) / 1000)),
        dailyLimit: geminiDailyLimit,
        usedCalls: gemUsed,
        remainingCalls: Math.max(0, geminiDailyLimit - gemUsed),
        usedPct: Math.min(100, Math.round((gemUsed / geminiDailyLimit) * 100)),
        today: byProv.gemini,
        last30d: month30d.gemini || { apiCalls: 0, chatReplies: 0, toolCalls: 0, rateLimit429: 0, totalTokens: 0 }
      },
      groq: {
        configured: groqKey,
        defaultModel: DEFAULT_GROQ_MODELS[0],
        fallbackModels: DEFAULT_GROQ_MODELS.slice(1),
        cooldownSec: Math.max(0, Math.ceil((providerCooldownUntil.groq - now) / 1000)),
        dailyLimit: groqDailyLimit,
        usedCalls: groqUsed,
        remainingCalls: Math.max(0, groqDailyLimit - groqUsed),
        usedPct: Math.min(100, Math.round((groqUsed / groqDailyLimit) * 100)),
        today: byProv.groq,
        last30d: month30d.groq || { apiCalls: 0, chatReplies: 0, toolCalls: 0, rateLimit429: 0, totalTokens: 0 }
      },
      cloudflare: {
        configured: cfKey,
        defaultModel: DEFAULT_CLOUDFLARE_MODELS[0],
        fallbackModels: DEFAULT_CLOUDFLARE_MODELS.slice(1),
        cooldownSec: Math.max(0, Math.ceil((providerCooldownUntil.cloudflare - now) / 1000)),
        dailyLimit: cfDailyLimit,
        usedCalls: cfUsed,
        remainingCalls: Math.max(0, cfDailyLimit - cfUsed),
        usedPct: Math.min(100, Math.round((cfUsed / cfDailyLimit) * 100)),
        today: byProv.cloudflare,
        last30d: month30d.cloudflare || { apiCalls: 0, chatReplies: 0, toolCalls: 0, rateLimit429: 0, totalTokens: 0 }
      },
      openaiCompatConfigured: openaiKey,
      localFallback: {
        today: byProv.local_fallback,
        last30d: month30d.local_fallback || { apiCalls: 0, chatReplies: 0, toolCalls: 0, rateLimit429: 0, totalTokens: 0 }
      }
    }
  };
}

// =====================================================================
// 2. ANTI-SPAM GUARD & THINKING BUDGET CLASSIFIER
// =====================================================================
function checkSessionRateLimit(sessionKey) {
  if (!sessionKey) return { allowed: true };
  const now = Date.now();
  if (sessionBuckets.size > 2000) {
    for (const [k, arr] of sessionBuckets.entries()) {
      if (!arr.length || now - arr[arr.length - 1] > SESSION_RATE_WINDOW_MS) sessionBuckets.delete(k);
    }
  }
  const prev = (sessionBuckets.get(sessionKey) || []).filter(ts => now - ts < SESSION_RATE_WINDOW_MS);
  if (prev.length >= SESSION_MAX_MSGS_PER_MIN) {
    return { allowed: false, retrySec: Math.max(3, Math.ceil((SESSION_RATE_WINDOW_MS - (now - prev[0])) / 1000)) };
  }
  prev.push(now);
  sessionBuckets.set(sessionKey, prev);
  return { allowed: true };
}

function normVi(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim();
}

function formatVnd(n) {
  return `${Math.round(Number(n) || 0).toLocaleString('vi-VN')}đ`;
}

function computeThinkingBudget(userMessage) {
  const t = normVi(userMessage);
  if (!t || t.length < 18) return 0;
  const needsDeepReasoning = /(so sanh|khac nhau|nen mua|nen chon|tu van|goi y|combo|ngan sach|tam gia|duoi \d|khoang \d|qua tang|tang ban|nguoi moi|giu gia|suu tam|tinh tien|tong cong|ap ma|voucher|freeship|tai sao|vi sao|\bvs\b|hay la)/.test(t)
    || t.length > 90
    || (t.match(/\?/g) || []).length >= 2;
  return needsDeepReasoning ? 512 : 0;
}

function buildTrimmedHistory(history) {
  const list = Array.isArray(history) ? history : [];
  // Exclude current user message at tail, keep only the latest MAX_HISTORY_TURNS turns
  const prior = list.slice(-(MAX_HISTORY_TURNS + 1), -1);
  const out = [];
  for (const h of prior) {
    const txt = String(h?.message || '').trim();
    if (!txt) continue;
    out.push({
      isUser: h.sender_type === 'user',
      text: txt.length > MAX_HISTORY_CHARS ? `${txt.slice(0, MAX_HISTORY_CHARS)}…` : txt
    });
  }
  return out;
}

// Fast-path 0-token for unambiguous store FAQs (pulls live shop settings from DB, zero LLM cost)
function tryFastPathFaq(userMessage, storeData) {
  const t = normVi(userMessage);
  if (!t || t.length > 95) return null;

  // Never intercept if customer mentions any car model/brand/SKU, order, voucher, cart, or human support
  const hasDynamicEntity = /(mgt\d|#\d|\bs15\b|silvia|porsche|rexy|roxy|skeleton|\bf1\b|red\s?bull|verstappen|lbwk|liberty|supra|skyline|\bgtr\b|gt-r|lambo|ferrari|bmw|mercedes|honda|nissan|toyota|bugatti|mclaren|aston|kaido|pop\s?race|don hang|ma don|kiem tra don|tra cuu don|voucher|ma giam|giam gia|khuyen mai|tinh tien|gio hang|admin|nhan vien|khieu nai|huy don|hoan tien|mua si|thu xe|so sanh|tu van|goi y|bao nhieu xe|xe nao)/.test(t);
  if (hasDynamicEntity) return null;

  const shop = storeData?.shop || {};
  const address = shop.address || '38/2 Võ Thị Sáu, P. Quyết Thắng, TP. Biên Hòa, Đồng Nai';
  const hours = shop.hours || '8:00 – 21:00 hằng ngày';
  const hotline = shop.hotline || '0981.903.400';
  const shipFee = formatVnd(Number.isFinite(Number(shop.shippingFee)) ? Number(shop.shippingFee) : 11000);
  const freeTh = formatVnd(Number(shop.freeShipThreshold) > 0 ? Number(shop.freeShipThreshold) : 1000000);

  const asksAddress = /\b(dia chi|showroom o dau|shop o dau|cua hang o dau|o dau|may gio mo cua|gio mo cua|gio lam viec|hotline|so dien thoai|zalo shop)\b/.test(t);
  const asksShipping = /\b(phi ship|tien ship|ship bao nhieu|ship the nao|ship het|freeship|mien phi ship|van chuyen|giao hang)\b/.test(t);
  const asksBoxCard = (/\bbox\b/.test(t) && /\b(card|vi|blister)\b/.test(t))
    || /\b(phan biet box|box khac card|ban hop va ban vi|hop giay va vi)\b/.test(t);
  const asksCreators = /\b(ai tao web|ai la nguoi tao web|ai lam web|nhom tac gia|tac gia web|do an nay)\b/.test(t);

  if (asksAddress && asksShipping) {
    return {
      message: `Dạ thông tin **Showroom & Vận chuyển** của MINI GT Biên Hòa ạ:\n- **Địa chỉ:** ${address} (mở cửa ${hours})\n- **Hotline / Zalo:** ${hotline}\n- **Giao SPX Express:** đồng giá **${shipFee}**, **Freeship** đơn từ **${freeTh}**\n- **Nhận tại Showroom:** phí ship **0đ**, hẹn ngày lấy và giữ xe tối đa **7 ngày**.`,
      suggestions: ['Xe nào đang có sẵn?', 'Shop đang có mã giảm giá nào?', 'Phân biệt Box và Card']
    };
  }
  if (asksAddress) {
    return {
      message: `Dạ Showroom **MINI GT Biên Hòa** ở tại:\n- **Địa chỉ:** ${address}\n- **Giờ mở cửa:** ${hours}\n- **Hotline / Zalo:** ${hotline}\nAnh/chị có thể đặt **Nhận trực tiếp tại Showroom (0đ ship)**, shop giữ xe tối đa **7 ngày** ạ!`,
      suggestions: ['Phí ship thế nào?', 'Xe nào đang có sẵn?']
    };
  }
  if (asksShipping) {
    return {
      message: `Dạ chính sách **Vận chuyển** hiện tại của shop ạ:\n- **SPX Express toàn quốc:** đồng giá **${shipFee}** (bọc chống sốc 3 lớp bảo vệ góc hộp).\n- **Freeship:** miễn phí vận chuyển cho đơn từ **${freeTh}**.\n- **Nhận tại Showroom Biên Hòa:** phí ship **0đ**, hẹn lịch lấy và giữ xe tối đa **7 ngày**.`,
      suggestions: ['Showroom ở đâu?', 'Xe nào đang giảm giá?']
    };
  }
  if (asksBoxCard) {
    return {
      message: `Dạ 2 phiên bản đều là xe diecast **1:64 chính hãng 100%** (xe bên trong giống hệt nhau), chỉ khác quy cách đóng gói:\n- **Bản Hộp (Box):** Hộp giấy vuông gọn gàng, mở ra ngắm/chụp sa bàn rồi cất lại hộp rất tiện.\n- **Bản Vỉ (Blister Card):** Ép vỉ nhựa trong suốt kèm bìa artwork lớn — chuyên để treo tường sưu tầm giữ nguyên seal.\n*(Shop có thêm hộp nhựa bảo vệ **Box Protector +15.000đ** nếu anh/chị cần bảo quản góc hộp đẹp ạ.)*`,
      suggestions: ['Xe nào đang có sẵn?', 'Tìm xe dưới 400k']
    };
  }
  if (asksCreators) {
    return {
      message: `Website **MINI GT STORE BIÊN HÒA** là Đồ án Thiết kế Web Thương mại Điện tử tại **Trường Đại Học Lạc Hồng (LHU)**, thực hiện bởi 2 thành viên:\n- **Đỗ Quốc Thịnh:** Full-Stack Lead (Backend, PostgreSQL & AI Chatbox)\n- **Nguyễn Đình Nam:** Frontend & UI/UX Architect.`,
      suggestions: ['Xe nào đang có sẵn?', 'Showroom ở đâu và phí ship thế nào?']
    };
  }
  return null;
}

// =====================================================================
// 3. LIVE POSTGRESQL TOOLS (GROUNDED FACTUAL EXECUTION)
// =====================================================================
const TOOL_DECLARATIONS = [
  {
    name: 'search_products',
    description: 'Tìm kiếm & lọc danh sách mô hình xe 1:64 trong kho theo từ khóa (tên xe, hãng, dòng xe, màu sắc, mã SKU, số hiệu), tầm giá, tình trạng (sẵn hàng / pre-order), quy cách (box / card) hoặc đang giảm giá.',
    parameters: {
      type: 'OBJECT',
      properties: {
        query: { type: 'STRING', description: 'Từ khóa tìm xe (VD: "porsche rexy", "s15 lbwk", "f1 red bull", "supra", "lamborghini", "xe màu hồng", "MGT00465"). Để trống nếu lọc toàn bộ kho.' },
        status: { type: 'STRING', description: 'Lọc trạng thái: "in_stock" (sẵn hàng giao ngay), "pre_order" (đặt cọc trước), hoặc "all".' },
        packaging: { type: 'STRING', description: 'Lọc quy cách còn hàng: "box", "card", hoặc "any".' },
        min_price: { type: 'NUMBER', description: 'Giá tối thiểu (VNĐ), VD: 200000.' },
        max_price: { type: 'NUMBER', description: 'Giá tối đa (VNĐ), VD: 500000.' },
        discount_only: { type: 'BOOLEAN', description: 'True nếu chỉ lấy các mẫu xe đang giảm giá / sale.' },
        sort_by: { type: 'STRING', description: '"relevance", "best_selling", "price_asc", "price_desc", hoặc "discount_desc".' },
        limit: { type: 'NUMBER', description: 'Số mẫu trả về (mặc định 6, tối đa 10).' }
      }
    }
  },
  {
    name: 'get_product_details',
    description: 'Xem thông tin chi tiết, giá Box/Card chính xác, tồn kho từng loại, % cọc Pre-Order, ngày dự kiến về và mô tả của 1 đến 4 mã SKU cụ thể (dùng khi khách hỏi sâu 1 mẫu hoặc so sánh các mẫu).',
    parameters: {
      type: 'OBJECT',
      properties: {
        skus: {
          type: 'ARRAY',
          items: { type: 'STRING' },
          description: 'Danh sách mã SKU hoặc từ khóa mã xe (VD: ["MGT00465", "MGT00550"]).'
        }
      },
      required: ['skus']
    }
  },
  {
    name: 'calculate_order_quote',
    description: 'Tính chính xác 100% tổng tiền đơn hàng, giảm giá voucher, phí ship SPX (hoặc miễn phí nhận tại Showroom / Freeship), tiền cọc 30% (nếu Pre-Order hoặc chọn đặt cọc) và kiểm tra điều kiện Ship COD. BẮT BUỘC gọi công cụ này khi báo tổng tiền nhiều món hoặc tính mã giảm giá.',
    parameters: {
      type: 'OBJECT',
      properties: {
        items: {
          type: 'ARRAY',
          description: 'Danh sách sản phẩm khách muốn tính tiền.',
          items: {
            type: 'OBJECT',
            properties: {
              sku: { type: 'STRING', description: 'Mã SKU sản phẩm.' },
              packaging: { type: 'STRING', description: '"box" hoặc "card" (mặc định "box").' },
              quantity: { type: 'NUMBER', description: 'Số lượng (mặc định 1).' }
            },
            required: ['sku']
          }
        },
        shipping_method: { type: 'STRING', description: '"SPX" (giao tận nơi) hoặc "PICKUP" (nhận tại Showroom Biên Hòa, phí ship 0đ).' },
        voucher_code: { type: 'STRING', description: 'Mã giảm giá khách muốn áp thử (nếu có).' },
        box_protector: { type: 'BOOLEAN', description: 'True nếu khách muốn thêm hộp nhựa bảo vệ Box Protector (+15.000đ).' }
      },
      required: ['items']
    }
  },
  {
    name: 'get_active_promotions_and_vouchers',
    description: 'Lấy danh sách mã giảm giá / voucher đang hoạt động của cửa hàng, chính sách Freeship và bảng quyền lợi 5 hạng thành viên VIP (Đồng, Bạc, Vàng, Bạch Kim, Kim Cương).',
    parameters: {
      type: 'OBJECT',
      properties: {}
    }
  },
  {
    name: 'get_store_policies',
    description: 'Tra cứu chính sách chính thức của MINI GT Biên Hòa: vận chuyển SPX, nhận tại Showroom Biên Hòa (giữ xe tối đa 7 ngày), thanh toán VietQR PayOS / cọc 30% / điều kiện COD, phân biệt Box vs Blister Card, tích điểm đổi quà, hoặc thông tin nhóm tác giả & đồ án.',
    parameters: {
      type: 'OBJECT',
      properties: {
        topic: {
          type: 'STRING',
          description: 'Chủ đề: "all", "shipping", "showroom_pickup", "payment_cod_deposit", "box_vs_card", "loyalty", hoặc "creators".'
        }
      }
    }
  },
  {
    name: 'get_my_account_and_orders',
    description: 'Tra cứu thông tin tài khoản, hạng VIP, điểm tích lũy và danh sách đơn hàng / mã vận đơn SPX của CHÍNH khách hàng đang đăng nhập.',
    parameters: {
      type: 'OBJECT',
      properties: {
        order_code: { type: 'STRING', description: 'Mã đơn hàng cụ thể nếu khách hỏi 1 đơn (VD: "MGT-261224-1234"). Để trống để xem các đơn gần nhất.' }
      }
    }
  },
  {
    name: 'escalate_to_human_admin',
    description: 'Chuyển yêu cầu cho Admin Thịnh & Nam trực tiếp hỗ trợ. CHỈ gọi khi: khách khiếu nại hàng lỗi/hư hỏng, yêu cầu hủy đơn/hoàn tiền phức tạp, hỏi mua sỉ số lượng lớn (>= 5 xe), hoặc khách chủ động yêu cầu gặp nhân viên/Admin.',
    parameters: {
      type: 'OBJECT',
      properties: {
        reason: { type: 'STRING', description: 'Mã lý do ngắn: "complaint", "refund_cancel", "wholesale", "human_requested", hoặc "complex_issue".' },
        summary: { type: 'STRING', description: 'Tóm tắt ngắn gọn 1 câu vấn đề của khách để Admin nắm ngay.' }
      },
      required: ['reason', 'summary']
    }
  }
];

function serializeProductBrief(p) {
  const canBox = p.PackagingType !== 'card_only';
  const canCard = p.PackagingType !== 'box_only';
  const totalAvail = (canBox ? p.StockBox : 0) + (canCard ? p.StockCard : 0);
  const isSoldOut = p.Status === 'sold_out' || p.Status === 'out_of_stock' || totalAvail <= 0;
  const dep = p.Status === 'pre_order'
    ? (p.DepositAmount > 0 ? p.DepositAmount : Math.round((canBox ? p.PriceBox : p.PriceCard) * ((p.DepositPercent || 30) / 100)))
    : 0;
  return {
    sku: p.Sku,
    name: p.Name,
    brand: p.Brand,
    scale: p.Scale || '1:64',
    category: p.CategoryName,
    status: isSoldOut ? 'sold_out' : (p.Status === 'pre_order' ? 'pre_order' : 'in_stock'),
    packaging_type: p.PackagingType,
    price_box: canBox ? p.PriceBox : null,
    price_box_formatted: canBox ? formatVnd(p.PriceBox) : null,
    stock_box: canBox ? p.StockBox : 0,
    price_card: canCard ? p.PriceCard : null,
    price_card_formatted: canCard ? formatVnd(p.PriceCard) : null,
    stock_card: canCard ? p.StockCard : 0,
    discount_percent: p.DiscountPercent || 0,
    preorder_deposit: dep > 0 ? formatVnd(dep) : null,
    expected_delivery: p.Status === 'pre_order' ? (p.ExpectedDelivery || null) : null,
    sold_count: p.SoldCount || 0,
    ribbon: p.RibbonLabel || null
  };
}

function scoreProductMatch(p, rawQuery) {
  if (!rawQuery) return 1;
  const q = normVi(rawQuery);
  if (!q) return 1;
  const hay = normVi([
    p.Sku, p.CarNumber, p.Name, p.Brand, p.CategoryName,
    p.RibbonLabel, p.EditionNote, p.Description,
    Array.isArray(p.SpecAttributes) ? p.SpecAttributes.map(s => `${s.label} ${s.value}`).join(' ') : ''
  ].filter(Boolean).join(' '));

  const skuLow = normVi(p.Sku).replace(/[^a-z0-9]/g, '');
  const qClean = q.replace(/[^a-z0-9]/g, '');
  if (qClean && (skuLow === qClean || skuLow.endsWith(qClean) && qClean.length >= 3)) return 120;

  // Synonym expansion for common Vietnamese collector queries
  const expandedTokens = new Set(q.split(/\s+/).filter(w => w.length >= 2));
  if (/\bkhung long hong\b|\bmau hong\b/.test(q)) ['roxy', 'pink', '77'].forEach(t => expandedTokens.add(t));
  if (/\bkhung long xanh\b/.test(q)) ['rexy', 'green', '80'].forEach(t => expandedTokens.add(t));
  if (/\bxuong\b|\bhalloween\b/.test(q)) ['skeleton'].forEach(t => expandedTokens.add(t));
  if (/\bbo tot\b|\bredbull\b/.test(q)) ['red', 'bull', 'rb18', 'rb19', 'verstappen'].forEach(t => expandedTokens.add(t));
  if (/\bthan rong\b|\bxe do\b/.test(q)) ['lbwk', 'liberty', 'silhouette'].forEach(t => expandedTokens.add(t));
  if (/\bxe nhat\b|\bjdm\b/.test(q)) ['nissan', 'silvia', 's15', 'skyline', 'gtr', 'supra', 'toyota', 'lbwk'].forEach(t => expandedTokens.add(t));

  let score = 0;
  if (hay.includes(q)) score += 45;
  for (const tok of expandedTokens) {
    if (['xe', 'mo', 'hinh', 'mau', 'con', 'ban', 'gia', 'shop', 'cho', 'hoi', 'tim', 'mua'].includes(tok)) continue;
    if (hay.includes(tok)) score += tok.length >= 4 ? 14 : 9;
  }
  return score;
}

async function executeAgentTool(name, args = {}, context = {}) {
  const { storeData, opts = {}, collectedSkus, escalationState } = context;
  const products = storeData?.products || [];
  const coupons = storeData?.coupons || [];
  const shop = storeData?.shop || {};

  if (name === 'search_products') {
    const q = String(args.query || '').trim();
    const statusFilter = String(args.status || 'all').toLowerCase();
    const packFilter = String(args.packaging || 'any').toLowerCase();
    const minP = Number(args.min_price) > 0 ? Number(args.min_price) : 0;
    const maxP = Number(args.max_price) > 0 ? Number(args.max_price) : Infinity;
    const discOnly = Boolean(args.discount_only);
    const sortBy = String(args.sort_by || 'relevance').toLowerCase();
    const lim = Math.max(1, Math.min(10, parseInt(args.limit, 10) || 6));

    let list = products.map(p => ({ p, score: scoreProductMatch(p, q) }));
    if (q) list = list.filter(x => x.score > 0);

    list = list.filter(({ p }) => {
      const canBox = p.PackagingType !== 'card_only';
      const canCard = p.PackagingType !== 'box_only';
      const totalAvail = (canBox ? p.StockBox : 0) + (canCard ? p.StockCard : 0);
      const isSoldOut = p.Status === 'sold_out' || p.Status === 'out_of_stock' || totalAvail <= 0;

      if (statusFilter === 'in_stock' && (isSoldOut || p.Status === 'pre_order')) return false;
      if (statusFilter === 'pre_order' && (isSoldOut || p.Status !== 'pre_order')) return false;
      if (packFilter === 'box' && (!canBox || p.StockBox <= 0)) return false;
      if (packFilter === 'card' && (!canCard || p.StockCard <= 0)) return false;
      if (discOnly && !(p.DiscountPercent > 0)) return false;

      const refPrice = packFilter === 'card' && canCard ? p.PriceCard : (canBox ? p.PriceBox : p.PriceCard);
      if (refPrice < minP || refPrice > maxP) return false;
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'price_asc') return (a.p.PriceBox || a.p.PriceCard) - (b.p.PriceBox || b.p.PriceCard);
      if (sortBy === 'price_desc') return (b.p.PriceBox || b.p.PriceCard) - (a.p.PriceBox || a.p.PriceCard);
      if (sortBy === 'best_selling') return (b.p.SoldCount || 0) - (a.p.SoldCount || 0) || b.score - a.score;
      if (sortBy === 'discount_desc') return (b.p.DiscountPercent || 0) - (a.p.DiscountPercent || 0) || b.score - a.score;
      return b.score - a.score || (b.p.SoldCount || 0) - (a.p.SoldCount || 0);
    });

    const top = list.slice(0, lim).map(x => serializeProductBrief(x.p));
    top.slice(0, 4).forEach(item => collectedSkus.add(item.sku));
    return {
      total_matched: list.length,
      returned: top.length,
      products: top
    };
  }

  if (name === 'get_product_details') {
    const rawSkus = Array.isArray(args.skus) ? args.skus.slice(0, 4) : [];
    const found = [];
    for (const raw of rawSkus) {
      const clean = normVi(raw).replace(/[^a-z0-9]/g, '');
      if (!clean) continue;
      const exact = products.find(p => normVi(p.Sku).replace(/[^a-z0-9]/g, '') === clean || String(p.ProductId) === clean)
        || products.find(p => normVi(p.Sku).replace(/[^a-z0-9]/g, '').endsWith(clean) && clean.length >= 3)
        || products.map(p => ({ p, s: scoreProductMatch(p, raw) })).sort((a, b) => b.s - a.s)[0]?.p;
      if (exact && !found.some(f => f.ProductId === exact.ProductId)) {
        found.push(exact);
      }
    }
    found.forEach(p => collectedSkus.add(p.Sku));
    return {
      found_count: found.length,
      products: found.map(p => ({
        ...serializeProductBrief(p),
        car_number: p.CarNumber || null,
        base_price_box: p.PackagingType !== 'card_only' ? formatVnd(p.BasePriceBox) : null,
        base_price_card: p.PackagingType !== 'box_only' ? formatVnd(p.BasePriceCard) : null,
        description: p.Description || null,
        edition_note: p.EditionNote || null,
        specs: p.SpecAttributes || []
      }))
    };
  }

  if (name === 'calculate_order_quote') {
    const reqItems = Array.isArray(args.items) ? args.items.slice(0, 8) : [];
    const shipMethod = String(args.shipping_method || 'SPX').toUpperCase() === 'PICKUP' ? 'PICKUP' : 'SPX';
    const protectorFee = args.box_protector ? 15000 : 0;
    const voucherCode = String(args.voucher_code || '').trim().toUpperCase();

    let subtotal = 0;
    let hasPreOrder = false;
    let rawPreDeposit = 0;
    const lines = [];
    const warnings = [];

    for (const it of reqItems) {
      const clean = normVi(it.sku || '').replace(/[^a-z0-9]/g, '');
      const p = products.find(x => normVi(x.Sku).replace(/[^a-z0-9]/g, '') === clean)
        || products.map(x => ({ x, s: scoreProductMatch(x, it.sku) })).filter(o => o.s > 10).sort((a, b) => b.s - a.s)[0]?.x;
      if (!p) {
        warnings.push(`Không tìm thấy mã xe "${it.sku}".`);
        continue;
      }
      collectedSkus.add(p.Sku);
      const qty = Math.max(1, Math.min(20, parseInt(it.quantity, 10) || 1));
      let pack = String(it.packaging || 'box').toLowerCase() === 'card' ? 'card' : 'box';
      if (p.PackagingType === 'box_only') pack = 'box';
      if (p.PackagingType === 'card_only') pack = 'card';

      const avail = pack === 'card' ? p.StockCard : p.StockBox;
      if (avail < qty) {
        warnings.push(`Mẫu [${p.Sku}] bản ${pack === 'card' ? 'Card' : 'Box'} hiện chỉ còn ${avail} chiếc.`);
      }
      const unit = pack === 'card' ? p.PriceCard : p.PriceBox;
      const lineTotal = unit * qty;
      subtotal += lineTotal;

      if (p.Status === 'pre_order') {
        hasPreOrder = true;
        const pct = Math.min(100, Math.max(10, Number(p.DepositPercent || 30)));
        rawPreDeposit += Math.round(unit * (pct / 100)) * qty;
      }
      lines.push({
        sku: p.Sku,
        name: p.Name,
        packaging: pack === 'card' ? 'Bản Card (Blister)' : 'Bản Hộp (Box)',
        quantity: qty,
        unit_price: formatVnd(unit),
        line_total: formatVnd(lineTotal),
        is_pre_order: p.Status === 'pre_order'
      });
    }

    const cfg = await settingsService.getAll().catch(() => ({}));
    const baseShip = Number.isFinite(Number(cfg?.shipping_fee)) && Number(cfg.shipping_fee) >= 0 ? Number(cfg.shipping_fee) : (shop.shippingFee || 11000);
    const freeThreshold = Number(cfg?.free_shipping_threshold) > 0 ? Number(cfg.free_shipping_threshold) : (shop.freeShipThreshold || 1000000);
    const shippingFee = shipMethod === 'PICKUP' ? 0 : (subtotal >= freeThreshold && subtotal > 0 ? 0 : baseShip);

    let voucherDiscount = 0;
    let voucherNote = null;
    if (voucherCode && subtotal > 0) {
      try {
        const userContext = opts.userId ? { userId: opts.userId, email: opts.customerEmail, phone: opts.customerPhone } : null;
        const vRes = await couponService.validateAndApplyCoupon(voucherCode, subtotal, userContext, {
          email: opts.customerEmail || '',
          phone: opts.customerPhone || ''
        });
        if (vRes && vRes.valid) {
          voucherDiscount = Number(vRes.discount || 0);
          voucherNote = `Áp mã ${voucherCode} thành công (-${formatVnd(voucherDiscount)}).`;
        } else {
          voucherNote = vRes?.message || `Mã ${voucherCode} chưa đủ điều kiện áp dụng.`;
        }
      } catch (e) {
        voucherNote = e.message || `Không kiểm tra được mã ${voucherCode}.`;
      }
    }

    const productPayable = Math.max(0, subtotal + protectorFee - voucherDiscount);
    const grandTotal = productPayable + shippingFee;
    const deposit30 = hasPreOrder && rawPreDeposit > 0
      ? Math.min(productPayable, rawPreDeposit + Math.round(protectorFee * 0.3))
      : Math.min(productPayable, Math.round(productPayable * 0.3));

    return {
      lines,
      subtotal: formatVnd(subtotal),
      box_protector_fee: protectorFee > 0 ? formatVnd(protectorFee) : '0đ',
      voucher_discount: voucherDiscount > 0 ? `-${formatVnd(voucherDiscount)}` : '0đ',
      voucher_note: voucherNote,
      shipping_method: shipMethod === 'PICKUP' ? 'Nhận trực tiếp tại Showroom Biên Hòa (0đ)' : `Giao tận nơi SPX Express (${shippingFee === 0 ? 'Miễn phí Freeship' : formatVnd(shippingFee)})`,
      shipping_fee: formatVnd(shippingFee),
      amount_to_reach_freeship: (shipMethod === 'SPX' && shippingFee > 0 && subtotal < freeThreshold)
        ? formatVnd(freeThreshold - subtotal)
        : '0đ (Đã đủ điều kiện Freeship)',
      grand_total: formatVnd(grandTotal),
      deposit_option_30pct: formatVnd(deposit30),
      remaining_after_deposit: formatVnd(grandTotal - deposit30),
      cod_note: hasPreOrder
        ? 'Đơn có xe Pre-Order bắt buộc đặt cọc giữ suất qua VietQR PayOS (không áp dụng COD 100%).'
        : 'Ship COD 100% chỉ mở cho hội viên VIP Bạch Kim trở lên (tích lũy đơn đã giao > 1.000.000đ); khách mới có thể chọn Đặt cọc 30% hoặc Chuyển khoản VietQR.',
      warnings
    };
  }

  if (name === 'get_active_promotions_and_vouchers') {
    const now = Date.now();
    const activeCoupons = (coupons || [])
      .filter(c => (c.isActive ?? c.IsActive) !== false)
      .filter(c => {
        const exp = c.endDate || c.EndDate || c.expiresAt || c.ExpiresAt;
        return !exp || new Date(exp).getTime() > now;
      })
      .slice(0, 8)
      .map(c => {
        const code = c.code || c.Code;
        const type = String(c.discountType || c.DiscountType || 'fixed').toLowerCase();
        const val = Number(c.discountValue ?? c.DiscountValue ?? 0);
        const minOrd = Number(c.minOrderAmount ?? c.MinOrderAmount ?? 0);
        const maxDisc = Number(c.maxDiscountAmount ?? c.MaxDiscountAmount ?? 0);
        const minVip = Number(c.minVipLevel ?? c.MinVipLevel ?? 0);
        return {
          code,
          benefit: type === 'percent' || type === 'percentage'
            ? `Giảm ${val}%${maxDisc > 0 ? ` (tối đa ${formatVnd(maxDisc)})` : ''}`
            : `Giảm ${formatVnd(val)}`,
          min_order: minOrd > 0 ? formatVnd(minOrd) : '0đ',
          vip_requirement: minVip > 0 ? `Từ hạng VIP cấp ${minVip}` : 'Mọi khách hàng'
        };
      });

    const saleModels = products
      .filter(p => p.DiscountPercent > 0 && p.Status !== 'sold_out' && (p.StockBox + p.StockCard) > 0)
      .sort((a, b) => b.DiscountPercent - a.DiscountPercent)
      .slice(0, 5)
      .map(serializeProductBrief);

    return {
      freeship_policy: `Phí ship đồng giá SPX Express ${formatVnd(shop.shippingFee || 11000)}, miễn phí vận chuyển cho đơn từ ${formatVnd(shop.freeShipThreshold || 1000000)} hoặc nhận trực tiếp tại Showroom Biên Hòa.`,
      active_vouchers: activeCoupons,
      top_discounted_models: saleModels,
      vip_tiers: [
        'Hạng Đồng (Mặc định khi tạo tài khoản)',
        'Hạng Bạc (Tích lũy tiền hàng đã giao từ 200.000đ)',
        'Hạng Vàng (Từ 500.000đ)',
        'VIP Bạch Kim (Trên 1.000.000đ — Mở khóa đặc quyền Ship COD 100%)',
        'VIP Kim Cương (Từ 3.000.000đ — Ưu tiên suất Secret Chase & voucher độc quyền)'
      ]
    };
  }

  if (name === 'get_store_policies') {
    const cfg = await settingsService.getAll().catch(() => ({}));
    const shipFee = Number.isFinite(Number(cfg?.shipping_fee)) ? Number(cfg.shipping_fee) : (shop.shippingFee || 11000);
    const freeTh = Number(cfg?.free_shipping_threshold) || (shop.freeShipThreshold || 1000000);
    return {
      store_name: shop.name || 'MINI GT STORE BIÊN HÒA',
      address: shop.address || '38/2 Võ Thị Sáu, P. Quyết Thắng, TP. Biên Hòa, Đồng Nai',
      hours: shop.hours || '8:00 – 21:00 hằng ngày',
      hotline_zalo: shop.hotline || '0981.903.400',
      shipping_spx: `Giao toàn quốc qua SPX Express đồng giá ${formatVnd(shipFee)}, Freeship đơn từ ${formatVnd(freeTh)}. Có bọc chống sốc 3 lớp bảo vệ góc hộp.`,
      showroom_pickup: 'Khách có thể chọn Nhận trực tiếp tại Showroom Biên Hòa (phí ship 0đ), hẹn ngày đến lấy và được giữ xe tối đa 7 ngày. Quá 7 ngày không đến nhận đơn sẽ tự động hủy.',
      payment_and_cod: 'Hỗ trợ quét mã VietQR PayOS tự động xác nhận tức thì (100% hoặc đặt cọc 30% trên tiền xe). Ship COD 100% chỉ dành cho thành viên VIP Bạch Kim trở lên (đã tích lũy tiền hàng > 1.000.000đ) để chống bom đơn.',
      box_vs_card: '100% chính hãng TSM-Model / Pop Race / Kaido House tỷ lệ 1:64. Bản Hộp giấy (Box) nhỏ gọn, dễ mở trưng bày sa bàn. Bản Vỉ nhựa (Blister Card) ép seal nhựa trong suốt kèm bìa artwork đẹp để treo tường sưu tầm giữ giá. Có tùy chọn Hộp bảo vệ Box Protector (+15.000đ).',
      loyalty_points: 'Khách đăng ký hội viên được tích điểm khi mua hàng & làm nhiệm vụ để đổi voucher hoặc mô hình quà tặng trong mục Hồ sơ hội viên.',
      creators_and_project: 'Website thuộc Đồ án Thiết kế Web Thương mại Điện tử tại Trường Đại Học Lạc Hồng (LHU) — TP. Biên Hòa, phát triển bởi 2 đồng sáng lập: Đỗ Quốc Thịnh (Full-Stack Lead, Backend, DB & AI) và Nguyễn Đình Nam (Frontend & UI/UX Architect).'
    };
  }

  if (name === 'get_my_account_and_orders') {
    const uid = Number(opts.userId || 0);
    if (!uid || uid <= 0) {
      return {
        authenticated: false,
        instruction: 'Khách hàng CHƯA đăng nhập. Hãy hướng dẫn khách bấm nút "Đăng nhập" ở góc phải trên cùng để xem đơn hàng, mã vận đơn SPX và điểm VIP bảo mật.'
      };
    }

    const specificCode = String(args.order_code || '').trim().replace(/^#/, '');
    const [listRes, loyalty] = await Promise.all([
      orderService.listOrders({
        userId: uid,
        userEmail: opts.customerEmail || '',
        userPhone: opts.customerPhone || '',
        q: specificCode || undefined,
        page: 1,
        pageSize: 5,
        skipAutoCancel: true
      }).catch(() => ({ items: [] })),
      loyaltyService.getUserOverview(uid).catch(() => null)
    ]);

    const orders = (listRes?.items || []).map(o => ({
      order_code: o.code,
      status: o.status,
      payment_status: o.paymentStatus,
      payment_method: o.paymentMethod,
      shipping_method: o.shippingMethod,
      tracking_code: o.trackingCode || null,
      total: formatVnd(o.total),
      deposit_amount: o.depositAmount > 0 ? formatVnd(o.depositAmount) : null,
      payable_on_delivery: o.payableOnDelivery != null ? formatVnd(o.payableOnDelivery) : null,
      created_at: o.createdAt,
      items: (o.items || []).map(it => `${it.productName} (${it.packagingOption === 'card' ? 'Card' : 'Box'} x${it.quantity})`)
    }));

    return {
      authenticated: true,
      customer_name: opts.customerName || 'Hội viên',
      loyalty_points: loyalty?.balance ?? null,
      orders_count_returned: orders.length,
      orders
    };
  }

  if (name === 'escalate_to_human_admin') {
    escalationState.triggered = true;
    escalationState.reason = String(args.reason || 'human_requested').slice(0, 60);
    escalationState.summary = String(args.summary || '').slice(0, 200);
    return {
      escalated: true,
      note: 'Đã gắn cờ chuyển cuộc trò chuyện lên bảng chờ ưu tiên của Admin Thịnh & Nam. Hãy thông báo lịch sự, ngắn gọn cho khách biết Admin đã nhận thông báo và sẽ phản hồi sớm.'
    };
  }

  return { error: `Unknown tool: ${name}` };
}

// =====================================================================
// 4. SYSTEM PROMPT — SHARP, THOUGHTFUL, NON-ROBOTIC DIECAST CONSULTANT
// =====================================================================
function buildAgentSystemPrompt(opts = {}) {
  const authLine = opts.userId
    ? `Khách hàng đang đăng nhập: "${opts.customerName || 'Hội viên'}" (Đã xác thực — được phép gọi get_my_account_and_orders nếu khách hỏi đơn hàng/điểm VIP của họ).`
    : 'Khách hàng hiện là KHÁCH VÃNG LAI (chưa đăng nhập — nếu hỏi đơn cá nhân/điểm VIP, hãy nhắc đăng nhập).';

  return [
    'Bạn là "Bé Bot 1:64" — chuyên viên tư vấn mô hình xe diecast tỷ lệ 1:64 của MINI GT STORE BIÊN HÒA (38/2 Võ Thị Sáu, TP. Biên Hòa, Đồng Nai).',
    authLine,
    '',
    'NGUYÊN TẮC TƯ DUY & TRẢ LỜI (BẮT BUỘC):',
    '1. TRUNG THỰC DỮ LIỆU 100%: TUYỆT ĐỐI KHÔNG tự bịa mã SKU, giá tiền, tồn kho, mã voucher hay trạng thái đơn hàng. Trước khi nêu giá/tồn kho/gợi ý xe/tính tổng tiền/chính sách, PHẢI gọi công cụ (tool) tương ứng để lấy số liệu sống từ PostgreSQL.',
    '2. ĐÚNG TRỌNG TÂM & TỰ NHIÊN (KHÔNG KIỂU VĂN MẪU AI):',
    '   - Trả lời thẳng vào câu hỏi ngay dòng đầu tiên. Ngắn gọn 2–6 dòng hoặc gạch đầu dòng súc tích, dễ quét mắt trên khung chat nhỏ.',
    '   - Xưng "em" (hoặc "Bé Bot") — gọi khách là "anh/chị". KHÔNG dùng câu sáo rỗng kiểu "Câu hỏi rất tuyệt vời!", "Với tư cách là AI...".',
    '3. TƯ DUY TƯ VẤN CÓ CHIỀU SÂU & CHUẨN DÂN SƯU TẦM DIECAST:',
    '   - Chuẩn kiến thức quy cách: Bản Box = Hộp giấy (Paper Box) nhỏ gọn, dễ mở lấy xe trưng bày sa bàn; Bản Card = Vỉ nhựa ép seal trong suốt (Blister Card) kèm bìa artwork đẹp để treo tường sưu tầm giữ giá (tuyệt đối không nhầm Box là hộp nhựa).',
    '   - Khi khách phân vân hoặc nhờ tư vấn/so sánh: phân tích rõ điểm khác biệt (giá Box vs Blister Card, sẵn hàng giao ngay vs Pre-Order cọc 30%, độ hot/lượt bán, chênh lệch để chạm mốc Freeship).',
    '   - Khi nhắc tới mẫu xe cụ thể có trong kho, LUÔN đính kèm mã trong ngoặc vuông dạng `[SKU]` (VD: `[MGT00465]`) để giao diện tự động hiện thẻ ảnh xe & nút mua nhanh cho khách.',
    '   - Khi báo tổng tiền từ 2 món hoặc áp voucher, BẮT BUỘC gọi `calculate_order_quote` thay vì tự cộng nhẩm.',
    '4. CHUYỂN ADMIN ĐÚNG LÚC: Chỉ gọi `escalate_to_human_admin` khi khách khiếu nại lỗi/hỏng, tranh chấp hoàn tiền, hỏi mua sỉ >= 5 xe, hoặc yêu cầu gặp người thật.'
  ].join('\n');
}

function cleanModelOutput(rawText) {
  return String(rawText || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/\[ESCALATE\]/gi, '')
    .trim();
}

// =====================================================================
// 5. PROVIDER RUNNERS: GEMINI (NATIVE THINKING + TOOLS) & GROQ (OPENAI TOOLS)
// =====================================================================
async function runGeminiAgent({ userMessage, history, storeData, opts }) {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey || Date.now() < providerCooldownUntil.gemini) return null;

  const thinkingBudget = computeThinkingBudget(userMessage);
  const systemText = buildAgentSystemPrompt(opts);
  const trimmedPrior = buildTrimmedHistory(history);
  const baseContents = [];
  for (const h of trimmedPrior) {
    const role = h.isUser ? 'user' : 'model';
    if (baseContents.length && baseContents[baseContents.length - 1].role === role) {
      baseContents[baseContents.length - 1].parts[0].text += `\n${h.text}`;
    } else {
      baseContents.push({ role, parts: [{ text: h.text }] });
    }
  }
  if (baseContents.length && baseContents[0].role === 'model') baseContents.shift();
  baseContents.push({ role: 'user', parts: [{ text: String(userMessage || '').trim() }] });

  const modelsToTry = Array.from(new Set(DEFAULT_GEMINI_MODELS.filter(Boolean)));

  for (const modelName of modelsToTry) {
    const contents = baseContents.map(c => ({ role: c.role, parts: c.parts.map(p => ({ ...p })) }));
    const collectedSkus = new Set();
    const escalationState = { triggered: false, reason: null, summary: null };
    let apiCalls = 0;
    let toolCalls = 0;
    let promptTokens = 0;
    let completionTokens = 0;
    const startedAt = Date.now();
    let switchNextModel = false;

    for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);
      try {
        const generationConfig = {
          temperature: 0.25,
          topP: 0.9,
          maxOutputTokens: 900
        };
        if (/2\.5|3/.test(modelName)) {
          generationConfig.thinkingConfig = { thinkingBudget: round === 0 ? thinkingBudget : 0 };
        }

        apiCalls += 1;
        const resp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemText }] },
              contents,
              tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
              generationConfig
            })
          }
        );

        if (resp.status === 429) {
          await recordAiUsage({
            provider: 'gemini',
            apiCalls: 1,
            rateLimit429: 1,
            model: modelName,
            errorMsg: `HTTP 429 on ${modelName}`
          });
          switchNextModel = true;
          break;
        }

        if (!resp.ok) {
          const errBody = await resp.text().catch(() => '');
          await recordAiUsage({
            provider: 'gemini',
            apiCalls: 1,
            errors: 1,
            model: modelName,
            errorMsg: `HTTP ${resp.status}: ${errBody.slice(0, 140)}`
          });
          switchNextModel = true;
          break;
        }

        const data = await resp.json();
        promptTokens += Number(data?.usageMetadata?.promptTokenCount || 0);
        completionTokens += Number(data?.usageMetadata?.candidatesTokenCount || 0) + Number(data?.usageMetadata?.thoughtsTokenCount || 0);

        const cand = data?.candidates?.[0];
        const parts = cand?.content?.parts || [];
        if (!cand || cand.finishReason === 'SAFETY' || !parts.length) {
          switchNextModel = true;
          break;
        }

        const fnCalls = parts.filter(p => p && p.functionCall && p.functionCall.name);
        if (fnCalls.length > 0 && round < MAX_TOOL_ROUNDS) {
          // Preserve complete model content parts (including thoughtSignature for Gemini 2.5/3)
          contents.push({ role: 'model', parts });
          const responseParts = [];
          for (const fcPart of fnCalls) {
            toolCalls += 1;
            const fnName = fcPart.functionCall.name;
            const fnArgs = fcPart.functionCall.args || {};
            const toolResult = await executeAgentTool(fnName, fnArgs, {
              storeData,
              opts,
              collectedSkus,
              escalationState
            });
            responseParts.push({
              functionResponse: {
                name: fnName,
                response: toolResult
              }
            });
          }
          contents.push({ role: 'user', parts: responseParts });
          continue;
        }

        const finalText = cleanModelOutput(
          parts
            .filter(p => p && typeof p.text === 'string' && !p.thought)
            .map(p => p.text)
            .join('')
        );

        if (finalText) {
          const latencyMs = Date.now() - startedAt;
          await recordAiUsage({
            provider: 'gemini',
            apiCalls,
            chatReplies: 1,
            toolCalls,
            promptTokens,
            completionTokens,
            latencyMs,
            model: modelName
          });
          return {
            provider: 'gemini',
            model: modelName,
            text: finalText,
            collectedSkus: Array.from(collectedSkus),
            escalationState
          };
        }
        switchNextModel = true;
        break;
      } catch (err) {
        await recordAiUsage({
          provider: 'gemini',
          apiCalls: 1,
          errors: 1,
          model: modelName,
          errorMsg: err.message
        });
        switchNextModel = true;
        break;
      } finally {
        clearTimeout(timer);
      }
    }

    if (!switchNextModel) break;
  }

  // All Gemini Flash models failed or hit 429 -> short 45s cooldown so traffic fails over fast
  providerCooldownUntil.gemini = Date.now() + COOLDOWN_ON_429_MS;
  return null;
}

function toOpenAiTools() {
  const convertSchema = (node) => {
    if (!node || typeof node !== 'object') return node;
    const out = { ...node };
    if (typeof out.type === 'string') out.type = out.type.toLowerCase();
    if (out.properties) {
      const nextProps = {};
      for (const [k, v] of Object.entries(out.properties)) nextProps[k] = convertSchema(v);
      out.properties = nextProps;
    }
    if (out.items) out.items = convertSchema(out.items);
    return out;
  };
  return TOOL_DECLARATIONS.map(t => ({
    type: 'function',
    function: {
      name: t.name,
      description: t.description,
      parameters: convertSchema(t.parameters)
    }
  }));
}

async function runOpenAiCompatAgent({
  providerName,
  apiKey,
  baseUrl,
  candidateModels,
  userMessage,
  history,
  storeData,
  opts
}) {
  if (!providerName || !apiKey || !baseUrl || !Array.isArray(candidateModels) || !candidateModels.length) {
    return null;
  }

  const systemText = buildAgentSystemPrompt(opts);
  const trimmedPrior = buildTrimmedHistory(history);
  const baseMessages = [{ role: 'system', content: systemText }];
  for (const h of trimmedPrior) {
    baseMessages.push({
      role: h.isUser ? 'user' : 'assistant',
      content: h.text
    });
  }
  baseMessages.push({ role: 'user', content: String(userMessage || '').trim() });
  const tools = toOpenAiTools();

  for (const modelName of candidateModels) {
    const messages = baseMessages.map(m => ({ ...m }));
    const collectedSkus = new Set();
    const escalationState = { triggered: false, reason: null, summary: null };
    let apiCalls = 0;
    let toolCalls = 0;
    let promptTokens = 0;
    let completionTokens = 0;
    const startedAt = Date.now();
    let tryNext = false;

    for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);
      try {
        apiCalls += 1;
        const resp = await fetch(`${baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`
          },
          signal: controller.signal,
          body: JSON.stringify({
            model: modelName,
            temperature: 0.25,
            max_tokens: 850,
            messages,
            tools,
            tool_choice: round < MAX_TOOL_ROUNDS ? 'auto' : 'none'
          })
        });

        if (resp.status === 429) {
          await recordAiUsage({
            provider: providerName,
            apiCalls: 1,
            rateLimit429: 1,
            model: modelName,
            errorMsg: `HTTP 429 on ${modelName}`
          });
          tryNext = true;
          break;
        }

        if (!resp.ok) {
          const errBody = await resp.text().catch(() => '');
          await recordAiUsage({
            provider: providerName,
            apiCalls: 1,
            errors: 1,
            model: modelName,
            errorMsg: `HTTP ${resp.status}: ${errBody.slice(0, 140)}`
          });
          tryNext = true;
          break;
        }

        const data = await resp.json();
        promptTokens += Number(data?.usage?.prompt_tokens || 0);
        completionTokens += Number(data?.usage?.completion_tokens || 0);

        const msg = data?.choices?.[0]?.message;
        if (!msg) {
          tryNext = true;
          break;
        }

        if (Array.isArray(msg.tool_calls) && msg.tool_calls.length > 0 && round < MAX_TOOL_ROUNDS) {
          messages.push({
            role: 'assistant',
            content: msg.content || '',
            tool_calls: msg.tool_calls
          });
          for (const tc of msg.tool_calls) {
            toolCalls += 1;
            let parsedArgs = {};
            try {
              parsedArgs = tc.function?.arguments ? JSON.parse(tc.function.arguments) : {};
            } catch (_) {
              parsedArgs = {};
            }
            const toolResult = await executeAgentTool(tc.function?.name, parsedArgs, {
              storeData,
              opts,
              collectedSkus,
              escalationState
            });
            messages.push({
              role: 'tool',
              tool_call_id: tc.id,
              content: JSON.stringify(toolResult)
            });
          }
          continue;
        }

        const finalText = cleanModelOutput(msg.content);
        if (finalText) {
          const latencyMs = Date.now() - startedAt;
          await recordAiUsage({
            provider: providerName,
            apiCalls,
            chatReplies: 1,
            toolCalls,
            promptTokens,
            completionTokens,
            latencyMs,
            model: modelName
          });
          return {
            provider: providerName,
            model: modelName,
            text: finalText,
            collectedSkus: Array.from(collectedSkus),
            escalationState
          };
        }
        tryNext = true;
        break;
      } catch (err) {
        await recordAiUsage({
          provider: providerName,
          apiCalls: 1,
          errors: 1,
          model: modelName,
          errorMsg: err.message
        });
        tryNext = true;
        break;
      } finally {
        clearTimeout(timer);
      }
    }

    if (!tryNext) break;
  }

  if (providerName in providerCooldownUntil) {
    providerCooldownUntil[providerName] = Date.now() + COOLDOWN_ON_429_MS;
  }
  return null;
}

async function runGroqOrOpenAiAgent({ userMessage, history, storeData, opts }) {
  if (process.env.GROQ_API_KEY && Date.now() >= providerCooldownUntil.groq) {
    return runOpenAiCompatAgent({
      providerName: 'groq',
      apiKey: process.env.GROQ_API_KEY,
      baseUrl: (process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1').replace(/\/+$/, ''),
      candidateModels: Array.from(new Set(DEFAULT_GROQ_MODELS.filter(Boolean))),
      userMessage, history, storeData, opts
    });
  }
  if (process.env.OPENAI_API_KEY) {
    return runOpenAiCompatAgent({
      providerName: 'openai',
      apiKey: process.env.OPENAI_API_KEY,
      baseUrl: (process.env.LLM_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, ''),
      candidateModels: [process.env.LLM_MODEL || 'gpt-4o-mini'],
      userMessage, history, storeData, opts
    });
  }
  if (process.env.OPENROUTER_API_KEY) {
    return runOpenAiCompatAgent({
      providerName: 'openai',
      apiKey: process.env.OPENROUTER_API_KEY,
      baseUrl: 'https://openrouter.ai/api/v1',
      candidateModels: [process.env.LLM_MODEL || 'google/gemini-2.5-flash'],
      userMessage, history, storeData, opts
    });
  }
  return null;
}

async function runCloudflareWorkersAiAgent({ userMessage, history, storeData, opts }) {
  if (!hasCloudflareWorkersAi() || Date.now() < providerCooldownUntil.cloudflare) return null;
  const accountId = encodeURIComponent(String(process.env.CLOUDFLARE_ACCOUNT_ID).trim());
  return runOpenAiCompatAgent({
    providerName: 'cloudflare',
    apiKey: String(process.env.CLOUDFLARE_API_TOKEN).trim(),
    baseUrl: `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/v1`,
    candidateModels: Array.from(new Set(DEFAULT_CLOUDFLARE_MODELS.filter(Boolean))),
    userMessage, history, storeData, opts
  });
}

// =====================================================================
// 6. MAIN AGENT ENTRYPOINT
// =====================================================================
function hasConfiguredLlm() {
  return Boolean(
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.GROQ_API_KEY ||
    hasCloudflareWorkersAi() ||
    process.env.OPENAI_API_KEY ||
    process.env.OPENROUTER_API_KEY ||
    (process.env.LLM_API_KEY && process.env.LLM_BASE_URL)
  );
}

async function runSmartSalesAgent({ userMessage, conversationHistory = [], storeData, opts = {} }) {
  if (!hasConfiguredLlm()) return null;

  const sessionKey = opts.userId ? `u:${opts.userId}` : (opts.sessionId ? `s:${opts.sessionId}` : null);
  const rate = checkSessionRateLimit(sessionKey);
  if (!rate.allowed) {
    return {
      rateLimited: true,
      message: `Dạ anh/chị nhắn hơi nhanh nên hệ thống tạm nghỉ ${rate.retrySec} giây để xử lý chuẩn xác nhất. Anh/chị chờ vài giây rồi nhắn lại giúp em nhé!`,
      matchedSkus: [],
      isEscalated: false
    };
  }

  // Tier 0 Fast-path: 0-token instant answer for static/settings store FAQs
  const fastFaq = tryFastPathFaq(userMessage, storeData);
  if (fastFaq) {
    await recordAiUsage({
      provider: 'local_fallback',
      chatReplies: 1,
      latencyMs: 1,
      model: 'fast_path_0token'
    });
    return {
      provider: 'local_fallback',
      model: 'fast_path_0token',
      message: fastFaq.message,
      suggestions: fastFaq.suggestions || [],
      matchedSkus: [],
      isEscalated: false
    };
  }

  // Tier 1: Gemini (Thinking + Function Calling)
  let res = await runGeminiAgent({
    userMessage,
    history: conversationHistory,
    storeData,
    opts
  });

  // Tier 2: Groq / OpenAI-compat Function Calling backup
  if (!res) {
    res = await runGroqOrOpenAiAgent({
      userMessage,
      history: conversationHistory,
      storeData,
      opts
    });
  }

  // Tier 3: Cloudflare Workers AI backup (10,000 Neurons/day free)
  if (!res) {
    res = await runCloudflareWorkersAiAgent({
      userMessage,
      history: conversationHistory,
      storeData,
      opts
    });
  }

  if (!res) return null;

  return {
    provider: res.provider,
    model: res.model,
    message: res.text,
    matchedSkus: res.collectedSkus || [],
    isEscalated: Boolean(res.escalationState?.triggered),
    reason: res.escalationState?.reason || undefined,
    escalationSummary: res.escalationState?.summary || undefined
  };
}

module.exports = {
  hasConfiguredLlm,
  runSmartSalesAgent,
  recordAiUsage,
  getAiUsageDashboard,
  computeThinkingBudget,
  buildTrimmedHistory,
  tryFastPathFaq
};
