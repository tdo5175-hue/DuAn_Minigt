/**
 * SECURITY, RATE-LIMITING & OBSERVABILITY MIDDLEWARE (ZERO EXTRA DEPS)
 * - HTTP Security Headers (nosniff, SAMEORIGIN, Referrer-Policy, Permissions-Policy)
 * - Strict CORS origin whitelist (localhost / *.vercel.app / PUBLIC_APP_URL / ALLOWED_ORIGINS)
 * - X-Request-Id tracing & structured API latency logging
 * - Sliding-window IP Rate Limiter (protects Auth, Orders & AI Chat from brute-force/spam)
 */
const crypto = require('crypto');

function isAllowedCorsOrigin(origin) {
  if (!origin) return true;
  try {
    const u = new URL(origin);
    const host = u.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1' || host === '::1') return true;
    if (host.endsWith('.vercel.app')) return true;

    const extras = [
      process.env.PUBLIC_APP_URL,
      ...(String(process.env.ALLOWED_ORIGINS || '').split(','))
    ]
      .map(s => String(s || '').trim())
      .filter(Boolean);

    for (const entry of extras) {
      try {
        const parsed = entry.startsWith('http') ? new URL(entry) : new URL(`https://${entry}`);
        if (parsed.hostname.toLowerCase() === host) return true;
      } catch (_) {}
    }
    return false;
  } catch (_) {
    return false;
  }
}

function securityHeaders(req, res, next) {
  res.removeHeader('X-Powered-By');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-XSS-Protection', '0');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
}

function requestContextLogger(req, res, next) {
  const incomingId = String(req.headers['x-request-id'] || '').trim();
  const reqId = /^[a-zA-Z0-9._-]{6,64}$/.test(incomingId)
    ? incomingId
    : crypto.randomBytes(6).toString('hex');

  req.requestId = reqId;
  res.setHeader('X-Request-Id', reqId);

  const startedAt = process.hrtime.bigint();
  res.on('finish', () => {
    if (process.env.NODE_ENV === 'test') return;
    const url = String(req.originalUrl || req.url || '');
    if (!url.startsWith('/api/') || url.startsWith('/api/images/')) return;
    const ms = Number(process.hrtime.bigint() - startedAt) / 1e6;
    console.log(`[API ${reqId}] ${req.method} ${url} -> ${res.statusCode} (${ms.toFixed(1)}ms)`);
  });

  next();
}

function getClientIp(req) {
  const xff = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return xff || req.ip || req.socket?.remoteAddress || 'unknown';
}

// shortcut: in-memory Map resets on Vercel cold start; upgrade to Redis/Upstash if horizontal strict throttling is required
function createRateLimiter({
  windowMs = 60 * 1000,
  max = 60,
  keyPrefix = 'global',
  message = 'Bạn thao tác quá nhanh. Vui lòng chờ một lát rồi thử lại.'
} = {}) {
  const buckets = new Map();
  const MAX_BUCKETS = 2500;

  return function rateLimitMiddleware(req, res, next) {
    const now = Date.now();
    const key = `${keyPrefix}:${getClientIp(req)}`;

    if (buckets.size >= MAX_BUCKETS) {
      for (const [k, v] of buckets.entries()) {
        if (now >= v.resetAt) buckets.delete(k);
      }
      if (buckets.size >= MAX_BUCKETS) buckets.clear();
    }

    let entry = buckets.get(key);
    if (!entry || now >= entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs };
      buckets.set(key, entry);
    }

    entry.count += 1;
    const remaining = Math.max(0, max - entry.count);
    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (entry.count > max) {
      const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        success: false,
        message,
        code: 'RATE_LIMITED',
        retryAfterSec,
        data: null
      });
    }

    return next();
  };
}

module.exports = {
  isAllowedCorsOrigin,
  securityHeaders,
  requestContextLogger,
  createRateLimiter
};
