/**
 * AUTOMATED BACKEND INTEGRATION & SECURITY TEST SUITE (`npm test`)
 * Chạy trực tiếp bằng `node:test` có sẵn của Node.js (không cài thêm thư viện test).
 * Mọi đơn hàng test tạo ra đều tự động hoàn kho và xóa sạch sau khi chạy xong.
 */
process.env.NODE_ENV = 'test';
require('dotenv').config({ quiet: true });

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const db = require('../config/db');
const app = require('../server');
const { signToken } = require('../middleware/auth');
const { createRateLimiter, isAllowedCorsOrigin } = require('../middleware/security');
const {
  DEFAULT_GEMINI_MODELS,
  validateVietnameseAddress,
  tryFastPathFaq,
  computeThinkingBudget,
  matchExactProductByCode,
  findSimilarInStockProducts,
  buildCompactCatalogIndex,
  verifyAndRepairSkuMentions,
  buildVnUpcomingCalendarLine,
  resolvePickupDateInput,
  verifyAndRepairOrderMentions,
  buildAgentSystemPrompt
} = require('../services/aiAgentService');
const aiChatService = require('../services/aiChatService');
const orderService = require('../services/orderService');
const { notifyOrderPaymentEvent } = require('../services/chatOrderNotifyService');

let server;
let basePort;

function requestJson(method, path, { body = null, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const payload = body !== null ? JSON.stringify(body) : null;
    const req = http.request({
      hostname: '127.0.0.1',
      port: basePort,
      path,
      method,
      headers: {
        ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {}),
        ...headers
      }
    }, (res) => {
      let raw = '';
      res.on('data', chunk => { raw += chunk; });
      res.on('end', () => {
        let parsed = raw;
        try { parsed = JSON.parse(raw); } catch (_) {}
        resolve({ status: res.statusCode, headers: res.headers, body: parsed });
      });
    });
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

describe('MINI GT Store Backend — Core, Security & E-Commerce Tests', () => {
  before(async () => {
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        basePort = server.address().port;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    try {
      const pool = await db.getPool();
      if (pool && typeof pool.end === 'function') await pool.end();
    } catch (_) {}
  });

  it('1. GET /api/health returns live PostgreSQL latency, X-Request-Id & security headers', async () => {
    const res = await requestJson('GET', '/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.status, 'ok');
    assert.equal(res.body.data.database.connected, true);
    assert.equal(typeof res.body.data.database.latencyMs, 'number');
    assert.ok(res.headers['x-request-id'], 'Missing X-Request-Id header');
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.equal(res.headers['x-frame-options'], 'SAMEORIGIN');
    assert.equal(res.headers['x-powered-by'], undefined);
  });

  it('2. GET /api-docs.json serves valid OpenAPI 3.0 spec with core endpoints', async () => {
    const res = await requestJson('GET', '/api-docs.json');
    assert.equal(res.status, 200);
    assert.match(String(res.body.openapi || ''), /^3\.0/);
    assert.ok(res.body.paths['/api/health'], 'Missing /api/health in Swagger');
    assert.ok(res.body.paths['/api/orders'], 'Missing /api/orders in Swagger');
    assert.ok(res.body.paths['/api/products'], 'Missing /api/products in Swagger');
    assert.ok(res.body.paths['/api/auth/login'], 'Missing /api/auth/login in Swagger');
  });

  it('3. GET /api/products supports search, filtering & pagination', async () => {
    const res = await requestJson('GET', '/api/products?page=1&limit=5&search=Porsche');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));
    assert.ok(res.body.data.length <= 5);
  });

  it('4. RBAC blocks unauthenticated & customer JWT from Super Admin / Admin endpoints', async () => {
    const unauth = await requestJson('GET', '/api/admin/analytics');
    assert.equal(unauth.status, 401);

    const customerToken = signToken({
      UserId: 999991,
      FullName: 'Customer Test',
      Email: 'customer.test@minigt.local',
      Role: 'customer',
      IsActive: true
    });
    const forbiddenRes = await requestJson('GET', '/api/admin/user-insights', {
      headers: { Authorization: `Bearer ${customerToken}` }
    });
    assert.ok([401, 403].includes(forbiddenRes.status), `Expected 401/403, got ${forbiddenRes.status}`);
  });

  it('5. Vietnamese 63/34 Province Address Validator handles new 2-level, old 3-level & rejects invalid wards', () => {
    const rNew = validateVietnameseAddress('123A Hàn Thuyên, P. Trấn Biên, Đồng Nai');
    assert.equal(rNew.valid, true);
    assert.equal(rNew.address_type, 'new');
    assert.match(rNew.ward_name, /Trấn Biên/i);

    const rOld = validateVietnameseAddress('38/2 Võ Thị Sáu, P. Tân Phong, TP. Biên Hòa, Đồng Nai');
    assert.equal(rOld.valid, true);
    assert.equal(rOld.address_type, 'old');
    assert.match(rOld.district_name, /Biên Hòa/i);
    assert.match(rOld.ward_name, /Tân Phong/i);

    const rInvalid = validateVietnameseAddress('38/2 Võ Thị Sáu, P. Quyết Thắng, TP. Biên Hòa, Đồng Nai');
    assert.equal(rInvalid.valid, false);
  });

  it('6. POST /api/orders honors Idempotency-Key (zero duplicate order/stock) & isolates guest from VIP phone', async () => {
    const pRes = await db.query("SELECT ProductId, StockBox FROM Products WHERE StockBox >= 2 ORDER BY ProductId ASC LIMIT 1");
    assert.ok(pRes.recordset.length > 0, 'Need at least 1 product with StockBox >= 2');
    const productId = pRes.recordset[0].ProductId ?? pRes.recordset[0].productid;
    const initStock = Number(pRes.recordset[0].StockBox ?? pRes.recordset[0].stockbox);
    const idemKey = `test-idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    let createdOrderId = null;
    let createdOrderCode = null;
    try {
      const payload = {
        fullName: 'Idempotency Test Guest',
        phone: '0981903400',
        address: '123A Hàn Thuyên, Phường Trấn Biên, Tỉnh Đồng Nai',
        addressType: 'new',
        provinceCode: '75',
        provinceName: 'Tỉnh Đồng Nai',
        wardCode: '26041',
        wardName: 'Phường Trấn Biên',
        streetDetail: '123A Hàn Thuyên',
        shippingMethod: 'SPX',
        paymentMethod: 'DEPOSIT',
        hasPvcProtector: true,
        items: [{ productId, packType: 'box', quantity: 1 }]
      };

      const first = await requestJson('POST', '/api/orders', {
        body: payload,
        headers: { 'Idempotency-Key': idemKey }
      });
      assert.equal(first.status, 201, JSON.stringify(first.body));
      const ord1 = first.body.order || first.body.data;
      createdOrderId = ord1.id || ord1.orderId;
      createdOrderCode = ord1.orderCode || ord1.code;
      assert.equal(ord1.userId, null, 'Guest order must NOT attach to existing user by phone');
      assert.equal(ord1.vip, null, 'Guest order must NOT inherit VIP badge');
      assert.ok(Number(ord1.shippingFee) > 0, 'SPX shipping fee must be charged');

      // Retry with the exact same Idempotency-Key (simulating double-click or network retry)
      const second = await requestJson('POST', '/api/orders', {
        body: payload,
        headers: { 'Idempotency-Key': idemKey }
      });
      assert.equal(second.status, 200);
      assert.equal(second.headers['x-idempotency-replayed'], 'true');
      assert.equal(second.body.replayed, true);
      assert.equal((second.body.order || second.body.data).orderCode, createdOrderCode);

      // Verify stock decremented by EXACTLY 1 (never 2!)
      const pAfter = await db.query('SELECT StockBox FROM Products WHERE ProductId = @id', { id: productId });
      assert.equal(Number(pAfter.recordset[0].StockBox ?? pAfter.recordset[0].stockbox), initStock - 1);
    } finally {
      if (createdOrderId) {
        await db.query('UPDATE Products SET StockBox = StockBox + 1 WHERE ProductId = @id', { id: productId }).catch(() => {});
        await db.query('DELETE FROM OrderStatusHistory WHERE OrderId = @oid', { oid: createdOrderId }).catch(() => {});
        await db.query('DELETE FROM OrderItems WHERE OrderId = @oid', { oid: createdOrderId }).catch(() => {});
        await db.query('DELETE FROM Orders WHERE OrderId = @oid', { oid: createdOrderId }).catch(() => {});
        await db.query('DELETE FROM Notifications WHERE Message LIKE @pat', { pat: `%${createdOrderCode}%` }).catch(() => {});
      }
    }
  });

  it('7. Rate Limiter & CORS origin whitelist enforce limits cleanly', () => {
    assert.equal(isAllowedCorsOrigin('https://projectnhom2.vercel.app'), true);
    assert.equal(isAllowedCorsOrigin('http://localhost:5000'), true);
    assert.equal(isAllowedCorsOrigin('https://evil-phishing.example.com'), false);

    const limiter = createRateLimiter({ windowMs: 60000, max: 2, keyPrefix: 'unit_rl' });
    const statuses = [];
    for (let i = 0; i < 3; i++) {
      let calledNext = false;
      let statusCode = 200;
      const fakeReq = { headers: {}, ip: '203.0.113.9' };
      const fakeRes = {
        headers: {},
        setHeader(k, v) { this.headers[k] = v; },
        status(c) { statusCode = c; return this; },
        json() { return this; }
      };
      limiter(fakeReq, fakeRes, () => { calledNext = true; });
      statuses.push({ statusCode, calledNext, retryAfter: fakeRes.headers['Retry-After'] });
    }
    assert.equal(statuses[0].calledNext, true);
    assert.equal(statuses[1].calledNext, true);
    assert.equal(statuses[2].calledNext, false);
    assert.equal(statuses[2].statusCode, 429);
    assert.ok(Number(statuses[2].retryAfter) >= 1);
  });

  it('8. AI SKU/CarNumber matcher, sold-out alternatives, compact catalog & hallucination guardrail work accurately', async () => {
    const storeData = await aiChatService.getStoreData();
    const products = storeData.products || [];
    assert.ok(products.length > 0, 'Store catalog should not be empty');

    // Test MGT1215 lookup via "1215", "MGT01215" (leading-zero typo), and "MGT1215"
    const m1 = matchExactProductByCode(products, '1215');
    const m2 = matchExactProductByCode(products, 'MGT01215');
    const m3 = matchExactProductByCode(products, 'MGT1215');
    assert.ok(m1 && /1215/i.test(m1.Sku), 'Expected MGT1215 for "1215", got: ' + m1?.Sku);
    assert.equal(m2?.Sku, m1.Sku, 'MGT01215 must normalize to MGT1215');
    assert.equal(m3?.Sku, m1.Sku);

    // Test CarNumber lookup "1201" -> #PR101
    const pr = matchExactProductByCode(products, '1201');
    assert.ok(pr && /PR101/i.test(pr.Sku), 'Expected PR101 via CarNumber 1201, got: ' + pr?.Sku);

    // Non-existent SKU MUST return null (never random products[0]!)
    assert.equal(matchExactProductByCode(products, 'MGT999999'), null);

    // Similar alternatives for BMW M4 GT3 EVO must be in-stock & relevant (not itself)
    const alts = findSimilarInStockProducts(products, m1, 3);
    assert.ok(alts.every(a => a.sku !== m1.Sku && a.status !== 'sold_out'));

    // Compact catalog index includes real SKU & CarNumber
    const idxText = buildCompactCatalogIndex(storeData);
    assert.ok(idxText.includes(`[${m1.Sku}]`), 'Compact catalog must contain MGT1215');

    // Hallucination guardrail unwraps backticks & repairs MGT01215 -> [MGT1215] & strips fake [FAKE999]
    const repaired = verifyAndRepairSkuMentions('Mẫu `[MGT01215]` và `[FAKE999]`!', products);
    assert.ok(repaired.includes(`[${m1.Sku}]`), 'Should repair [MGT01215] -> [MGT1215]: ' + repaired);
    assert.ok(!repaired.includes('`['), 'Should unwrap backticks around [SKU]: ' + repaired);
    assert.ok(!repaired.includes('[FAKE999]'), 'Should strip brackets from non-existent SKU: ' + repaired);

    // Fast-path FAQ MUST NOT hijack customer shipping address/phone messages, while still answering shop address FAQ
    assert.equal(tryFastPathFaq('Tân, sdt: 0972935953, địa chỉ: 123A Hẻm 174, Đường Hàn Thuyên, Trấn Biên, Đồng Nai', storeData), null);
    assert.equal(tryFastPathFaq('ý là địa chỉ của mình á', storeData), null);
    assert.ok(tryFastPathFaq('Showroom ở đâu vậy shop?', storeData)?.message?.includes('Biên Hòa'));
  });

  it('9. Payment lifecycle chat notifications are DB-verified, race-safe (advisory lock) & auto-cancel after 5m', async () => {
    const pRes = await db.query('SELECT ProductId, Sku, StockBox FROM Products WHERE StockBox >= 3 ORDER BY ProductId ASC LIMIT 1');
    assert.ok(pRes.recordset.length > 0, 'Need a product with StockBox >= 3');
    const productId = pRes.recordset[0].ProductId ?? pRes.recordset[0].productid;
    const initStock = Number(pRes.recordset[0].StockBox ?? pRes.recordset[0].stockbox);

    let convId = null;
    const createdOrders = [];

    try {
      // Seed isolated test chat conversation
      const cIns = await db.query(
        `INSERT INTO chat_conversations (session_id, user_id, customer_name, status)
         VALUES (@sid, NULL, 'Test Pay Lifecycle', 'bot_active') RETURNING id`,
        { sid: `mgt_guest_paylife_${Date.now()}` }
      );
      convId = cIns.recordset[0].id;

      // --- Case A: Verified Paid Notification + Security & Concurrency Guard ---
      const ordA = await orderService.createOrder({
        fullName: 'Test Pay Confirmed',
        phone: '0912345670',
        address: '123A Hàn Thuyên, Phường Trấn Biên, Tỉnh Đồng Nai',
        shippingMethod: 'SPX',
        paymentMethod: 'DEPOSIT',
        items: [{ productId, packType: 'box', quantity: 1 }]
      }, null);
      createdOrders.push({ id: ordA.id, code: ordA.code, restoreStock: true });

      await db.query(
        `INSERT INTO chat_messages (conversation_id, sender_type, sender_name, message)
         VALUES (@cid, 'bot', 'Bé Bot AI Săn Xe', @msg)`,
        { cid: convId, msg: `Đã tạo đơn #${ordA.code}\n[PAYOS_CARD:${ordA.code}|${ordA.depositAmount}|1|${ordA.payableOnDelivery}|https://pay.payos.vn/web/test|970422|0981903400|DO%20QUOC%20THINH|${Date.now() + 300000}]` }
      );

      // Security: calling PAID notify BEFORE DB confirms payment MUST be rejected
      const forged = await notifyOrderPaymentEvent(ordA, { eventType: 'PAID', paidAmount: ordA.depositAmount });
      assert.equal(forged.posted, false);
      assert.equal(forged.reason, 'not_paid_in_db');

      // Real DB payment confirmation (automatically emits 1 chat message) + 3 concurrent duplicate calls
      const paidOrd = await orderService.updatePaymentStatus(ordA.id, 'PARTIALLY_PAID', {
        paidAmount: ordA.depositAmount,
        note: 'Unit test verified PayOS payment'
      });
      assert.equal(paidOrd.status, 'CONFIRMED');
      await Promise.all([
        notifyOrderPaymentEvent(paidOrd, { eventType: 'PAID', paidAmount: ordA.depositAmount }),
        notifyOrderPaymentEvent(paidOrd, { eventType: 'PAID', paidAmount: ordA.depositAmount }),
        notifyOrderPaymentEvent(paidOrd, { eventType: 'PAID', paidAmount: ordA.depositAmount })
      ]);

      // Must NOT allow EXPIRED_CANCELLED message on an already-paid order
      const staleCancel = await notifyOrderPaymentEvent(paidOrd, { eventType: 'EXPIRED_CANCELLED' });
      assert.equal(staleCancel.posted, false);
      assert.equal(staleCancel.reason, 'not_cancelled_unpaid_in_db');

      const paidMsgs = await db.query(
        `SELECT id, message FROM chat_messages WHERE conversation_id = @cid AND message LIKE @pat AND message ILIKE '%đối soát thành công%'`,
        { cid: convId, pat: `%#${ordA.code}%` }
      );
      assert.equal(paidMsgs.recordset.length, 1, 'Expected EXACTLY 1 paid confirmation bubble');

      // --- Case B: 5-Minute Expiration via GET /api/orders/check-status/:code ---
      const ordB = await orderService.createOrder({
        fullName: 'Test Pay Expired',
        phone: '0912345671',
        address: '123A Hàn Thuyên, Phường Trấn Biên, Tỉnh Đồng Nai',
        shippingMethod: 'SPX',
        paymentMethod: 'DEPOSIT',
        items: [{ productId, packType: 'box', quantity: 1 }]
      }, null);
      createdOrders.push({ id: ordB.id, code: ordB.code, restoreStock: false }); // auto-cancel restores stock!

      await db.query(
        `INSERT INTO chat_messages (conversation_id, sender_type, sender_name, message)
         VALUES (@cid, 'bot', 'Bé Bot AI Săn Xe', @msg)`,
        { cid: convId, msg: `Đã tạo đơn #${ordB.code}\n[PAYOS_CARD:${ordB.code}|${ordB.depositAmount}|1|${ordB.payableOnDelivery}|https://pay.payos.vn/web/test2|970422|0981903400|DO%20QUOC%20THINH|${Date.now() - 10000}]` }
      );
      await db.query("UPDATE Orders SET CreatedAt = NOW() - INTERVAL '6 minutes' WHERE OrderId = @oid", { oid: ordB.id });

      const st1 = await requestJson('GET', `/api/orders/check-status/${encodeURIComponent(ordB.code)}`);
      assert.equal(st1.status, 200);
      assert.equal(st1.body.data.status, 'CANCELLED');

      // Second poll MUST NOT duplicate the cancellation message
      await requestJson('GET', `/api/orders/check-status/${encodeURIComponent(ordB.code)}`);
      const cancelMsgs = await db.query(
        `SELECT id, message FROM chat_messages WHERE conversation_id = @cid AND message LIKE @pat AND message ILIKE '%quá hạn **5 phút**%'`,
        { cid: convId, pat: `%#${ordB.code}%` }
      );
      assert.equal(cancelMsgs.recordset.length, 1, 'Expected EXACTLY 1 expiry cancellation bubble');
    } finally {
      for (const o of createdOrders) {
        if (o.restoreStock) {
          await db.query('UPDATE Products SET StockBox = StockBox + 1 WHERE ProductId = @id', { id: productId }).catch(() => {});
        }
        await db.query('DELETE FROM OrderStatusHistory WHERE OrderId = @oid', { oid: o.id }).catch(() => {});
        await db.query('DELETE FROM OrderItems WHERE OrderId = @oid', { oid: o.id }).catch(() => {});
        await db.query('DELETE FROM Orders WHERE OrderId = @oid', { oid: o.id }).catch(() => {});
        await db.query('DELETE FROM Notifications WHERE Message LIKE @pat', { pat: `%${o.code}%` }).catch(() => {});
      }
      if (convId) {
        await db.query('DELETE FROM chat_messages WHERE conversation_id = @cid', { cid: convId }).catch(() => {});
        await db.query('DELETE FROM chat_conversations WHERE id = @cid', { cid: convId }).catch(() => {});
      }
      const pEnd = await db.query('SELECT StockBox FROM Products WHERE ProductId = @id', { id: productId });
      assert.equal(Number(pEnd.recordset[0].StockBox ?? pEnd.recordset[0].stockbox), initStock, 'Stock must be restored identically');
    }
  });

  it('10. Proactive order milestones (PREPARING, SPX Tracking, DELIVERED), unread-count API & fast thinking budget work cleanly', async () => {
    // 1. Speed optimization: shipping/order/simple queries use 0 thinking tokens; comparisons use 256
    assert.equal(computeThinkingBudget('Tân, sdt: 0972935953, địa chỉ: 123A Hẻm 174, Đường Hàn Thuyên, Trấn Biên, Đồng Nai'), 0);
    assert.equal(computeThinkingBudget('cọc 30% đi xác nhận lên đơn luôn'), 0);
    assert.equal(computeThinkingBudget('So sánh bản Box và bản Card của Porsche Roxy vs Rexy nên mua con nào?'), 256);

    const pRes = await db.query('SELECT ProductId, StockBox FROM Products WHERE StockBox >= 2 ORDER BY ProductId ASC LIMIT 1');
    const productId = pRes.recordset[0].ProductId ?? pRes.recordset[0].productid;
    const initStock = Number(pRes.recordset[0].StockBox ?? pRes.recordset[0].stockbox);
    const guestSid = `mgt_guest_spxlife_${Date.now()}`;
    let convId = null;
    let ord = null;

    try {
      const cIns = await db.query(
        `INSERT INTO chat_conversations (session_id, user_id, customer_name, status, unread_customer)
         VALUES (@sid, NULL, 'Test SPX Push', 'bot_active', 0) RETURNING id`,
        { sid: guestSid }
      );
      convId = cIns.recordset[0].id;

      ord = await orderService.createOrder({
        fullName: 'Test SPX Push',
        phone: '0912345672',
        address: '123A Hàn Thuyên, Phường Trấn Biên, Tỉnh Đồng Nai',
        shippingMethod: 'SPX',
        paymentMethod: 'DEPOSIT',
        items: [{ productId, packType: 'box', quantity: 1 }]
      }, null);

      await db.query(
        `INSERT INTO chat_messages (conversation_id, sender_type, sender_name, message)
         VALUES (@cid, 'bot', 'Bé Bot AI Săn Xe', @msg)`,
        { cid: convId, msg: `[PAYOS_CARD:${ord.code}|${ord.depositAmount}|1|${ord.payableOnDelivery}|https://pay.payos.vn/web/spxtest|970422|0981903400|DO%20QUOC%20THINH|${Date.now() + 300000}]` }
      );

      // Step A: Paid -> CONFIRMED
      await orderService.updatePaymentStatus(ord.id, 'PARTIALLY_PAID', { paidAmount: ord.depositAmount });

      // Step B: PREPARING
      await orderService.transitionOrderStatus(ord.id, 'PREPARING', { isAdmin: true, note: 'Bắt đầu đóng gói' });

      // Step C: SHIPPING + SPX Tracking Code (idempotent on duplicate same tracking, posts again if tracking changed)
      const track1 = 'SPXVN2612TEST01';
      await orderService.transitionOrderStatus(ord.id, 'SHIPPING', {
        isAdmin: true,
        trackingCode: track1,
        trackingCarrier: 'SPX Express',
        note: 'Bàn giao SPX'
      });
      const dupTrack = await notifyOrderPaymentEvent(ord, { eventType: 'TRACKING_ASSIGNED', trackingCode: track1 });
      assert.equal(dupTrack.posted, false);
      assert.equal(dupTrack.reason, 'already_notified');

      // Step D: DELIVERED
      await orderService.transitionOrderStatus(ord.id, 'DELIVERED', { isAdmin: true, note: 'Giao thành công' });

      // Verify unread-count endpoint reports unread notifications without clearing them
      const unreadRes = await requestJson('GET', `/api/chat/unread-count?sessionId=${encodeURIComponent(guestSid)}`);
      assert.equal(unreadRes.status, 200);
      assert.ok(Number(unreadRes.body.data.unreadCount) >= 4, 'Expected >= 4 proactive unread messages, got: ' + JSON.stringify(unreadRes.body));

      // Verify all 4 lifecycle messages exist in chat_messages
      const msgsRes = await db.query('SELECT message FROM chat_messages WHERE conversation_id = @cid ORDER BY id ASC', { cid: convId });
      const joined = msgsRes.recordset.map(r => r.message).join('\n');
      assert.ok(joined.includes('đối soát thành công'), 'Missing PAID message');
      assert.ok(joined.includes('đang tiến hành đóng gói'), 'Missing PREPARING message');
      assert.ok(joined.includes(track1) && joined.includes('https://spx.vn/detail/' + track1), 'Missing SPX tracking message');
      assert.ok(joined.includes('đã được giao thành công'), 'Missing DELIVERED message');
    } finally {
      if (ord) {
        await db.query('UPDATE Products SET StockBox = StockBox + 1 WHERE ProductId = @id', { id: productId }).catch(() => {});
        await db.query('DELETE FROM OrderStatusHistory WHERE OrderId = @oid', { oid: ord.id }).catch(() => {});
        await db.query('DELETE FROM OrderItems WHERE OrderId = @oid', { oid: ord.id }).catch(() => {});
        await db.query('DELETE FROM Orders WHERE OrderId = @oid', { oid: ord.id }).catch(() => {});
        await db.query('DELETE FROM Notifications WHERE Message LIKE @pat', { pat: `%${ord.code}%` }).catch(() => {});
      }
      if (convId) {
        await db.query('DELETE FROM chat_messages WHERE conversation_id = @cid', { cid: convId }).catch(() => {});
        await db.query('DELETE FROM chat_conversations WHERE id = @cid', { cid: convId }).catch(() => {});
      }
      const pEnd = await db.query('SELECT StockBox FROM Products WHERE ProductId = @id', { id: productId });
      assert.equal(Number(pEnd.recordset[0].StockBox ?? pEnd.recordset[0].stockbox), initStock);
    }
  });

  it('11. Runtime DDL is disabled by default & greeting fast-path never hijacks order/car prompts', () => {
    assert.equal(db.shouldRunRuntimeDdl(), false, 'Runtime DDL must be disabled by default to prevent cold-start locks');
    const mockShop = { shop: { address: '38/2 Võ Thị Sáu', hours: '8:00-21:00', hotline: '0981.903.400', shippingFee: 11000 } };
    assert.ok(tryFastPathFaq('hi', mockShop)?.message.includes('MINI GT STORE'), 'Expected instant greeting for "hi"');
    assert.ok(tryFastPathFaq('Cảm ơn shop nhiều!', mockShop), 'Expected instant gratitude reply');
    assert.equal(tryFastPathFaq('ok', mockShop), null, 'Must never intercept "ok" (used to confirm orders)');
    assert.equal(tryFastPathFaq('dạ chốt đơn', mockShop), null, 'Must never intercept order confirmation');
    assert.equal(tryFastPathFaq('hi còn 1215 ko', mockShop), null, 'Must never intercept greeting containing car SKU');
    assert.equal(tryFastPathFaq('chào admin', mockShop), null, 'Must never intercept admin escalation');
  });

  it('12. Topic-based Newsletter subscription records topics & wave history on repeat registration, and public settings expose live waves', async () => {
    const pub = await requestJson('GET', '/api/settings/public');
    assert.equal(pub.status, 200);
    assert.ok(Array.isArray(pub.body?.data?.newsletter_public_info?.topics), 'Public settings must expose newsletter topics');
    assert.equal(pub.body.data.newsletter_public_info.topics.length, 5);

    const testEmail = `nl.test.${Date.now()}@example.invalid`;
    try {
      const r1 = await requestJson('POST', '/api/newsletter', {
        body: { email: testEmail, topics: ['f1'] }
      });
      assert.equal(r1.status, 201);
      assert.equal(r1.body.data.isNew, true);
      assert.deepEqual(r1.body.data.topics, ['f1']);
      assert.equal(r1.body.data.waveCount, 1);

      // Returning customer switches to a different topic/wave -> records second wave entry
      const r2 = await requestJson('POST', '/api/newsletter', {
        body: { email: testEmail, topics: ['lbwk', 'f1'] }
      });
      assert.equal(r2.status, 200);
      assert.equal(r2.body.data.isNew, false);
      assert.equal(r2.body.data.isNewWave, true);
      assert.deepEqual(r2.body.data.topics, ['lbwk', 'f1']);
      assert.equal(r2.body.data.waveCount, 2);

      // Verify persisted columns in PostgreSQL
      const rowRes = await db.query('SELECT Topics, LastWave, WaveHistory FROM Newsletter WHERE LOWER(Email) = @email LIMIT 1', { email: testEmail });
      assert.equal(rowRes.recordset.length, 1);
      const row = rowRes.recordset[0];
      const hist = row.WaveHistory ?? row.wavehistory;
      assert.equal(Array.isArray(hist) ? hist.length : JSON.parse(hist).length, 2);
    } finally {
      await db.query('DELETE FROM Newsletter WHERE LOWER(Email) = @email', { email: testEmail }).catch(() => {});
    }
  });

  it('13. Plan A Guest-to-Account chat merge prompts on existing account history & inserts chronological system divider on confirm', async () => {
    const fakeUid = 999888777;
    const userSid = `mgt_chat_user_${fakeUid}`;
    const guestSid = `mgt_guest_mergetest_${Date.now()}`;
    const userTok = signToken({ UserId: fakeUid, Email: 'mergetest@example.invalid', Role: 'customer', FullName: 'Merge Tester' });
    let userConvId = null;
    let guestConvId = null;

    try {
      // 1. Existing user conversation with 1 older message
      const uc = await db.query(
        `INSERT INTO chat_conversations (session_id, user_id, customer_name, status) VALUES (@sid, @uid, 'Merge Tester', 'bot_active') RETURNING id`,
        { sid: userSid, uid: fakeUid }
      );
      userConvId = uc.recordset[0].id;
      await db.query(
        `INSERT INTO chat_messages (conversation_id, sender_type, sender_name, message, created_at)
         VALUES (@cid, 'user', 'Merge Tester', 'Old account question', NOW() - INTERVAL '2 hours')`,
        { cid: userConvId }
      );

      // 2. Separate guest conversation with 2 recent messages
      const gc = await db.query(
        `INSERT INTO chat_conversations (session_id, user_id, customer_name, status) VALUES (@sid, NULL, 'Khách vãng lai', 'bot_active') RETURNING id`,
        { sid: guestSid }
      );
      guestConvId = gc.recordset[0].id;
      await db.query(
        `INSERT INTO chat_messages (conversation_id, sender_type, sender_name, message, created_at)
         VALUES (@cid, 'user', 'Khách vãng lai', 'Guest asks about Rexy', NOW() - INTERVAL '2 minutes'),
                (@cid, 'bot', 'Bé Bot AI Săn Xe', 'Guest bot reply', NOW() - INTERVAL '1 minute')`,
        { cid: guestConvId }
      );

      // 3. Fetching history must NOT auto-merge; must return pendingGuestMerge prompt metadata
      const getRes = await requestJson('GET', `/api/chat/messages?sessionId=${encodeURIComponent(userSid)}&guestSessionId=${encodeURIComponent(guestSid)}`, {
        headers: { Authorization: `Bearer ${userTok}` }
      });
      assert.equal(getRes.status, 200);
      assert.equal(getRes.body.data.messages.length, 1, 'Existing account must NOT silently swallow guest messages');
      assert.ok(getRes.body.data.pendingGuestMerge, 'Must return pendingGuestMerge prompt');
      assert.equal(getRes.body.data.pendingGuestMerge.guestSessionId, guestSid);
      assert.equal(getRes.body.data.pendingGuestMerge.messageCount, 2);

      // 4. User confirms merge -> moves 2 messages + inserts 1 system divider right before them
      const mergeRes = await requestJson('POST', '/api/chat/merge-guest', {
        headers: { Authorization: `Bearer ${userTok}` },
        body: { guestSessionId: guestSid, action: 'merge' }
      });
      assert.equal(mergeRes.status, 200);
      assert.equal(mergeRes.body.data.merged, true);
      assert.equal(mergeRes.body.data.movedCount, 2);

      // 5. Verify exact chronological order: [oldAccountMsg, systemDivider, guestUserMsg, guestBotMsg]
      const afterRes = await requestJson('GET', `/api/chat/messages?sessionId=${encodeURIComponent(userSid)}`, {
        headers: { Authorization: `Bearer ${userTok}` }
      });
      assert.equal(afterRes.status, 200);
      const msgs = afterRes.body.data.messages;
      assert.equal(msgs.length, 4);
      assert.equal(msgs[0].message, 'Old account question');
      assert.equal(msgs[1].sender_type, 'system');
      assert.ok(msgs[1].message.includes('khách vãng lai'));
      assert.equal(msgs[2].message, 'Guest asks about Rexy');
      assert.equal(msgs[3].message, 'Guest bot reply');

      // 6. Guest conversation row must be cleaned up
      const gCheck = await db.query('SELECT id FROM chat_conversations WHERE id = @gid', { gid: guestConvId });
      assert.equal(gCheck.recordset.length, 0);
      guestConvId = null;
    } finally {
      if (userConvId) {
        await db.query('DELETE FROM chat_messages WHERE conversation_id = @cid', { cid: userConvId }).catch(() => {});
        await db.query('DELETE FROM chat_conversations WHERE id = @cid', { cid: userConvId }).catch(() => {});
      }
      if (guestConvId) {
        await db.query('DELETE FROM chat_messages WHERE conversation_id = @cid', { cid: guestConvId }).catch(() => {});
        await db.query('DELETE FROM chat_conversations WHERE id = @cid', { cid: guestConvId }).catch(() => {});
      }
    }
  });

  it('14. Tier 4 Mini-Agent handles guest browser cart, 0-token policy FAQs, product cards, Zalo escalation & compact LLM prompts', async () => {
    const aiAgent = require('../services/aiAgentService');
    const aiChat = require('../services/aiChatService');
    const storeData = await aiChat.getStoreData();
    assert.ok(storeData.products.length > 0, 'Store must have live products');

    // A. Token optimization: PayOS card raw metadata compressed in trimmed history & system prompt stays lean
    const histWithPayos = [
      { sender_type: 'user', message: 'Chốt đơn giúp em' },
      { sender_type: 'bot', message: 'Đã tạo đơn #MGT-TEST1!\n[PAYOS_CARD:MGT-TEST1|361000|0|0|https://pay.payos.vn/web/abc1234567890|970422|0123456789|TEST%20USER|1799999999000]' },
      { sender_type: 'user', message: 'Kiểm tra giúp em' }
    ];
    const trimmed = aiAgent.buildTrimmedHistory(histWithPayos);
    assert.equal(trimmed.length, 2);
    assert.ok(trimmed[1].text.includes('[Thẻ QR PayOS #MGT-TEST1]'), 'PayOS card payload must be compressed in history');
    assert.ok(!trimmed[1].text.includes('https://pay.payos.vn/web/'), 'Raw PayOS URL should not bloat history tokens');

    const prompt = aiAgent.buildAgentSystemPrompt({}, storeData);
    assert.ok(prompt.length < 4500, `Compact system prompt should stay lean (<4500 chars, got ${prompt.length})`);

    // B. Expanded 0-token fast-path FAQs (48h warranty, Secret Chase, payment policy)
    const wFaq = aiAgent.tryFastPathFaq('chính sách bảo hành 48h thế nào?', storeData);
    assert.ok(wFaq && wFaq.message.includes('48'), 'Warranty FAQ must hit 0-token fast path');
    const cFaq = aiAgent.tryFastPathFaq('secret chase là gì?', storeData);
    assert.ok(cFaq && cFaq.message.includes('1/24'), 'Secret Chase FAQ must hit 0-token fast path');
    const pFaq = aiAgent.tryFastPathFaq('shop thanh toán thế nào?', storeData);
    assert.ok(pFaq && pFaq.message.includes('PayOS'), 'Payment FAQ must hit 0-token fast path');

    // C. Tier 4 Mini-Agent computes guest browser cart with live DB prices & returns real product mini-cards
    const sampleProd = storeData.products.find(p => p.Status !== 'sold_out' && (p.StockBox > 0 || p.StockCard > 0));
    assert.ok(sampleProd, 'Need at least one available product');
    const cartRes = await aiChat.runLocalMiniAgent(
      'Tính tiền giỏ hàng giúp mình',
      [],
      {
        cartItems: [{ productId: sampleProd.ProductId, sku: sampleProd.Sku, packaging: sampleProd.StockBox > 0 ? 'box' : 'card', quantity: 2 }]
      },
      storeData
    );
    assert.equal(cartRes.isEscalated, false, 'Guest with browser cart must NOT be rejected or escalated');
    assert.equal(cartRes.aiProvider, 'local_fallback');
    assert.ok(cartRes.message.includes(sampleProd.Sku), 'Cart quote must include the live SKU');
    assert.ok(cartRes.message.includes('PayOS'), 'Cart quote must guide customer to PayOS checkout');
    assert.ok(Array.isArray(cartRes.matchedProductCards) && cartRes.matchedProductCards.length >= 1, 'Tier 4 must attach clickable product mini-cards');

    // D. Tier 4 escalation includes direct Zalo hotline + self-serve chips
    const escRes = await aiChat.runLocalMiniAgent('Tôi muốn mua sỉ 20 xe giá đại lý', [], {}, storeData);
    assert.equal(escRes.isEscalated, true);
    assert.ok(escRes.message.includes('0981.903.400'), 'Escalation must guide customer to direct Zalo hotline');
    assert.ok(Array.isArray(escRes.suggestions) && escRes.suggestions.length >= 2);
  });

  it('15. Out-of-scope policy boundaries ("thu xe"/custom), smart 63/34 address disambiguation & resilient guest chat merge work accurately', async () => {
    const aiAgent = require('../services/aiAgentService');
    const aiChat = require('../services/aiChatService');
    const storeData = await aiChat.getStoreData();

    // A. Out-of-scope services ("thu xe", ký gửi, độ/custom) must NEVER hallucinate SPX pickup
    const buybackFaq = aiAgent.tryFastPathFaq('shop có thu xe ko', storeData);
    assert.ok(buybackFaq, 'Buyback query must be intercepted cleanly');
    assert.ok(/chưa có chính sách thu mua/i.test(buybackFaq.message), 'Must clearly state no buyback policy');
    assert.ok(!/giao toàn quốc đồng giá/i.test(buybackFaq.message), 'Must NOT confuse "thu xe" with SPX delivery');

    const customRes = await aiChat.runLocalMiniAgent('shop có nhận độ mâm sơn custom xe không?', [], {}, storeData);
    assert.ok(/chưa nhận độ/i.test(customRes.message));

    // Thinking budget activates for policy/exception questions even if short, stays 0 for phone/confirm
    assert.equal(aiAgent.computeThinkingBudget('shop có hỗ trợ gói quà sinh nhật ko?'), 256);
    assert.equal(aiAgent.computeThinkingBudget('0981903400 chốt đơn cọc 30%'), 0);

    // B. Deep 63-old vs 34-new Vietnamese Address Validator
    // 1) Shorthand 3-level old ("Q.1, SG")
    const rShorthandOld = validateVietnameseAddress('12 Lê Lợi, P. Bến Nghé, Q.1, SG');
    assert.equal(rShorthandOld.valid, true);
    assert.equal(rShorthandOld.address_type, 'old');
    assert.equal(rShorthandOld.address_system, 'old_63');
    assert.match(rShorthandOld.province_name, /Hồ Chí Minh/i);
    assert.match(rShorthandOld.district_name, /Quận 1/i);

    // 2) Omitted province auto-inferred from unique city/district ("TP. Biên Hòa" -> Tỉnh Đồng Nai)
    const rInferredProv = validateVietnameseAddress('38/2 Võ Thị Sáu, P. Tân Phong, TP. Biên Hòa');
    assert.equal(rInferredProv.valid, true);
    assert.equal(rInferredProv.address_type, 'old');
    assert.equal(rInferredProv.inferred_province, true);
    assert.match(rInferredProv.province_name, /Đồng Nai/i);

    // 3) Mixed Old District + New 34-province Ward detected with exact 2-level suggestion
    const rMixed = validateVietnameseAddress('123A Hàn Thuyên, P. Trấn Biên, TP. Biên Hòa, Đồng Nai');
    assert.equal(rMixed.valid, false);
    assert.equal(rMixed.mixed_old_new, true);
    assert.match(rMixed.suggested_new_address, /Phường Trấn Biên, Tỉnh Đồng Nai/i);

    // 4) Merged Old Province (Bình Phước -> Đồng Nai) + New Post-Merger Ward detected cleanly
    const rMergedProv = validateVietnameseAddress('10 Quốc lộ 14, P. Đồng Xoài, Bình Phước');
    assert.equal(rMergedProv.valid, false);
    assert.equal(rMergedProv.merged_province_redirect, true);
    assert.match(rMergedProv.province_name, /Đồng Nai/i);
    assert.match(rMergedProv.suggested_new_address, /Phường Đồng Xoài, Tỉnh Đồng Nai/i);

    // 5) Invalid ward provides closest ward suggestions
    const rTypo = validateVietnameseAddress('38/2 Võ Thị Sáu, P. Quyết Thắng, TP. Biên Hòa, Đồng Nai');
    assert.equal(rTypo.valid, false);
    assert.ok(Array.isArray(rTypo.suggested_wards) && rTypo.suggested_wards.length > 0);

    // C. Resilient Guest-to-Account Merge: sending a message before clicking banner must NOT lose pendingGuestMerge,
    //    and merging an older guest block after newer account activity appends cohesively at tail
    const fakeUid = 999888776;
    const userSid = `mgt_chat_user_${fakeUid}`;
    const guestSid = `mgt_guest_resilient_${Date.now()}`;
    const userTok = signToken({ UserId: fakeUid, Email: 'resilient@example.invalid', Role: 'customer', FullName: 'Resilient User' });
    let userConvId = null;
    let guestConvId = null;

    try {
      // Guest chatted YESTERDAY
      const gc = await db.query(
        `INSERT INTO chat_conversations (session_id, user_id, customer_name, status) VALUES (@sid, NULL, 'Khách vãng lai', 'bot_active') RETURNING id`,
        { sid: guestSid }
      );
      guestConvId = gc.recordset[0].id;
      await db.query(
        `INSERT INTO chat_messages (conversation_id, sender_type, sender_name, message, created_at)
         VALUES (@cid, 'user', 'Khách vãng lai', 'Yesterday guest msg', NOW() - INTERVAL '1 day')`,
        { cid: guestConvId }
      );

      // Existing account chatted 1 hour ago
      const uc = await db.query(
        `INSERT INTO chat_conversations (session_id, user_id, customer_name, status) VALUES (@sid, @uid, 'Resilient User', 'bot_active') RETURNING id`,
        { sid: userSid, uid: fakeUid }
      );
      userConvId = uc.recordset[0].id;
      await db.query(
        `INSERT INTO chat_messages (conversation_id, sender_type, sender_name, message, created_at)
         VALUES (@cid, 'user', 'Resilient User', 'Existing account msg', NOW() - INTERVAL '1 hour')`,
        { cid: userConvId }
      );

      // Customer sends a new message ("hi" -> 0-token fast path) BEFORE clicking the Merge Banner
      const sendRes = await requestJson('POST', '/api/chat/message', {
        headers: { Authorization: `Bearer ${userTok}` },
        body: { sessionId: userSid, guestSessionId: guestSid, message: 'hi' }
      });
      assert.equal(sendRes.status, 200);
      assert.equal(sendRes.body.data.clearGuestSession, false, 'Must NOT wipe guestSessionId before user decides');
      assert.ok(sendRes.body.data.pendingGuestMerge, 'POST /message must still return pendingGuestMerge');

      // Now customer clicks Merge -> yesterday's guest message must append at tail after divider, NOT jump into the middle
      const mergeRes = await requestJson('POST', '/api/chat/merge-guest', {
        headers: { Authorization: `Bearer ${userTok}` },
        body: { guestSessionId: guestSid, action: 'merge' }
      });
      assert.equal(mergeRes.status, 200);
      assert.equal(mergeRes.body.data.merged, true);
      guestConvId = null;

      const histRes = await requestJson('GET', `/api/chat/messages?sessionId=${encodeURIComponent(userSid)}`, {
        headers: { Authorization: `Bearer ${userTok}` }
      });
      const list = histRes.body.data.messages;
      const divIdx = list.findIndex(m => m.sender_type === 'system');
      assert.ok(divIdx >= 2, 'System divider must sit after existing + recent account messages');
      assert.equal(list[list.length - 1].message, 'Yesterday guest msg', 'Older merged guest block must stay cohesive at tail');
    } finally {
      if (userConvId) {
        await db.query('DELETE FROM chat_messages WHERE conversation_id = @cid', { cid: userConvId }).catch(() => {});
        await db.query('DELETE FROM chat_conversations WHERE id = @cid', { cid: userConvId }).catch(() => {});
      }
      if (guestConvId) {
        await db.query('DELETE FROM chat_messages WHERE conversation_id = @cid', { cid: guestConvId }).catch(() => {});
        await db.query('DELETE FROM chat_conversations WHERE id = @cid', { cid: guestConvId }).catch(() => {});
      }
    }
  });

  it('16. Gemini 3.x fallback list omits deprecated 2.5-lite & Admin Users 360° API isolates guest orders by UserId', async () => {
    // 16A. Gemini fallback chain
    assert.ok(Array.isArray(DEFAULT_GEMINI_MODELS) && DEFAULT_GEMINI_MODELS.length >= 2, 'DEFAULT_GEMINI_MODELS must be non-empty');
    assert.equal(DEFAULT_GEMINI_MODELS.includes('gemini-2.5-flash-lite'), false, 'Deprecated gemini-2.5-flash-lite must not be in fallback list');
    assert.equal(DEFAULT_GEMINI_MODELS.includes('gemini-3.1-flash-lite-preview'), true, 'Expected gemini-3.1-flash-lite-preview in fallback list');
    assert.equal(DEFAULT_GEMINI_MODELS.includes('gemini-3.5-flash-lite'), true, 'Expected gemini-3.5-flash-lite in fallback list');

    // 16B. Strict UserId isolation + Customer 360° payload
    const superAdminRes = await db.query(`
      SELECT UserId, FullName, Email, Role, IsActive, is_super_admin
      FROM Users
      WHERE is_super_admin = TRUE OR LOWER(Email) = 'quocthinh.admin@minigt.vn'
      ORDER BY UserId ASC LIMIT 1
    `);
    const sa = superAdminRes.recordset?.[0];
    assert.ok(sa, 'Super Admin account must exist in DB');
    const saToken = signToken({
      UserId: Number(sa.UserId ?? sa.userid),
      FullName: sa.FullName ?? sa.fullname,
      Email: sa.Email ?? sa.email,
      Role: 'admin',
      IsActive: true
    }, { pinVerified: true });

    const suffix = `${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const sharedPhone = `0987${String(Date.now()).slice(-6)}`;
    let tempUserId = null;
    let tempGuestOrderId = null;
    try {
      const uIns = await db.query(`
        INSERT INTO Users (FullName, Email, PasswordHash, Role, Phone, IsActive, CreatedAt)
        VALUES (@name, @email, 'test_hash_only', 'customer', @phone, TRUE, NOW())
        RETURNING UserId
      `, {
        name: `Test 360 User ${suffix}`,
        email: `test360_${suffix}@minigt.local`,
        phone: sharedPhone
      });
      tempUserId = Number(uIns.recordset[0].UserId ?? uIns.recordset[0].userid);

      // Tạo đơn khách vãng lai (UserId = NULL) trùng đúng SĐT với tài khoản vừa tạo
      const oIns = await db.query(`
        INSERT INTO Orders (OrderCode, UserId, FullName, Phone, Address, SubTotal, Total, ShippingFee, Status, PaymentStatus, PaymentMethod, CreatedAt)
        VALUES (@code, NULL, 'Guest Same Phone', @phone, 'TP. Biên Hòa, Đồng Nai', 979000, 990000, 11000, 'DELIVERED', 'PAID', 'COD', NOW())
        RETURNING OrderId
      `, {
        code: `TEST360-${String(Date.now()).slice(-6)}`,
        phone: sharedPhone
      });
      tempGuestOrderId = Number(oIns.recordset[0].OrderId ?? oIns.recordset[0].orderid);

      // Check GET /api/admin/users: không được cộng nhầm đơn khách vãng lai vào user
      const listRes = await requestJson('GET', `/api/admin/users?search=${encodeURIComponent(sharedPhone)}`, {
        headers: { Authorization: `Bearer ${saToken}` }
      });
      assert.equal(listRes.status, 200);
      assert.equal(listRes.body.success, true);
      const found = (listRes.body.data || []).find(u => Number(u.userId) === tempUserId);
      assert.ok(found, 'Newly created test user must appear in /api/admin/users');
      assert.equal(Number(found.totalOrders), 0, 'Guest order with matching phone must NOT leak into user totalOrders');
      assert.equal(Number(found.totalSpent), 0, 'Guest order with matching phone must NOT leak into user totalSpent');

      // Check GET /api/admin/users/:id/orders: trả về đầy đủ dữ liệu Customer 360° và orders rỗng
      const detailRes = await requestJson('GET', `/api/admin/users/${tempUserId}/orders`, {
        headers: { Authorization: `Bearer ${saToken}` }
      });
      assert.equal(detailRes.status, 200);
      assert.equal(detailRes.body.success, true);
      const d = detailRes.body.data;
      assert.equal(Number(d.user.id), tempUserId);
      assert.equal(Array.isArray(d.orders) ? d.orders.length : -1, 0, 'Guest order must NOT appear in user 360 orders');
      assert.equal(Number(d.stats.totalOrders), 0);
      assert.equal(typeof d.stats.avgOrderValue, 'number');
      assert.ok(d.loyalty && typeof d.loyalty.balance === 'number' && Array.isArray(d.loyalty.transactions), 'Missing loyalty 360° block');
      assert.ok(d.interests && Array.isArray(d.interests.topViewed), 'Missing interests.topViewed 360° block');
      assert.ok('chat' in d, 'Missing chat 360° field');
    } finally {
      if (tempGuestOrderId) {
        await db.query('DELETE FROM Orders WHERE OrderId = @oid', { oid: tempGuestOrderId }).catch(() => {});
      }
      if (tempUserId) {
        await db.query('DELETE FROM Users WHERE UserId = @uid', { uid: tempUserId }).catch(() => {});
      }
    }
  });

  it('17. Analytics ignores Admin self-clicks & User Insights API returns KPI summary, CVR/signals, and customer segments', async () => {
    const superAdminRes = await db.query(`
      SELECT UserId, FullName, Email, Role, IsActive, is_super_admin
      FROM Users
      WHERE is_super_admin = TRUE OR LOWER(Email) = 'quocthinh.admin@minigt.vn'
      ORDER BY UserId ASC LIMIT 1
    `);
    const sa = superAdminRes.recordset?.[0];
    assert.ok(sa, 'Super Admin account must exist in DB');
    const saToken = signToken({
      UserId: Number(sa.UserId ?? sa.userid),
      FullName: sa.FullName ?? sa.fullname,
      Email: sa.Email ?? sa.email,
      Role: 'admin',
      IsActive: true
    }, { pinVerified: true });

    const prodRes = await db.query('SELECT ProductId FROM Products WHERE COALESCE(IsActive, TRUE) = TRUE ORDER BY ProductId ASC LIMIT 1');
    const pid = Number(prodRes.recordset?.[0]?.ProductId ?? prodRes.recordset?.[0]?.productid);
    assert.ok(pid > 0, 'At least one active product must exist');

    // 17A. Admin self-click must NOT be recorded
    const beforeClickRes = await db.query('SELECT COALESCE(total_clicks, 0)::int AS total FROM product_click_stats WHERE product_id = @pid', { pid });
    const beforeClicks = Number(beforeClickRes.recordset?.[0]?.total || 0);
    const trackRes = await requestJson('POST', '/api/analytics/track-click', {
      headers: { Authorization: `Bearer ${saToken}` },
      body: { product_id: pid }
    });
    assert.equal(trackRes.status, 200);
    assert.equal(trackRes.body.data.recorded, false);
    assert.equal(trackRes.body.data.ignored, 'admin_actor');
    const afterClickRes = await db.query('SELECT COALESCE(total_clicks, 0)::int AS total FROM product_click_stats WHERE product_id = @pid', { pid });
    assert.equal(Number(afterClickRes.recordset?.[0]?.total || 0), beforeClicks, 'Admin click must not increment product_click_stats');

    // 17B. Enriched /api/admin/user-insights payload & filters
    const insRes = await requestJson('GET', '/api/admin/user-insights?page=1&limit=10&topLimit=10', {
      headers: { Authorization: `Bearer ${saToken}` }
    });
    assert.equal(insRes.status, 200);
    assert.equal(insRes.body.success, true);
    const d = insRes.body.data;
    assert.ok(d.summary && typeof d.summary.total_clicks === 'number', 'Missing summary.total_clicks');
    assert.equal(typeof d.summary.engaged_accounts, 'number');
    assert.equal(typeof d.summary.hot_low_stock_count, 'number');
    assert.equal(typeof d.summary.hot_leads_count, 'number');
    assert.equal(typeof d.summary.avg_conversion_pct, 'number');
    assert.ok(Array.isArray(d.top_products), 'top_products must be an array');
    assert.ok(Array.isArray(d.customers), 'customers must be an array');
    if (d.top_products.length > 0) {
      const p0 = d.top_products[0];
      assert.equal(typeof p0.stock, 'number');
      assert.equal(typeof p0.sold_count, 'number');
      assert.equal(typeof p0.conversion_rate, 'number');
      assert.equal(typeof p0.guest_clicks, 'number');
      assert.ok(typeof p0.signal === 'string' && p0.signal.length > 0, 'Product must include business signal');
    }
    if (d.customers.length > 0) {
      const c0 = d.customers[0];
      assert.equal(typeof c0.delivered_spent, 'number');
      assert.equal(typeof c0.total_orders, 'number');
      assert.ok(Array.isArray(c0.top_clicked_models), 'Customer must include top_clicked_models');
    }

    // 17C. Filter queries must execute cleanly
    const filteredRes = await requestJson('GET', '/api/admin/user-insights?productFilter=low_or_out&productSort=stock_asc&customerSegment=hot_leads', {
      headers: { Authorization: `Bearer ${saToken}` }
    });
    assert.equal(filteredRes.status, 200);
    assert.equal(filteredRes.body.success, true);
    for (const c of filteredRes.body.data.customers || []) {
      assert.equal(Number(c.total_orders), 0, 'hot_leads segment must only return customers with 0 orders');
      assert.ok(Number(c.total_clicks) > 0, 'hot_leads segment must only return customers with >0 clicks');
    }
  });

  it('18. Admin Products KPI summary, low_stock filter, quick-stock PATCH & Coupons VIP tier counts work cleanly', async () => {
    const superAdminRes = await db.query(`
      SELECT UserId, FullName, Email, Role, IsActive
      FROM Users
      WHERE is_super_admin = TRUE OR LOWER(Email) = 'quocthinh.admin@minigt.vn'
      ORDER BY UserId ASC LIMIT 1
    `);
    const sa = superAdminRes.recordset?.[0];
    assert.ok(sa, 'Super Admin account must exist');
    const saToken = signToken({
      UserId: Number(sa.UserId ?? sa.userid),
      FullName: sa.FullName ?? sa.fullname,
      Email: sa.Email ?? sa.email,
      Role: 'admin',
      IsActive: true
    }, { pinVerified: true });

    // 18A. Products summary + stock=low_stock filter
    const prodListRes = await requestJson('GET', '/api/admin/products?stock=low_stock&limit=5', {
      headers: { Authorization: `Bearer ${saToken}` }
    });
    assert.equal(prodListRes.status, 200);
    assert.equal(prodListRes.body.success, true);
    assert.ok(prodListRes.body.summary && typeof prodListRes.body.summary.totalActive === 'number', 'Missing products summary');
    assert.equal(typeof prodListRes.body.summary.lowStock, 'number');
    for (const item of prodListRes.body.data || []) {
      const stk = Number(item.stock ?? item.Stock ?? 0);
      assert.ok(stk > 0 && stk <= 5, `low_stock filter returned item with stock=${stk}`);
    }

    // 18B. Quick-stock PATCH round-trip (+1 then restore original)
    const pRowRes = await db.query('SELECT ProductId, StockBox, StockCard, Stock, Status, IsActive FROM Products WHERE COALESCE(IsActive, TRUE) = TRUE ORDER BY ProductId ASC LIMIT 1');
    const p0 = pRowRes.recordset?.[0];
    assert.ok(p0, 'Need an active product for quick-stock test');
    const pid = Number(p0.ProductId ?? p0.productid);
    const origBox = Number(p0.StockBox ?? p0.stockbox ?? 0);
    const origCard = Number(p0.StockCard ?? p0.stockcard ?? 0);
    const origStatus = String(p0.Status ?? p0.status ?? 'in_stock');
    const origActive = (p0.IsActive ?? p0.isactive) !== false;
    try {
      const patchRes = await requestJson('PATCH', `/api/admin/products/${pid}/quick-stock`, {
        headers: { Authorization: `Bearer ${saToken}` },
        body: { stockBox: origBox + 1, stockCard: origCard }
      });
      assert.equal(patchRes.status, 200);
      assert.equal(patchRes.body.success, true);
      assert.equal(Number(patchRes.body.data.stockBox), origBox + 1);
    } finally {
      await db.query(
        'UPDATE Products SET StockBox = @b, StockCard = @c, Stock = @s, Status = @st, IsActive = @act WHERE ProductId = @pid',
        { pid, b: origBox, c: origCard, s: origBox + origCard, st: origStatus, act: origActive }
      ).catch(() => {});
    }

    // 18C. Coupons VIP tier live counts
    const cpnRes = await requestJson('GET', '/api/admin/coupons', {
      headers: { Authorization: `Bearer ${saToken}` }
    });
    assert.equal(cpnRes.status, 200);
    assert.equal(cpnRes.body.success, true);
    assert.ok(cpnRes.body.vipTierCounts, 'Missing vipTierCounts on /api/admin/coupons');
    for (const lvl of [1, 2, 3, 4, 5]) {
      assert.equal(typeof cpnRes.body.vipTierCounts[lvl], 'number');
    }
  });

  it('19. AI GDTT/Showroom PICKUP calendar, Vietnamese date parser, anti-double-discount & fake-order hallucination guard work accurately', () => {
    // Fixed reference time: Monday 2026-12-28 12:00:00+07:00
    const refMs = Date.parse('2026-12-28T12:00:00+07:00');
    const calLine = buildVnUpcomingCalendarLine(refMs);
    assert.ok(calLine.includes('2026-12-28') && calLine.includes('Thứ 5 2026-12-31'), `Unexpected calendar line: ${calLine}`);

    // Natural Vietnamese pickup dates
    const t5 = resolvePickupDateInput('chốt t5 tuần này mình qua', refMs);
    assert.equal(t5.valid, true);
    assert.equal(t5.iso, '2026-12-31');

    const tomorrow = resolvePickupDateInput('ngày mai', refMs);
    assert.equal(tomorrow.valid, true);
    assert.equal(tomorrow.iso, '2026-12-29');

    const dmy = resolvePickupDateInput('02/01', refMs);
    assert.equal(dmy.valid, true);
    assert.equal(dmy.iso, '2027-01-02');

    const stale2025 = resolvePickupDateInput('2025-05-22', refMs);
    assert.equal(stale2025.valid, false);
    assert.ok(stale2025.error.includes('28/12/2026'), 'Error should explain valid Showroom 7-day range');

    // Compact catalog must clarify prices are ALREADY discounted (never "-5%" suffix that causes double discount)
    const idx = buildCompactCatalogIndex({
      products: [{ Sku: 'MGT01052', Name: 'Porsche Roxy', PackagingType: 'both', Status: 'in_stock', PriceBox: 342000, PriceCard: 399000, StockBox: 3, StockCard: 2, DiscountPercent: 5 }]
    });
    assert.ok(idx.includes('[đã giảm 5%]'), 'Compact catalog must use [đã giảm X%] label');
    assert.ok(idx.includes('KHÔNG trừ thêm %'), 'Compact catalog header must forbid double discounting');

    // System prompt includes live VN calendar and GDTT -> PICKUP rule
    const sysPrompt = buildAgentSystemPrompt({}, { products: [] });
    assert.ok(sysPrompt.includes('LỊCH VIỆT NAM (UTC+7'), 'System prompt must inject live VN calendar');
    assert.ok(sysPrompt.includes('gdtt') && sysPrompt.includes('PICKUP'), 'System prompt must map GDTT to PICKUP');

    // Fake order code hallucination guardrail
    const sampleProducts = [{ Sku: 'MGT01052' }];
    const blocked = verifyAndRepairOrderMentions(
      'Dạ anh đã xác nhận! Mã đơn hàng: #MGT0054 — Hạn thanh toán: 5 phút.',
      { products: sampleProducts, createdOrderCode: null }
    );
    assert.equal(blocked.includes('#MGT0054'), false, 'Hallucinated fake order #MGT0054 must be blocked');
    assert.ok(blocked.includes('chưa tạo được đơn hàng'), 'Blocked reply must honestly explain order was not created');

    const realKept = verifyAndRepairOrderMentions(
      'Đã tạo đơn #MGT-20261228-ABC123 cho mẫu [MGT01052], hạn QR 5 phút!',
      { products: sampleProducts, createdOrderCode: 'MGT-20261228-ABC123' }
    );
    assert.ok(realKept.includes('#MGT-20261228-ABC123'), 'Real created order code must be preserved');
  });

  it('20. Next.js frontend API contracts: Admin stats/audit/users/insights, expired JWT 401, notifications, ads, unread-count & 63/34 JSONs', async () => {
    const jwt = require('jsonwebtoken');
    const superAdminRes = await db.query(`
      SELECT UserId, FullName, Email, Role, IsActive
      FROM Users
      WHERE is_super_admin = TRUE OR LOWER(Email) = 'quocthinh.admin@minigt.vn'
      ORDER BY UserId ASC LIMIT 1
    `);
    const sa = superAdminRes.recordset?.[0];
    assert.ok(sa, 'Super Admin account must exist');
    const saToken = signToken({
      UserId: Number(sa.UserId ?? sa.userid),
      FullName: sa.FullName ?? sa.fullname,
      Email: sa.Email ?? sa.email,
      Role: 'admin',
      IsActive: true
    }, { pinVerified: true });

    // 20A. Expired JWT must return 401 so Next.js interceptor triggers clean auto-logout
    const expiredToken = jwt.sign(
      { userId: Number(sa.UserId ?? sa.userid), role: 'admin', pinVerified: true },
      process.env.JWT_SECRET,
      { expiresIn: -10 }
    );
    const expRes = await requestJson('GET', '/api/admin/stats', {
      headers: { Authorization: `Bearer ${expiredToken}` }
    });
    assert.equal(expRes.status, 401, 'Expired Admin JWT must return 401');

    // 20B. Valid Super Admin stats payload matches Next.js Admin KPIs (data.stats.totalRevenue/totalOrders/totalProducts)
    const statsRes = await requestJson('GET', '/api/admin/stats', {
      headers: { Authorization: `Bearer ${saToken}` }
    });
    assert.equal(statsRes.status, 200);
    assert.equal(statsRes.body.success, true);
    assert.equal(typeof statsRes.body.data?.stats?.totalRevenue, 'number');
    assert.equal(typeof statsRes.body.data?.stats?.totalOrders, 'number');
    assert.equal(typeof statsRes.body.data?.stats?.totalProducts, 'number');

    // 20C. Audit logs, AI usage, Admin chat inbox, Admin notifications, Subscribers, Ads, Chat unread-count, and 63/34 JSONs
    const [auditRes, aiUsageRes, chatConvRes, adminNotifRes, subRes, adsRes, unreadRes, newAddrRes, oldAddrRes] = await Promise.all([
      requestJson('GET', '/api/admin/audit-logs?limit=5', { headers: { Authorization: `Bearer ${saToken}` } }),
      requestJson('GET', '/api/admin/ai-usage', { headers: { Authorization: `Bearer ${saToken}` } }),
      requestJson('GET', '/api/chat/admin/conversations', { headers: { Authorization: `Bearer ${saToken}` } }),
      requestJson('GET', '/api/admin/notifications?limit=5', { headers: { Authorization: `Bearer ${saToken}` } }),
      requestJson('GET', '/api/admin/subscribers', { headers: { Authorization: `Bearer ${saToken}` } }),
      requestJson('GET', '/api/ads/active'),
      requestJson('GET', '/api/chat/unread-count?sessionId=mgt_guest_contract_check'),
      requestJson('GET', '/data/vn-address-new.json'),
      requestJson('GET', '/data/vn-address-old.json')
    ]);
    assert.equal(auditRes.status, 200);
    assert.ok(Array.isArray(auditRes.body.data), 'Audit logs must return an array');
    assert.equal(aiUsageRes.status, 200);
    assert.ok(aiUsageRes.body.data?.providers?.gemini, 'AI usage must include providers.gemini');
    assert.equal(chatConvRes.status, 200);
    assert.ok(Array.isArray(chatConvRes.body.data), 'Admin chat conversations must return an array');
    assert.equal(adminNotifRes.status, 200);
    assert.equal(typeof adminNotifRes.body.data?.unreadCount, 'number');
    assert.equal(subRes.status, 200);
    assert.ok(Array.isArray(subRes.body.data), 'Admin subscribers must return an array');
    assert.equal(adsRes.status, 200);
    assert.ok(Array.isArray(adsRes.body.data), 'Active ads must return an array');
    assert.equal(unreadRes.status, 200);
    assert.equal(typeof unreadRes.body.data?.unreadCount, 'number');
    assert.equal(newAddrRes.status, 200);
    assert.equal(Array.isArray(newAddrRes.body) ? newAddrRes.body.length : 0, 34, 'vn-address-new.json must have 34 provinces');
    assert.equal(oldAddrRes.status, 200);
    assert.equal(Array.isArray(oldAddrRes.body) ? oldAddrRes.body.length : 0, 63, 'vn-address-old.json must have 63 provinces');
  });
});
