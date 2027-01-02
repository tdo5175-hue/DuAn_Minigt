/**
 * MINI GT STORE - BACKEND SERVER (CLOUD READY)
 */
const express = require('express');
const path = require('path');
require('dotenv').config({ quiet: true });

const db = require('./config/db');
const { errorHandler } = require('./utils/http');
const {
  isAllowedCorsOrigin,
  securityHeaders,
  requestContextLogger,
  createRateLimiter
} = require('./middleware/security');

const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const orderRoutes = require('./routes/orders');
const newsletterRoutes = require('./routes/newsletter');
const settingsRoutes = require('./routes/settings');
const adRoutes = require('./routes/ads');
const adminRoutes = require('./routes/admin');
const couponRoutes = require('./routes/coupons');
const chatRoutes = require('./routes/chat');
const notificationRoutes = require('./routes/notifications');
const analyticsRoutes = require('./routes/analytics');
const loyaltyRoutes = require('./routes/loyalty');
const notificationService = require('./services/notificationService');
const adService = require('./services/adService');
const { mountSwagger } = require('./config/swagger');
const { autoCancelExpiredUnpaidOrders } = require('./services/orderService');

const app = express();
const PORT = process.env.PORT || 5000;

// =================================================================
// 1. BẢO MẬT HTTP, TRUY VẾT REQUEST & CORS WHITELIST CHUẨN PRODUCTION
// =================================================================
app.disable('x-powered-by');
app.use(securityHeaders);
app.use(requestContextLogger);

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && isAllowedCorsOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
  } else if (!origin) {
    res.setHeader('Access-Control-Allow-Origin', '*');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization, Idempotency-Key, X-Request-Id');
  res.setHeader('Access-Control-Expose-Headers', 'X-Request-Id, X-Idempotency-Replayed, X-RateLimit-Limit, X-RateLimit-Remaining');

  // Trả về ngay mã 200 cho mọi request kiểm tra Preflight (OPTIONS)
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  next();
});

// 2. Parsing Middlewares
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Middleware chuẩn hóa URL tương thích môi trường Vercel Serverless
app.use((req, res, next) => {
  const originalUrl = req.headers['x-forwarded-uri'] || req.headers['x-matched-path'];
  if (originalUrl) {
    if (req.url === '/api/index.js' || req.url === '/api' || req.url === '/api/index' || req.url.startsWith('/api/[...all]') || !req.url.startsWith('/api')) {
      req.url = originalUrl.startsWith('/api') ? originalUrl : `/api${originalUrl}`;
    }
  }
  next();
});

// 3. Phục vụ Static Files
const rootDir = path.join(__dirname, '..');
app.use('/data', express.static(path.join(rootDir, 'data'), {
  maxAge: '1d',
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.json')) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
    }
  }
}));
app.use(express.static(rootDir));

app.get('/admin', (req, res) => {
  res.sendFile(path.join(rootDir, 'admin', 'index.html'));
});

// Disable browser/proxy caching for all dynamic API JSON endpoints (excluding cached binary images)
app.use(['/api', '/auth', '/products', '/orders', '/newsletter', '/settings', '/ads', '/notifications', '/admin', '/coupons', '/chat', '/analytics', '/loyalty', '/categories'], (req, res, next) => {
  const url = String(req.originalUrl || req.url || '');
  if (!url.startsWith('/api/images/') && !url.startsWith('/images/')) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
  }
  next();
});

// Rate Limiting chống brute-force mật khẩu/OTP, spam đơn hàng và spam AI Chat
const authRateLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 25,
  keyPrefix: 'auth',
  message: 'Bạn thử đăng nhập/xác thực quá nhiều lần. Vui lòng chờ vài phút rồi thử lại.'
});
const orderCreateRateLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 20,
  keyPrefix: 'order_create',
  message: 'Bạn đang tạo đơn quá nhanh. Vui lòng chờ giây lát rồi thử lại.'
});
const chatSendRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 25,
  keyPrefix: 'chat_send',
  message: 'Bạn nhắn tin quá nhanh. Vui lòng chờ vài giây rồi tiếp tục nhé!'
});

app.post(['/api/auth/login', '/auth/login', '/api/auth/register', '/auth/register', '/api/auth/forgot-password', '/auth/forgot-password', '/api/auth/verify-pin', '/auth/verify-pin'], authRateLimiter);
app.post(['/api/orders', '/orders'], orderCreateRateLimiter);
app.post(['/api/chat/message', '/chat/message'], chatSendRateLimiter);

// 4. API Routes (Hỗ trợ cả tiền tố /api và không có /api để tương thích 100% với Vercel Serverless)
mountSwagger(app);
app.use(['/api/auth', '/auth'], authRoutes);
app.use(['/api/products', '/products'], productRoutes);
app.use(['/api/orders', '/orders'], orderRoutes);
app.use(['/api/newsletter', '/newsletter'], newsletterRoutes);
app.use(['/api/settings', '/settings'], settingsRoutes);
app.use(['/api/ads', '/ads'], adRoutes);
app.use(['/api/notifications', '/notifications'], notificationRoutes.customerRouter);
app.use(['/api/admin/notifications', '/admin/notifications'], notificationRoutes.adminRouter);
app.use(['/api/admin', '/admin'], adminRoutes);
app.use(['/api/coupons', '/coupons'], couponRoutes);
app.use(['/api/chat', '/chat'], chatRoutes);
app.use(['/api/analytics', '/analytics'], analyticsRoutes);
app.use(['/api/loyalty', '/loyalty'], loyaltyRoutes);

app.get(['/api/categories', '/categories'], async (req, res, next) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const productService = require('./services/productService');
    const categories = await productService.listCategories();
    return res.status(200).json({ success: true, data: categories });
  } catch (err) { next(err); }
});

// =====================================================================
// BỘ NHỚ ĐỆM RAM TỐC ĐỘ CAO CHO HÌNH ẢNH MÔ HÌNH XE (IN-MEMORY LRU CACHE)
// Giảm thiểu tối đa truy vấn vào Supabase PostgreSQL Cloud, tốc độ phục vụ ảnh < 1ms
// =====================================================================
const imageMemoryCache = new Map();
const MAX_IMAGE_CACHE_ENTRIES = 350;

function getCachedImage(id) {
  if (!imageMemoryCache.has(id)) return null;
  const item = imageMemoryCache.get(id);
  // Đưa key lên đầu theo cơ chế LRU
  imageMemoryCache.delete(id);
  imageMemoryCache.set(id, item);
  return item;
}

function setCachedImage(id, data) {
  if (imageMemoryCache.size >= MAX_IMAGE_CACHE_ENTRIES) {
    const firstKey = imageMemoryCache.keys().next().value;
    if (firstKey) imageMemoryCache.delete(firstKey);
  }
  imageMemoryCache.set(id, data);
}

const SAFE_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

function sendSafeImageResponse(res, buffer, rawMime, etag) {
  const cleanMime = String(rawMime || '').toLowerCase().trim();
  const isSafe = SAFE_IMAGE_MIMES.has(cleanMime);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  if (isSafe) {
    res.setHeader('Content-Type', cleanMime);
  } else {
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', 'attachment; filename="image.bin"');
  }
  res.setHeader('Content-Length', buffer.length);
  res.setHeader('ETag', etag);
  res.setHeader('Cache-Control', 'public, max-age=31536000, s-maxage=31536000, stale-while-revalidate=86400, immutable');
  return res.end(buffer);
}

// Phục vụ hình ảnh mô hình xe tải lên từ database Supabase (tương thích 100% Vercel Serverless & Local)
app.get(['/api/images/:id', '/images/:id'], async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!id) return res.status(404).send('Not Found');

    const clientEtag = req.headers['if-none-match'];
    const cached = getCachedImage(id);

    // 1. Phục vụ ngay từ bộ nhớ đệm RAM nếu đã có
    if (cached) {
      if (clientEtag && clientEtag === cached.etag) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, s-maxage=31536000, stale-while-revalidate=86400, immutable');
        return res.status(304).end();
      }
      return sendSafeImageResponse(res, cached.buffer, cached.mime, cached.etag);
    }

    // 2. Chưa có trong RAM cache -> Đọc từ Supabase PostgreSQL
    const result = await db.query('SELECT Filename, MimeType, Data FROM UploadedImages WHERE ImageId = @id', { id });
    if (!result.recordset || result.recordset.length === 0) {
      return res.status(404).send('Image not found');
    }

    const row = result.recordset[0];
    let data = row.Data || row.data || '';
    let mime = row.MimeType || row.mimetype || 'image/webp';

    if (data.startsWith('data:')) {
      const match = data.match(/^data:([a-zA-Z0-9\/+.-]+);base64,(.+)$/);
      if (match) {
        mime = match[1];
        data = match[2];
      } else {
        const parts = data.split(',');
        data = parts[1] || parts[0];
      }
    }

    const buffer = Buffer.from(data, 'base64');
    const etag = `"${id}-${buffer.length}"`;

    // Lưu vào RAM cache để các request kế tiếp phản hồi tức thì trong < 1ms
    setCachedImage(id, { buffer, mime, etag });

    if (clientEtag && clientEtag === etag) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, s-maxage=31536000, stale-while-revalidate=86400, immutable');
      return res.status(304).end();
    }

    return sendSafeImageResponse(res, buffer, mime, etag);
  } catch (err) {
    console.warn('[IMAGE SERVE] Error:', err.message);
    return res.status(500).send('Error loading image');
  }
});

app.get(['/api/health', '/health'], async (req, res) => {
  const startedAt = Date.now();
  let dbConnected = false;
  let dbLatencyMs = null;
  try {
    await db.query('SELECT 1 AS ok');
    dbConnected = true;
    dbLatencyMs = Date.now() - startedAt;
  } catch (_) {
    dbConnected = false;
  }

  const mem = process.memoryUsage();
  const status = dbConnected ? 'ok' : 'degraded';
  return res.status(dbConnected ? 200 : 503).json({
    success: dbConnected,
    message: dbConnected ? 'Hệ thống máy chủ & CSDL hoạt động ổn định' : 'Cảnh báo: Mất kết nối tạm thời tới PostgreSQL',
    data: {
      status,
      appName: 'MINI GT STORE BACKEND',
      database: {
        engine: 'Supabase PostgreSQL Cloud',
        connected: dbConnected,
        latencyMs: dbLatencyMs
      },
      aiTiers: {
        gemini: Boolean(process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEYS || process.env.GOOGLE_API_KEY),
        groq: Boolean(process.env.GROQ_API_KEY),
        cloudflare: Boolean(process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN),
        localFallback: true
      },
      uptimeSeconds: Math.round(process.uptime()),
      memoryRssMB: Math.round((mem.rss / (1024 * 1024)) * 10) / 10,
      nodeVersion: process.version,
      requestId: req.requestId || null,
      timestamp: new Date().toISOString()
    }
  });
});

app.use('/api', (req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint không tồn tại: ${req.method} ${req.originalUrl}`,
    code: 'NOT_FOUND',
    data: null
  });
});

app.use('/data', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Data file not found',
    code: 'NOT_FOUND',
    data: null
  });
});

app.use((req, res, next) => {
  if (req.method === 'GET') {
    res.sendFile(path.join(rootDir, 'index.html'));
  } else {
    next();
  }
});

app.use(errorHandler);

async function startServer() {
  try {
    await db.getPool();
    // Kích hoạt kết nối pool ngay lập tức tới Supabase; chỉ chạy DDL khi bật RUN_RUNTIME_DDL=true
    try {
      await db.query('SELECT 1');
      if (db.shouldRunRuntimeDdl()) {
        await db.query(`
          DO $$
          BEGIN
            ALTER TABLE orders DROP CONSTRAINT IF EXISTS ck_orders_payment;
            ALTER TABLE orders ADD CONSTRAINT ck_orders_payment
              CHECK (paymentmethod = ANY (ARRAY['COD'::text, 'BANK_TRANSFER'::text, 'DEPOSIT'::text, 'VIETQR_PAYOS'::text, 'PAYOS'::text]));
            ALTER TABLE productimages ALTER COLUMN imageurl TYPE TEXT;
          EXCEPTION WHEN OTHERS THEN
            NULL;
          END $$;
        `);
        await notificationService.ensureNotificationSchema().catch((nErr) => {
          console.warn('Cảnh báo khởi tạo bảng notifications:', nErr.message);
        });
        await adService.ensureAdsSchema().catch((aErr) => {
          console.warn('Cảnh báo khởi tạo bảng store_ads:', aErr.message);
        });
      }
    } catch (dbErr) { console.warn('Cảnh báo DB khởi động:', dbErr.message); }
    const httpServer = app.listen(PORT, '0.0.0.0', () => {
      console.log(`🚀 MINI GT STORE Server đang chạy tại Port: ${PORT} (0.0.0.0 & 127.0.0.1)`);
      // Quét ngay và thiết lập chu kỳ tự động hủy đơn quá hạn 5 phút chưa thanh toán
      autoCancelExpiredUnpaidOrders().catch(() => {});
    });
    const autoCancelTimer = setInterval(() => {
      autoCancelExpiredUnpaidOrders().catch(() => {});
    }, 20000);
    if (typeof autoCancelTimer.unref === 'function') autoCancelTimer.unref();

    // Graceful Shutdown (SIGTERM / SIGINT): dừng nhận request mới và đóng pool PostgreSQL an toàn
    let shuttingDown = false;
    const shutdown = (signal) => {
      if (shuttingDown) return;
      shuttingDown = true;
      console.log(`⏳ [${signal}] Đang đóng server an toàn...`);
      clearInterval(autoCancelTimer);
      httpServer.close(async () => {
        try {
          const pool = await db.getPool();
          if (pool && typeof pool.end === 'function') await pool.end();
          console.log('✅ Đã đóng HTTP server và kết nối PostgreSQL.');
        } catch (err) {
          console.warn('Cảnh báo khi đóng pool PostgreSQL:', err.message);
        }
        process.exit(0);
      });
      setTimeout(() => process.exit(1), 10000).unref();
    };
    process.once('SIGTERM', () => shutdown('SIGTERM'));
    process.once('SIGINT', () => shutdown('SIGINT'));
  } catch (error) {
    console.error('Lỗi khi khởi động server:', error);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = app;