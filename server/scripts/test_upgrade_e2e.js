/**
 * BLACK-BOX E2E API & DB VERIFICATION SUITE FOR 4-PHASE UPGRADE
 * Covers SPEC.md §7 Acceptance Criteria & Regression Checks.
 *
 * Usage:
 *   node server/scripts/test_upgrade_e2e.js
 *
 * Strictly cleans up all synthetic test records in `try { ... } finally { ... }`.
 */
require('dotenv').config({ quiet: true });

const assert = require('assert');
const http = require('http');
const path = require('path');
const { execFileSync } = require('child_process');
const bcrypt = require('bcryptjs');

const db = require('../config/db');
const app = require('../server');
const { signToken } = require('../middleware/auth');

const ROOT_DIR = path.resolve(__dirname, '../..');

function logStep(title) {
  console.log(`\n▶ ${title}`);
}

function logPass(msg) {
  console.log(`  ✅ ${msg}`);
}

async function apiReq(baseUrl, method, urlPath, { token = null, body = null, headers = {} } = {}) {
  const reqHeaders = {
    'Content-Type': 'application/json',
    ...headers
  };
  if (token) {
    reqHeaders.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers: reqHeaders,
    body: body !== null ? JSON.stringify(body) : undefined
  });

  const rawText = await res.text();
  let json = null;
  try {
    json = rawText ? JSON.parse(rawText) : null;
  } catch (_) {
    json = { rawText };
  }
  return { status: res.status, ok: res.ok, body: json };
}

function runMigrationScriptTwice() {
  const migrations = [
    '006_sync_notifications_chat_pin.js',
    '007_address_vip_display_order.js'
  ];
  for (const file of migrations) {
    const migPath = path.join(ROOT_DIR, 'server', 'migrations', file);
    for (let run = 1; run <= 2; run++) {
      execFileSync(process.execPath, [migPath], {
        cwd: ROOT_DIR,
        stdio: 'pipe',
        env: process.env
      });
      logPass(`Migration ${file} run #${run} exited with code 0 (idempotent)`);
    }
  }
}

async function runTests() {
  console.log('========================================================================');
  console.log('🧪 MINI GT STORE — UPGRADE E2E API & DB ACCEPTANCE SUITE');
  console.log('========================================================================');

  let server = null;
  let baseUrl = '';

  const state = {
    createdUserIds: [],
    createdProductIds: [],
    createdOrderIds: [],
    createdConvIds: [],
    createdNotifIds: [],
    restoredAdminNotifs: [],
    backedUpAdminNotifs: false,
    restoredProductDisplayOrders: null,
    realProductSnapshot: null
  };

  try {
    // =========================================================================
    // 1. IDEMPOTENT MIGRATION & SCHEMA VERIFICATION
    // =========================================================================
    logStep('1. Migration Idempotency & DB Schema Verification');
    runMigrationScriptTwice();

    const tblRes = await db.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = 'notifications'
    `);
    assert.strictEqual(tblRes.recordset.length, 1, 'Table `notifications` must exist in public schema');
    logPass('Table `notifications` verified in information_schema.tables');

    const colRes = await db.query(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'chat_conversations'
        AND column_name IN ('is_pinned', 'pinned_at', 'pinned_by')
    `);
    const foundCols = new Set(colRes.recordset.map(r => r.column_name || r.COLUMN_NAME));
    for (const expectedCol of ['is_pinned', 'pinned_at', 'pinned_by']) {
      assert.ok(foundCols.has(expectedCol), `chat_conversations.${expectedCol} must exist`);
    }
    logPass('Columns `is_pinned`, `pinned_at`, `pinned_by` verified on `chat_conversations`');

    // Verify Migration 007 columns on users, orders, and products
    const u007ColsRes = await db.query(`
      SELECT column_name FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'users'
        AND column_name IN ('address_type', 'province_code', 'province_name', 'district_code', 'district_name', 'ward_code', 'ward_name', 'street_detail', 'vip_level', 'total_spent')
    `);
    const u007Cols = new Set(u007ColsRes.recordset.map(r => r.column_name));
    for (const c of ['address_type', 'province_code', 'province_name', 'district_code', 'district_name', 'ward_code', 'ward_name', 'street_detail', 'vip_level', 'total_spent']) {
      assert.ok(u007Cols.has(c), `users.${c} must exist after migration 007`);
    }

    const o007ColsRes = await db.query(`
      SELECT column_name FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'orders'
        AND column_name IN ('address_type', 'province_code', 'province_name', 'district_code', 'district_name', 'ward_code', 'ward_name', 'street_detail')
    `);
    const o007Cols = new Set(o007ColsRes.recordset.map(r => r.column_name));
    for (const c of ['address_type', 'province_code', 'province_name', 'district_code', 'district_name', 'ward_code', 'ward_name', 'street_detail']) {
      assert.ok(o007Cols.has(c), `orders.${c} must exist after migration 007`);
    }

    const p007ColsRes = await db.query(`
      SELECT column_name FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'products' AND column_name = 'display_order'
    `);
    assert.strictEqual(p007ColsRes.recordset.length, 1, 'products.display_order must exist after migration 007');

    // Snapshot existing products.display_order so we restore it cleanly in finally
    const dispSnapRes = await db.query('SELECT ProductId, display_order FROM Products ORDER BY ProductId ASC');
    state.restoredProductDisplayOrders = (dispSnapRes.recordset || []).map(r => ({
      id: Number(r.ProductId ?? r.productid),
      displayOrder: r.display_order != null ? Number(r.display_order) : null
    }));
    logPass('Migration 007 columns verified on users, orders & products');

    const envBaseUrl = String(process.env.TEST_BASE_URL || '').trim().replace(/\/+$/, '');
    if (envBaseUrl) {
      baseUrl = envBaseUrl;
      logPass(`Using live API server at ${baseUrl}`);
    } else {
      // Start ephemeral Express server
      server = http.createServer(app);
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      const port = server.address().port;
      baseUrl = `http://127.0.0.1:${port}`;
      logPass(`Ephemeral API server listening at ${baseUrl}`);
    }

    // Snapshot pre-existing admin notifications before any test creates/deletes admin alerts
    const preAdminNotifs = await db.query(`
      SELECT audience, user_id, order_id, order_code, event_type, title, message, title_en, message_en, metadata, is_read, read_at, created_at
      FROM notifications
      WHERE audience = 'admin'
      ORDER BY id ASC
    `);
    state.restoredAdminNotifs = preAdminNotifs.recordset || [];
    state.backedUpAdminNotifs = true;

    // Create synthetic users: Customer A, Customer B, Admin E2E
    const ts = Date.now();
    const passHash = await bcrypt.hash('TestE2E@2026!', 10);

    async function insertSyntheticUser({ fullName, email, phone, role }) {
      const uRes = await db.query(`
        INSERT INTO Users (FullName, Email, PasswordHash, Phone, Address, AuthProvider, Role, IsActive)
        VALUES (@fullName, @email, @passHash, @phone, @addr, 'local', @role, TRUE)
        RETURNING *
      `, {
        fullName,
        email,
        passHash,
        phone,
        addr: 'Số 1 Đường Võ Thị Sáu, P. Quyết Thắng, TP. Biên Hòa, Đồng Nai',
        role
      });
      const row = uRes.recordset[0];
      const uid = Number(row.UserId ?? row.userid);
      state.createdUserIds.push(uid);
      const token = signToken(row);
      return { user: row, userId: uid, token };
    }

    const custA = await insertSyntheticUser({
      fullName: 'Đỗ Quốc Thịnh TestA',
      email: `e2e_custa_${ts}@gmail.com`,
      phone: '0981903401',
      role: 'customer'
    });
    const custB = await insertSyntheticUser({
      fullName: 'Khách Test B',
      email: `e2e_custb_${ts}@gmail.com`,
      phone: '0981903402',
      role: 'customer'
    });
    const adminUser = await insertSyntheticUser({
      fullName: 'E2E Admin',
      email: `e2e_admin_${ts}@gmail.com`,
      phone: '0981903409',
      role: 'admin'
    });
    logPass(`Created synthetic users (custA=${custA.userId}, custB=${custB.userId}, admin=${adminUser.userId})`);

    // Find an active category ID for synthetic test products
    const catRes = await db.query('SELECT CategoryId FROM Categories ORDER BY CategoryId ASC LIMIT 1');
    assert.ok(catRes.recordset.length > 0, 'At least one Category must exist');
    const categoryId = Number(catRes.recordset[0].CategoryId ?? catRes.recordset[0].categoryid);

    // Create deterministic synthetic products:
    // 1) In-stock product with StockBox=2 (tests sold_out transition & restore + free-ship crossing)
    // 2) Pre-order product with StockBox=10, DepositPercent=30 (tests pre_order max-5 cap & DepositAmount recalc)
    async function insertSyntheticProduct({ sku, name, price, status, stockBox, stockCard = 0, depositPercent = 30 }) {
      const totalStock = stockBox + stockCard;
      const slug = `${sku.toLowerCase()}-${ts}`;
      const pRes = await db.query(`
        INSERT INTO Products (
          CategoryId, Sku, CarNumber, Name, Slug, Brand, Scale, PackagingType,
          PriceBox, PriceCard, DiscountPercent, Price, DepositPercent,
          StockBox, StockCard, Stock, ImageUrl, Status, IsFeatured, IsNew, IsActive
        )
        VALUES (
          @cid, @sku, '999', @name, @slug, 'MINI GT', '1:64', 'box_only',
          @price, @price, 0, @price, @depPct,
          @sBox, @sCard, @sTot, 'image/logo-minigt.webp', @status, FALSE, FALSE, TRUE
        )
        RETURNING *
      `, {
        cid: categoryId,
        sku,
        name,
        slug,
        price,
        depPct: depositPercent,
        sBox: stockBox,
        sCard: stockCard,
        sTot: totalStock,
        status
      });
      const row = pRes.recordset[0];
      const pid = Number(row.ProductId ?? row.productid);
      state.createdProductIds.push(pid);
      return pid;
    }

    const inStockPid = await insertSyntheticProduct({
      sku: `E2EIN${String(ts).slice(-5)}`,
      name: `E2E Test Porsche 911 GT3 (${ts})`,
      price: 600000, // 1 = 600k (< 1M -> 11k ship), 2 = 1.2M (>= 1M -> 0k free ship!)
      status: 'in_stock',
      stockBox: 2,
      depositPercent: 0
    });
    const preOrderPid = await insertSyntheticProduct({
      sku: `E2EPO${String(ts).slice(-5)}`,
      name: `E2E Pre-Order LBWK Skyline (${ts})`,
      price: 400000,
      status: 'pre_order',
      stockBox: 10,
      depositPercent: 30
    });
    logPass(`Created synthetic products (inStock=${inStockPid}, preOrder=${preOrderPid})`);

    // =========================================================================
    // 2. REGRESSION CHECK: CREATE -> STOCK DEDUCT -> PAYOS LINK -> CANCEL -> RESTORE
    // =========================================================================
    logStep('2. Regression Flow (Create -> Deduct Stock -> PayOS/VietQR -> Cancel -> Restore Stock)');
    const regOrderRes = await apiReq(baseUrl, 'POST', '/api/orders', {
      token: custA.token,
      body: {
        fullName: 'Đỗ Quốc Thịnh TestA',
        phone: '0981903401',
        email: custA.user.Email,
        address: 'Số 1 Đường A, P. B, TP. Biên Hòa',
        shippingMethod: 'SPX',
        paymentMethod: 'VIETQR_PAYOS',
        items: [{ productId: inStockPid, quantity: 1, packType: 'box' }]
      }
    });
    assert.strictEqual(regOrderRes.status, 201, `Create regression order failed: ${JSON.stringify(regOrderRes.body)}`);
    const regOrder = regOrderRes.body.data || regOrderRes.body.order;
    state.createdOrderIds.push(Number(regOrder.orderId || regOrder.id));

    const pAfterCreate = await db.query('SELECT Stock, StockBox, Status FROM Products WHERE ProductId = @pid', { pid: inStockPid });
    assert.strictEqual(Number(pAfterCreate.recordset[0].Stock), 1, 'Stock must drop from 2 to 1');
    assert.strictEqual(Number(pAfterCreate.recordset[0].StockBox), 1, 'StockBox must drop from 2 to 1');

    const qrRegRes = await apiReq(baseUrl, 'POST', `/api/orders/${regOrder.orderCode}/payos-link`, {
      token: custA.token,
      body: {}
    });
    assert.strictEqual(qrRegRes.status, 200, `PayOS link failed: ${JSON.stringify(qrRegRes.body)}`);
    assert.ok(qrRegRes.body.data?.qrCode, 'PayOS/VietQR response must include qrCode');
    assert.strictEqual(Number(qrRegRes.body.data?.amount), 600000, 'PayOS amount must equal productPayable (exclude shipping fee)');

    const cancelRegRes = await apiReq(baseUrl, 'PUT', `/api/orders/${regOrder.orderCode}/cancel`, {
      token: custA.token,
      body: { cancelReason: 'Khách hàng E2E hủy đơn kiểm tra hoàn kho' }
    });
    assert.strictEqual(cancelRegRes.status, 200, `Cancel failed: ${JSON.stringify(cancelRegRes.body)}`);
    assert.strictEqual(cancelRegRes.body.data?.status, 'CANCELLED');

    const pAfterCancel = await db.query('SELECT Stock, StockBox, Status FROM Products WHERE ProductId = @pid', { pid: inStockPid });
    assert.strictEqual(Number(pAfterCancel.recordset[0].Stock), 2, 'Stock must restore back to 2 on cancel');
    assert.strictEqual(Number(pAfterCancel.recordset[0].StockBox), 2, 'StockBox must restore back to 2 on cancel');
    logPass('Regression flow passed: Create -> Stock Deduct -> PayOS QR -> Cancel -> Stock Restore');

    // =========================================================================
    // 3. ORDER QTY +/- API, STOCK/STATUS TRANSITIONS, SHIPPING, DEPOSIT & PAYOS INVALIDATION
    // =========================================================================
    logStep('3. Order Qty +/- API & Recalculation, Sold-Out Transition, Pre-Order Cap, 409 Guards & PayOS Cache Invalidation');

    // 3A. Create SPX in-stock order (qty = 1, price = 600,000, shipping = 11,000 -> total = 611,000)
    const ord1Res = await apiReq(baseUrl, 'POST', '/api/orders', {
      token: custA.token,
      body: {
        fullName: 'Đỗ Quốc Thịnh TestA',
        phone: '0981903401',
        email: custA.user.Email,
        address: 'Số 1 Đường A, P. B, TP. Biên Hòa',
        shippingMethod: 'SPX',
        paymentMethod: 'VIETQR_PAYOS',
        items: [{ productId: inStockPid, quantity: 1, packType: 'box' }]
      }
    });
    assert.strictEqual(ord1Res.status, 201);
    const ord1 = ord1Res.body.data;
    const ord1Id = Number(ord1.orderId || ord1.id);
    state.createdOrderIds.push(ord1Id);
    const ord1ItemId = Number(ord1.items[0].orderItemId);
    assert.ok(ord1ItemId > 0, 'OrderItemId must be returned');

    // Prime PayOS link cache at qty=1 (amount=600,000)
    const qrBeforeQty = await apiReq(baseUrl, 'POST', `/api/orders/${ord1.orderCode}/payos-link`, {
      token: custA.token,
      body: {}
    });
    assert.strictEqual(qrBeforeQty.status, 200);
    assert.strictEqual(Number(qrBeforeQty.body.data?.amount), 600000);

    // Cross-user guard: Customer B must NOT be able to edit Customer A's order items
    const forbiddenRes = await apiReq(baseUrl, 'PATCH', `/api/orders/${ord1.orderCode}/items`, {
      token: custB.token,
      body: { items: [{ orderItemId: ord1ItemId, quantity: 2 }] }
    });
    assert.ok([403, 404].includes(forbiddenRes.status), `Customer B must be forbidden (403), got ${forbiddenRes.status}`);
    logPass('Cross-user PATCH /items guard verified');

    // Invalid quantity 0 -> 400 Bad Request
    const zeroQtyRes = await apiReq(baseUrl, 'PATCH', `/api/orders/${ord1.orderCode}/items`, {
      token: custA.token,
      body: { items: [{ orderItemId: ord1ItemId, quantity: 0 }] }
    });
    assert.strictEqual(zeroQtyRes.status, 400, `qty=0 must return 400, got ${zeroQtyRes.status}`);
    logPass('qty=0 rejected with 400 Bad Request');

    // Increase qty 1 -> 2 (Stock drops 1 -> 0, Products.Status -> 'sold_out', Subtotal 600k -> 1.2M)
    const incRes = await apiReq(baseUrl, 'PATCH', `/api/orders/${ord1.orderCode}/items`, {
      token: custA.token,
      body: { items: [{ orderItemId: ord1ItemId, quantity: 2 }] }
    });
    assert.strictEqual(incRes.status, 200, `PATCH qty 1->2 failed: ${JSON.stringify(incRes.body)}`);
    const incOrder = incRes.body.data;
    assert.strictEqual(Number(incOrder.items[0].quantity), 2);
    assert.strictEqual(Number(incOrder.items[0].lineTotal), 1200000, 'LineTotal must equal unitPrice * 2');
    assert.strictEqual(Number(incOrder.subtotal), 1200000, 'Subtotal must recalculate to 1,200,000');

    // Verify DB OrderItems.LineTotal & Products.Status = 'sold_out'
    const oiDb = await db.query('SELECT Quantity, LineTotal FROM OrderItems WHERE OrderItemId = @oiid', { oiid: ord1ItemId });
    assert.strictEqual(Number(oiDb.recordset[0].Quantity), 2);
    assert.strictEqual(Number(oiDb.recordset[0].LineTotal), 1200000, 'DB OrderItems.LineTotal must be explicitly updated');

    const pSoldOut = await db.query('SELECT Stock, StockBox, Status FROM Products WHERE ProductId = @pid', { pid: inStockPid });
    assert.strictEqual(Number(pSoldOut.recordset[0].Stock), 0);
    assert.strictEqual(Number(pSoldOut.recordset[0].StockBox), 0);
    assert.strictEqual(pSoldOut.recordset[0].Status, 'sold_out', 'Products.Status must transition to sold_out when Stock hits 0');
    logPass('Qty 1->2 deducted stock to 0, transitioned Products.Status -> sold_out, updated LineTotal & Subtotal');

    // Check OrderStatusHistory logged
    const histRes = await db.query('SELECT Note FROM OrderStatusHistory WHERE OrderId = @oid ORDER BY HistoryId DESC LIMIT 1', { oid: ord1Id });
    assert.ok(histRes.recordset.length > 0, 'OrderStatusHistory entry must be logged');

    // Verify PayOS QR cache was invalidated & regenerated with new amount (1,200,000)
    const qrAfterQty = await apiReq(baseUrl, 'POST', `/api/orders/${ord1.orderCode}/payos-link`, {
      token: custA.token,
      body: {}
    });
    assert.strictEqual(qrAfterQty.status, 200);
    assert.strictEqual(Number(qrAfterQty.body.data?.amount), 1200000, 'PayOS link must NOT serve stale 600,000 cache after qty update');
    logPass('PayOS QR cache invalidated and fresh link generated with new amount (1,200,000đ)');

    // Decrease qty 2 -> 1 (Stock restores 0 -> 1, Products.Status restores 'sold_out' -> 'in_stock')
    const decRes = await apiReq(baseUrl, 'PATCH', `/api/orders/${ord1.orderCode}/items`, {
      token: custA.token,
      body: { orderItemId: ord1ItemId, quantity: 1 }
    });
    assert.strictEqual(decRes.status, 200, `PATCH qty 2->1 failed: ${JSON.stringify(decRes.body)}`);
    assert.strictEqual(Number(decRes.body.data.subtotal), 600000);
    const pRestored = await db.query('SELECT Stock, StockBox, Status FROM Products WHERE ProductId = @pid', { pid: inStockPid });
    assert.strictEqual(Number(pRestored.recordset[0].Stock), 1);
    assert.strictEqual(pRestored.recordset[0].Status, 'in_stock', 'Products.Status must restore from sold_out to in_stock');
    logPass('Qty 2->1 restored stock & Products.Status back to in_stock');

    // Verify PICKUP shipping fee remains 0 after qty edit
    const pickupRes = await apiReq(baseUrl, 'POST', '/api/orders', {
      token: custA.token,
      body: {
        fullName: 'Đỗ Quốc Thịnh TestA',
        phone: '0981903401',
        address: 'Showroom Biên Hòa',
        shippingMethod: 'PICKUP',
        paymentMethod: 'BANK_TRANSFER',
        items: [{ productId: preOrderPid, quantity: 1, packType: 'box' }]
      }
    });
    assert.strictEqual(pickupRes.status, 201);
    const preOrd = pickupRes.body.data;
    const preOrdId = Number(preOrd.orderId || preOrd.id);
    state.createdOrderIds.push(preOrdId);
    const preItemId = Number(preOrd.items[0].orderItemId);
    assert.strictEqual(Number(preOrd.shippingFee), 0, 'PICKUP order shippingFee must be 0');
    assert.strictEqual(Number(preOrd.depositAmount), 120000, '30% deposit of 400,000 must be 120,000');

    // Pre-order qty 1 -> 5 (max allowed = 5)
    const preInc5 = await apiReq(baseUrl, 'PATCH', `/api/orders/${preOrd.orderCode}/items`, {
      token: custA.token,
      body: { items: [{ orderItemId: preItemId, quantity: 5 }] }
    });
    assert.strictEqual(preInc5.status, 200, `Pre-order qty 1->5 failed: ${JSON.stringify(preInc5.body)}`);
    assert.strictEqual(Number(preInc5.body.data.shippingFee), 0, 'PICKUP shippingFee must remain 0');
    assert.strictEqual(Number(preInc5.body.data.subtotal), 2000000);
    assert.strictEqual(Number(preInc5.body.data.total), 2000000);
    assert.strictEqual(Number(preInc5.body.data.depositAmount), 600000, 'DepositAmount must recalculate to 30% of 2,000,000 = 600,000');
    logPass('Pre-order PICKUP qty 1->5 kept shippingFee=0 and recalculated DepositAmount (600,000đ)');

    // Pre-order max-5 cap: attempt qty 5 -> 6 -> 400 Bad Request
    const preCap6 = await apiReq(baseUrl, 'PATCH', `/api/orders/${preOrd.orderCode}/items`, {
      token: custA.token,
      body: { items: [{ orderItemId: preItemId, quantity: 6 }] }
    });
    assert.strictEqual(preCap6.status, 400, `Pre-order qty=6 must return 400, got ${preCap6.status}`);
    logPass('Pre-order max-5 cap enforced (400 Bad Request on qty=6)');

    // Admin route PATCH /api/admin/orders/:id/items on CONFIRMED + UNPAID order
    await db.query(`UPDATE Orders SET Status = 'CONFIRMED' WHERE OrderId = @oid`, { oid: preOrdId });
    const adminEditRes = await apiReq(baseUrl, 'PATCH', `/api/admin/orders/${preOrdId}/items`, {
      token: adminUser.token,
      body: { items: [{ orderItemId: preItemId, quantity: 3 }] }
    });
    assert.strictEqual(adminEditRes.status, 200, `Admin PATCH /items on CONFIRMED+UNPAID failed: ${JSON.stringify(adminEditRes.body)}`);
    assert.strictEqual(Number(adminEditRes.body.data.subtotal), 1200000);
    assert.strictEqual(Number(adminEditRes.body.data.depositAmount), 360000);
    logPass('Admin PATCH /api/admin/orders/:id/items succeeded on CONFIRMED + UNPAID order');

    // 409 Conflict guards: PAID & SHIPPING
    await db.query(`UPDATE Orders SET PaymentStatus = 'PAID' WHERE OrderId = @oid`, { oid: ord1Id });
    const conflictPaid = await apiReq(baseUrl, 'PATCH', `/api/orders/${ord1.orderCode}/items`, {
      token: custA.token,
      body: { items: [{ orderItemId: ord1ItemId, quantity: 2 }] }
    });
    assert.strictEqual(conflictPaid.status, 409, `PAID order edit must return 409, got ${conflictPaid.status}`);

    await db.query(`UPDATE Orders SET PaymentStatus = 'UNPAID', Status = 'SHIPPING' WHERE OrderId = @oid`, { oid: ord1Id });
    const conflictShipping = await apiReq(baseUrl, 'PATCH', `/api/orders/${ord1.orderCode}/items`, {
      token: custA.token,
      body: { items: [{ orderItemId: ord1ItemId, quantity: 2 }] }
    });
    assert.strictEqual(conflictShipping.status, 409, `SHIPPING order edit must return 409, got ${conflictShipping.status}`);
    const adminConflictShipping = await apiReq(baseUrl, 'PATCH', `/api/admin/orders/${ord1Id}/items`, {
      token: adminUser.token,
      body: { items: [{ orderItemId: ord1ItemId, quantity: 2 }] }
    });
    assert.strictEqual(adminConflictShipping.status, 409, `Admin SHIPPING order edit must return 409, got ${adminConflictShipping.status}`);
    logPass('409 Conflict guards verified for PAID and SHIPPING states (customer & admin)');

    // =========================================================================
    // 4. AI CHAT 7-DAY UNPINNED GUEST CLEANUP VS PINNED & USER RETENTION + PIN/DELETE
    // =========================================================================
    logStep('4. AI Chat 7-Day Unpinned Guest Cleanup, Pinned Guest & User Retention, Admin Pin & Delete');

    async function insertSyntheticChat({ sessionId, userId = null, isPinned = false, daysOld = 0, label }) {
      const cRes = await db.query(`
        INSERT INTO chat_conversations (session_id, user_id, customer_name, status, is_pinned, pinned_at, created_at, updated_at)
        VALUES (
          @sid, @uid, @cname, 'bot_active', @isPinned,
          CASE WHEN @isPinned THEN NOW() ELSE NULL END,
          NOW() - (@daysOld::int * INTERVAL '1 day'),
          NOW() - (@daysOld::int * INTERVAL '1 day')
        )
        RETURNING id
      `, { sid: sessionId, uid: userId, cname: label, isPinned, daysOld });
      const cid = Number(cRes.recordset[0].id);
      state.createdConvIds.push(cid);
      await db.query(`
        INSERT INTO chat_messages (conversation_id, sender_type, sender_name, message, created_at)
        VALUES (@cid, 'user', @cname, @msg, NOW() - (@daysOld::int * INTERVAL '1 day'))
      `, { cid, cname: label, msg: `Synthetic message for ${label}`, daysOld });
      return cid;
    }

    const oldUnpinnedGuestId = await insertSyntheticChat({
      sessionId: `e2e_guest_old_unpinned_${ts}`,
      userId: null,
      isPinned: false,
      daysOld: 8,
      label: 'E2E Guest 8d Unpinned'
    });
    const oldPinnedGuestId = await insertSyntheticChat({
      sessionId: `e2e_guest_old_pinned_${ts}`,
      userId: null,
      isPinned: true,
      daysOld: 8,
      label: 'E2E Guest 8d Pinned'
    });
    const oldLoggedUserId = await insertSyntheticChat({
      sessionId: `e2e_user_old_${ts}`,
      userId: custA.userId,
      isPinned: false,
      daysOld: 10,
      label: 'E2E User 10d Permanent'
    });
    const freshGuestId = await insertSyntheticChat({
      sessionId: `e2e_guest_fresh_${ts}`,
      userId: null,
      isPinned: false,
      daysOld: 1,
      label: 'E2E Guest 1d Fresh'
    });

    // Trigger GET /api/chat/admin/conversations (runs lazy 7-day prune on first hit)
    const chatListRes = await apiReq(baseUrl, 'GET', '/api/chat/admin/conversations', {
      token: adminUser.token
    });
    assert.strictEqual(chatListRes.status, 200, `GET admin conversations failed: ${JSON.stringify(chatListRes.body)}`);

    const chatCheck = await db.query(`
      SELECT id, is_pinned
      FROM chat_conversations
      WHERE id = ANY(@ids::int[])
    `, { ids: [oldUnpinnedGuestId, oldPinnedGuestId, oldLoggedUserId, freshGuestId] });
    const survivingMap = new Map(chatCheck.recordset.map(r => [Number(r.id), r]));

    assert.ok(!survivingMap.has(oldUnpinnedGuestId), '8-day unpinned guest chat MUST be auto-deleted');
    assert.ok(survivingMap.has(oldPinnedGuestId), '8-day PINNED guest chat MUST be preserved');
    assert.ok(survivingMap.has(oldLoggedUserId), '10-day logged-in user chat MUST be preserved');
    assert.ok(survivingMap.has(freshGuestId), '1-day unpinned guest chat MUST be preserved');
    logPass('7-day cleanup verified: unpinned 8d guest deleted; pinned 8d guest, 10d user, and 1d guest preserved');

    // Admin Pin toggle on freshGuestId
    const pinTrueRes = await apiReq(baseUrl, 'PATCH', `/api/chat/admin/conversations/${freshGuestId}/pin`, {
      token: adminUser.token,
      body: { isPinned: true }
    });
    assert.strictEqual(pinTrueRes.status, 200, `Pin toggle true failed: ${JSON.stringify(pinTrueRes.body)}`);
    assert.strictEqual(Boolean(pinTrueRes.body.data?.is_pinned ?? pinTrueRes.body.data?.isPinned), true);

    const pinFalseRes = await apiReq(baseUrl, 'PATCH', `/api/chat/admin/conversations/${freshGuestId}/pin`, {
      token: adminUser.token,
      body: { isPinned: false }
    });
    assert.strictEqual(pinFalseRes.status, 200);
    assert.strictEqual(Boolean(pinFalseRes.body.data?.is_pinned ?? pinFalseRes.body.data?.isPinned), false);
    logPass('Admin Pin toggle (PATCH /api/chat/admin/conversations/:id/pin) verified');

    // Admin Delete for both guest & user conversations
    for (const delId of [oldPinnedGuestId, oldLoggedUserId, freshGuestId]) {
      const delRes = await apiReq(baseUrl, 'DELETE', `/api/chat/admin/conversations/${delId}`, {
        token: adminUser.token
      });
      assert.strictEqual(delRes.status, 200, `DELETE chat ${delId} failed: ${JSON.stringify(delRes.body)}`);
    }
    const afterDelCheck = await db.query(
      'SELECT id FROM chat_conversations WHERE id = ANY(@ids::int[])',
      { ids: [oldPinnedGuestId, oldLoggedUserId, freshGuestId] }
    );
    assert.strictEqual(afterDelCheck.recordset.length, 0, 'Deleted conversations must be removed from DB');
    logPass('Admin Delete conversation verified for both guest and user chats');

    // =========================================================================
    // 5. MULTI-DEVICE CUSTOMER & ADMIN NOTIFICATIONS + /api/auth/sync-state
    // =========================================================================
    logStep('5. Multi-Device Customer & Admin DB Notifications + Cart Sync');

    // Create fresh order for notification tests (triggers ORDER_CREATED for customer & admin)
    const ordNotifRes = await apiReq(baseUrl, 'POST', '/api/orders', {
      token: custA.token,
      body: {
        fullName: 'Đỗ Quốc Thịnh TestA',
        phone: '0981903401',
        email: custA.user.Email,
        address: 'Số 1 Đường A, P. B, TP. Biên Hòa',
        shippingMethod: 'BOX_SAVER',
        paymentMethod: 'BANK_TRANSFER',
        items: [{ productId: preOrderPid, quantity: 1, packType: 'box' }]
      }
    });
    assert.strictEqual(ordNotifRes.status, 201);
    const notifOrder = ordNotifRes.body.data;
    const notifOrderId = Number(notifOrder.orderId || notifOrder.id);
    state.createdOrderIds.push(notifOrderId);

    // Check Customer notifications (Device B perspective)
    const custNotifRes = await apiReq(baseUrl, 'GET', '/api/notifications/customer', { token: custA.token });
    assert.strictEqual(custNotifRes.status, 200, `GET /api/notifications/customer failed: ${JSON.stringify(custNotifRes.body)}`);
    assert.ok(Number(custNotifRes.body.data?.unreadCount) >= 1, 'Customer unreadCount must be >= 1 after order creation');
    assert.ok(
      Number(custNotifRes.body.data?.unreadByOrderCode?.[notifOrder.orderCode] || 0) >= 1,
      `unreadByOrderCode must include ${notifOrder.orderCode}`
    );

    // Check /api/orders/my-orders unread counts
    const myOrdersRes = await apiReq(baseUrl, 'GET', '/api/orders/my-orders', { token: custA.token });
    assert.strictEqual(myOrdersRes.status, 200);
    assert.ok(Number(myOrdersRes.body.totalUnreadNotifications) >= 1, 'my-orders must include totalUnreadNotifications >= 1');
    const matchedMyOrder = (myOrdersRes.body.data || []).find(o => (o.orderCode || o.OrderCode) === notifOrder.orderCode);
    assert.ok(matchedMyOrder, 'my-orders must include newly created order');
    assert.ok(Number(matchedMyOrder.unreadNotificationCount) >= 1, 'Order object must include unreadNotificationCount >= 1');
    logPass('Customer notifications & /api/orders/my-orders unread counts verified');

    // Customer Device A marks notifications read -> Customer Device B sees 0 unread
    const markCustReadRes = await apiReq(baseUrl, 'POST', '/api/notifications/customer/read', {
      token: custA.token,
      body: { all: true }
    });
    assert.strictEqual(markCustReadRes.status, 200);
    assert.strictEqual(Number(markCustReadRes.body.data?.unreadCount), 0);

    const custNotifDeviceB = await apiReq(baseUrl, 'GET', '/api/notifications/customer', { token: custA.token });
    assert.strictEqual(Number(custNotifDeviceB.body.data?.unreadCount), 0, 'Device B must see unreadCount === 0 after Device A marks read');
    const myOrdersDeviceB = await apiReq(baseUrl, 'GET', '/api/orders/my-orders', { token: custA.token });
    assert.strictEqual(Number(myOrdersDeviceB.body.totalUnreadNotifications), 0, 'Device B my-orders must see totalUnreadNotifications === 0');
    logPass('Multi-device customer notification read sync verified (Device A read -> Device B 0 unread)');

    // Admin notifications feed
    const adminNotifRes = await apiReq(baseUrl, 'GET', '/api/admin/notifications', { token: adminUser.token });
    assert.strictEqual(adminNotifRes.status, 200, `GET /api/admin/notifications failed: ${JSON.stringify(adminNotifRes.body)}`);
    assert.ok(Number(adminNotifRes.body.data?.unreadCount) >= 1, 'Admin unreadCount must be >= 1');
    const hasOrderAlert = (adminNotifRes.body.data?.notifications || []).some(n => n.orderCode === notifOrder.orderCode);
    assert.ok(hasOrderAlert, `Admin notifications must include alert for ${notifOrder.orderCode}`);

    const markAdminRead = await apiReq(baseUrl, 'POST', '/api/admin/notifications/read', {
      token: adminUser.token,
      body: { all: true }
    });
    assert.strictEqual(markAdminRead.status, 200);
    assert.strictEqual(Number(markAdminRead.body.data?.unreadCount), 0);

    const adminNotifDeviceB = await apiReq(baseUrl, 'GET', '/api/admin/notifications', { token: adminUser.token });
    assert.strictEqual(Number(adminNotifDeviceB.body.data?.unreadCount), 0, 'Admin Device B must see unreadCount === 0');

    const delAdminNotifs = await apiReq(baseUrl, 'DELETE', '/api/admin/notifications', { token: adminUser.token });
    assert.strictEqual(delAdminNotifs.status, 200);
    const afterClearAdmin = await apiReq(baseUrl, 'GET', '/api/admin/notifications', { token: adminUser.token });
    assert.strictEqual((afterClearAdmin.body.data?.notifications || []).length, 0, 'DELETE /api/admin/notifications must clear feed');
    logPass('Admin DB notifications (GET, POST read, DELETE clear) verified');

    // /api/auth/sync-state cart persistence & selected flag + empty array authority
    const putSync1 = await apiReq(baseUrl, 'PUT', '/api/auth/sync-state', {
      token: custA.token,
      body: {
        cartData: [{ productId: inStockPid, packType: 'box', quantity: 2, selected: false }],
        wishlistData: [inStockPid, preOrderPid]
      }
    });
    assert.strictEqual(putSync1.status, 200);
    const getSyncB = await apiReq(baseUrl, 'GET', '/api/auth/sync-state', { token: custA.token });
    assert.strictEqual(getSyncB.status, 200);
    assert.strictEqual(getSyncB.body.data?.cartData?.length, 1);
    assert.strictEqual(getSyncB.body.data?.cartData?.[0]?.selected, false, 'selected=false must persist across sync-state');
    assert.strictEqual(getSyncB.body.data?.cartData?.[0]?.quantity, 2);
    assert.ok(getSyncB.body.data?.stateUpdatedAt, 'stateUpdatedAt must be returned');

    const putSyncEmpty = await apiReq(baseUrl, 'PUT', '/api/auth/sync-state', {
      token: custA.token,
      body: { cartData: [] }
    });
    assert.strictEqual(putSyncEmpty.status, 200);
    const getSyncEmpty = await apiReq(baseUrl, 'GET', '/api/auth/sync-state', { token: custA.token });
    assert.strictEqual(getSyncEmpty.body.data?.cartData?.length, 0, 'Cleared cart [] must stay empty on cloud');
    logPass('/api/auth/sync-state multi-device cart & wishlist persistence verified');

    // =========================================================================
    // 6. ADMIN DASHBOARD KPIs & CHART SERIES (7d, 30d, 12m)
    // =========================================================================
    logStep('6. Admin Dashboard KPIs & chartSeries (7d, 30d, 12m)');
    const expectedLengths = { '7d': 7, '30d': 30, '12m': 12 };
    for (const [period, expectedLen] of Object.entries(expectedLengths)) {
      const dashRes = await apiReq(baseUrl, 'GET', `/api/admin/dashboard?period=${period}`, {
        token: adminUser.token
      });
      assert.strictEqual(dashRes.status, 200, `Dashboard period=${period} failed: ${JSON.stringify(dashRes.body)}`);
      const d = dashRes.body.data;
      assert.ok(d && d.stats, 'stats must exist');
      for (const kpiKey of ['totalRevenue', 'pendingOrders', 'totalCustomers', 'completionRate']) {
        assert.strictEqual(typeof d.stats[kpiKey], 'number', `stats.${kpiKey} must be a number`);
      }
      assert.ok(d.stats.completionRate >= 0 && d.stats.completionRate <= 100, 'completionRate must be 0..100');
      assert.ok(Array.isArray(d.recentOrders), 'recentOrders must be an array');
      assert.ok(d.chartSeries, `chartSeries must exist for period=${period}`);
      assert.strictEqual(d.chartSeries.labels.length, expectedLen, `chartSeries.labels length for ${period} must be ${expectedLen}`);
      assert.strictEqual(d.chartSeries.revenue.length, expectedLen, `chartSeries.revenue length for ${period} must be ${expectedLen}`);
      assert.strictEqual(d.chartSeries.orders.length, expectedLen, `chartSeries.orders length for ${period} must be ${expectedLen}`);
    }
    logPass('Admin Dashboard KPIs & chartSeries (7d/30d/12m) verified');

    // =========================================================================
    // 7. VIP SPEND EXCLUDING SHIPPING FEE + BOUNDARY & VIP4/VIP5 CAP CHECKS (R4)
    // =========================================================================
    logStep('7. VIP Spend Excluding ShippingFee, Exact Threshold Boundaries & VIP4/VIP5 Caps');

    const vipUser = await insertSyntheticUser({
      fullName: 'VIP E2E Tester',
      email: `e2e_vip_${ts}@gmail.com`,
      phone: '0981903477',
      role: 'customer'
    });
    const vipProd300k = await insertSyntheticProduct({
      sku: `E2EV3${String(ts).slice(-5)}`,
      name: `E2E VIP 300k Model (${ts})`,
      price: 300000,
      status: 'in_stock',
      stockBox: 30,
      depositPercent: 0
    });
    const vipProd700k = await insertSyntheticProduct({
      sku: `E2EV7${String(ts).slice(-5)}`,
      name: `E2E VIP 700k Model (${ts})`,
      price: 700000,
      status: 'in_stock',
      stockBox: 10,
      depositPercent: 0
    });

    // Place 1 order: 300,000đ car + 11,000đ SPX ship = 311,000đ total -> VIP spend must increase by 300,000đ ONLY
    const vipOrd1Res = await apiReq(baseUrl, 'POST', '/api/orders', {
      token: vipUser.token,
      body: {
        fullName: 'VIP E2E Tester',
        phone: '0981903477',
        email: vipUser.user.Email,
        address: '10 Đường A, P. B, TP. Biên Hòa, Đồng Nai',
        shippingMethod: 'SPX',
        paymentMethod: 'BANK_TRANSFER',
        items: [{ productId: vipProd300k, quantity: 1, packType: 'box' }]
      }
    });
    assert.strictEqual(vipOrd1Res.status, 201);
    const vipOrd1 = vipOrd1Res.body.data;
    const vipOrd1Id = Number(vipOrd1.orderId || vipOrd1.id);
    state.createdOrderIds.push(vipOrd1Id);
    assert.strictEqual(Number(vipOrd1.shippingFee), 11000);
    assert.strictEqual(Number(vipOrd1.total), 311000);

    async function markOrderDelivered(orderId) {
      const cRes = await apiReq(baseUrl, 'PUT', `/api/admin/orders/${orderId}/status`, {
        token: adminUser.token,
        body: { status: 'CONFIRMED' }
      });
      assert.strictEqual(cRes.status, 200, `CONFIRMED transition failed for order ${orderId}`);
      const dRes = await apiReq(baseUrl, 'PUT', `/api/admin/orders/${orderId}/status`, {
        token: adminUser.token,
        body: { status: 'DELIVERED' }
      });
      assert.strictEqual(dRes.status, 200, `DELIVERED transition failed for order ${orderId}`);
    }

    await markOrderDelivered(vipOrd1Id);

    const meAfter300 = await apiReq(baseUrl, 'GET', '/api/auth/me', { token: vipUser.token });
    assert.strictEqual(meAfter300.status, 200);
    assert.strictEqual(Number(meAfter300.body.data?.totalSpent ?? meAfter300.body.user?.totalSpent), 300000, 'VIP totalSpent must be 300,000 (excluding 11k shippingFee)');
    assert.strictEqual(Number(meAfter300.body.data?.vipLevel ?? meAfter300.body.user?.vipLevel), 2, '300,000 must be VIP 2');

    const adminUserOrders300 = await apiReq(baseUrl, 'GET', `/api/admin/users/${vipUser.userId}/orders`, { token: adminUser.token });
    assert.strictEqual(adminUserOrders300.status, 200);
    assert.strictEqual(Number(adminUserOrders300.body.data?.stats?.totalSpent), 300000, 'Admin user orders stats.totalSpent must exclude shippingFee');

    // Push delivered goods spend to exact 1,000,000đ boundary (+700,000 + 11,000 ship)
    const vipOrd2Res = await apiReq(baseUrl, 'POST', '/api/orders', {
      token: vipUser.token,
      body: {
        fullName: 'VIP E2E Tester',
        phone: '0981903477',
        email: vipUser.user.Email,
        address: '10 Đường A, P. B, TP. Biên Hòa, Đồng Nai',
        shippingMethod: 'SPX',
        paymentMethod: 'BANK_TRANSFER',
        items: [{ productId: vipProd700k, quantity: 1, packType: 'box' }]
      }
    });
    assert.strictEqual(vipOrd2Res.status, 201);
    const vipOrd2Id = Number(vipOrd2Res.body.data.orderId || vipOrd2Res.body.data.id);
    state.createdOrderIds.push(vipOrd2Id);
    await markOrderDelivered(vipOrd2Id);

    const meAt1M = await apiReq(baseUrl, 'GET', '/api/auth/me', { token: vipUser.token });
    assert.strictEqual(Number(meAt1M.body.data?.totalSpent ?? meAt1M.body.user?.totalSpent), 1000000);
    assert.strictEqual(Number(meAt1M.body.data?.vipLevel ?? meAt1M.body.user?.vipLevel), 3, 'Exact 1,000,000 must stay VIP 3 (requires > 1,000,000 for VIP 4)');

    // At 1,000,000 (VIP 3), COD MUST be rejected (400)
    const codDeniedAt1M = await apiReq(baseUrl, 'POST', '/api/orders', {
      token: vipUser.token,
      body: {
        fullName: 'VIP E2E Tester',
        phone: '0981903477',
        email: vipUser.user.Email,
        address: '10 Đường A, P. B, TP. Biên Hòa, Đồng Nai',
        shippingMethod: 'SPX',
        paymentMethod: 'COD',
        items: [{ productId: vipProd300k, quantity: 1, packType: 'box' }]
      }
    });
    assert.strictEqual(codDeniedAt1M.status, 400, 'COD must remain locked at exact 1,000,000 spend (VIP 3)');

    // Push delivered goods spend > 1,000,000 (1,000,000 + 300,000 = 1,300,000) -> VIP 4 unlocked!
    const vipOrd3Res = await apiReq(baseUrl, 'POST', '/api/orders', {
      token: vipUser.token,
      body: {
        fullName: 'VIP E2E Tester',
        phone: '0981903477',
        email: vipUser.user.Email,
        address: '10 Đường A, P. B, TP. Biên Hòa, Đồng Nai',
        shippingMethod: 'SPX',
        paymentMethod: 'BANK_TRANSFER',
        items: [{ productId: vipProd300k, quantity: 1, packType: 'box' }]
      }
    });
    assert.strictEqual(vipOrd3Res.status, 201);
    const vipOrd3Id = Number(vipOrd3Res.body.data.orderId || vipOrd3Res.body.data.id);
    state.createdOrderIds.push(vipOrd3Id);
    await markOrderDelivered(vipOrd3Id);

    const meAt1M3 = await apiReq(baseUrl, 'GET', '/api/auth/me', { token: vipUser.token });
    assert.strictEqual(Number(meAt1M3.body.data?.totalSpent ?? meAt1M3.body.user?.totalSpent), 1300000);
    assert.strictEqual(Number(meAt1M3.body.data?.vipLevel ?? meAt1M3.body.user?.vipLevel), 4, '1,300,000 must be VIP 4');

    // Verify COD is now unlocked (201) AND VIP4 coupon maxDiscount cap = 150,000
    const codAllowedAtVip4 = await apiReq(baseUrl, 'POST', '/api/orders', {
      token: vipUser.token,
      body: {
        fullName: 'VIP E2E Tester',
        phone: '0981903477',
        email: vipUser.user.Email,
        address: '10 Đường A, P. B, TP. Biên Hòa, Đồng Nai',
        shippingMethod: 'SPX',
        paymentMethod: 'COD',
        items: [{ productId: vipProd300k, quantity: 1, packType: 'box' }]
      }
    });
    assert.strictEqual(codAllowedAtVip4.status, 201, 'COD must be unlocked at VIP 4 (> 1,000,000)');
    state.createdOrderIds.push(Number(codAllowedAtVip4.body.data.orderId || codAllowedAtVip4.body.data.id));

    const vip4CapRes = await apiReq(baseUrl, 'POST', '/api/coupons/validate', {
      token: vipUser.token,
      body: { code: 'VIP4', subtotal: 5000000, user: { userId: vipUser.userId, email: vipUser.user.Email, phone: '0981903477' } }
    });
    assert.strictEqual(vip4CapRes.status, 200);
    assert.strictEqual(Number(vip4CapRes.body.data?.discount), 150000, 'VIP4 7% discount on 5,000,000 must cap at 150,000');

    // Push delivered goods spend > 5,000,000 (add 13 x 300k = 3,900,000 -> total 5,200,000) -> VIP 5 & 300k cap
    const vipOrd4Res = await apiReq(baseUrl, 'POST', '/api/orders', {
      token: vipUser.token,
      body: {
        fullName: 'VIP E2E Tester',
        phone: '0981903477',
        email: vipUser.user.Email,
        address: '10 Đường A, P. B, TP. Biên Hòa, Đồng Nai',
        shippingMethod: 'SPX',
        paymentMethod: 'BANK_TRANSFER',
        items: [{ productId: vipProd300k, quantity: 13, packType: 'box' }]
      }
    });
    assert.strictEqual(vipOrd4Res.status, 201);
    const vipOrd4Id = Number(vipOrd4Res.body.data.orderId || vipOrd4Res.body.data.id);
    state.createdOrderIds.push(vipOrd4Id);
    await markOrderDelivered(vipOrd4Id);

    const meAtVip5 = await apiReq(baseUrl, 'GET', '/api/auth/me', { token: vipUser.token });
    assert.strictEqual(Number(meAtVip5.body.data?.totalSpent ?? meAtVip5.body.user?.totalSpent), 5200000);
    assert.strictEqual(Number(meAtVip5.body.data?.vipLevel ?? meAtVip5.body.user?.vipLevel), 5, '5,200,000 must be VIP 5');

    const vip5CapRes = await apiReq(baseUrl, 'POST', '/api/coupons/validate', {
      token: vipUser.token,
      body: { code: 'VIP5', subtotal: 5000000, user: { userId: vipUser.userId, email: vipUser.user.Email, phone: '0981903477' } }
    });
    assert.strictEqual(vip5CapRes.status, 200);
    assert.strictEqual(Number(vip5CapRes.body.data?.discount), 300000, 'VIP5 10% discount on 5,000,000 must cap at 300,000');
    logPass('VIP spend formula (excludes shippingFee), 1M boundary, COD gate, and VIP4 (150k) / VIP5 (300k) caps verified');

    // =========================================================================
    // 8. STATIC VN ADDRESS DATA & STRUCTURED ADDRESS ROUND-TRIP (R2 & R3)
    // =========================================================================
    logStep('8. Static VN Address Datasets (/data/*.json) & Structured Address Round-Trip');

    const oldAddrRes = await apiReq(baseUrl, 'GET', '/data/vn-address-old.json');
    assert.strictEqual(oldAddrRes.status, 200);
    assert.ok(Array.isArray(oldAddrRes.body) && oldAddrRes.body.length === 63, 'vn-address-old.json must have 63 provinces');

    const newAddrRes = await apiReq(baseUrl, 'GET', '/data/vn-address-new.json');
    assert.strictEqual(newAddrRes.status, 200);
    assert.ok(Array.isArray(newAddrRes.body) && newAddrRes.body.length === 34, 'vn-address-new.json must have 34 provinces');
    const totalNewWards = newAddrRes.body.reduce((sum, p) => sum + (Array.isArray(p.wards) ? p.wards.length : 0), 0);
    assert.ok(totalNewWards >= 3000, `vn-address-new.json wards must be >= 3000, got ${totalNewWards}`);

    const missingDataRes = await apiReq(baseUrl, 'GET', '/data/nonexistent-test.json');
    assert.strictEqual(missingDataRes.status, 404, 'Missing /data/* must return 404 JSON, not 200 HTML');

    const verbatimStreet = '38/2 Võ Thị Sáu, Khu phố 2, Phường Cũ Test';
    const profNewRes = await apiReq(baseUrl, 'PUT', '/api/auth/profile', {
      token: custA.token,
      body: {
        fullName: 'Đỗ Quốc Thịnh TestA',
        phone: '0981903401',
        addressType: 'new',
        provinceCode: '75',
        provinceName: 'Tỉnh Đồng Nai',
        wardCode: '26001',
        wardName: 'Phường Trấn Biên',
        streetDetail: verbatimStreet,
        address: `${verbatimStreet}, Phường Trấn Biên, Tỉnh Đồng Nai`
      }
    });
    assert.strictEqual(profNewRes.status, 200);
    const profMe = await apiReq(baseUrl, 'GET', '/api/auth/me', { token: custA.token });
    const meUser = profMe.body.data || profMe.body.user;
    assert.strictEqual(meUser.addressType, 'new');
    assert.strictEqual(meUser.districtCode, null, 'New 2-level address must clear districtCode');
    assert.strictEqual(meUser.streetDetail, verbatimStreet, 'streetDetail must be preserved 100% verbatim');

    // Order with OLD address + case-insensitive filter & toggle
    const oldOrdRes = await apiReq(baseUrl, 'POST', '/api/orders', {
      token: custA.token,
      body: {
        fullName: 'Đỗ Quốc Thịnh TestA',
        phone: '0981903401',
        email: custA.user.Email,
        addressType: 'OLD',
        provinceCode: '75',
        provinceName: 'Tỉnh Đồng Nai',
        districtCode: '731',
        districtName: 'Thành phố Biên Hòa',
        wardCode: '26005',
        wardName: 'Phường Quyết Thắng',
        streetDetail: verbatimStreet,
        address: `${verbatimStreet}, Phường Quyết Thắng, Thành phố Biên Hòa, Tỉnh Đồng Nai`,
        shippingMethod: 'SPX',
        paymentMethod: 'BANK_TRANSFER',
        items: [{ productId: vipProd300k, quantity: 1, packType: 'box' }]
      }
    });
    assert.strictEqual(oldOrdRes.status, 201);
    const oldOrd = oldOrdRes.body.data;
    const oldOrdId = Number(oldOrd.orderId || oldOrd.id);
    state.createdOrderIds.push(oldOrdId);
    assert.strictEqual(oldOrd.addressType, 'old', 'Orders.addressType must normalize OLD -> old');
    assert.strictEqual(oldOrd.districtName, 'Thành phố Biên Hòa');
    assert.strictEqual(oldOrd.streetDetail, verbatimStreet);

    const filterOldRes = await apiReq(baseUrl, 'GET', '/api/admin/orders?addressType=OLD&limit=50', { token: adminUser.token });
    assert.strictEqual(filterOldRes.status, 200);
    assert.ok((filterOldRes.body.data || []).some(o => Number(o.id) === oldOrdId), 'Admin addressType=OLD filter must include old order');

    const toggleToNewRes = await apiReq(baseUrl, 'PUT', `/api/admin/orders/${oldOrdId}/address-type`, {
      token: adminUser.token,
      body: { addressType: 'NEW' }
    });
    assert.strictEqual(toggleToNewRes.status, 200);
    assert.strictEqual(toggleToNewRes.body.data?.addressType, 'new');
    logPass('VN address static files, verbatim streetDetail, structured Order/Profile round-trip & Admin addressType filter verified');

    // =========================================================================
    // 9. HOMEPAGE DISPLAY ORDER API & OMITTED-ITEM APPEND (R5)
    // =========================================================================
    logStep('9. Homepage Display Order API (PUT /api/admin/products/display-order) & Omitted-Item Append');

    const reorderRes = await apiReq(baseUrl, 'PUT', '/api/admin/products/display-order', {
      token: adminUser.token,
      body: { orderedIds: [vipProd700k, vipProd300k] }
    });
    assert.strictEqual(reorderRes.status, 200, `display-order failed: ${JSON.stringify(reorderRes.body)}`);
    const reorderedItems = reorderRes.body.data?.items || [];
    assert.ok(reorderedItems.length >= 2, 'Updated items must be returned');
    const slot700 = reorderedItems.find(it => Number(it.productId) === vipProd700k);
    const slot300 = reorderedItems.find(it => Number(it.productId) === vipProd300k);
    assert.strictEqual(slot700?.displayOrder, 1);
    assert.strictEqual(slot300?.displayOrder, 2);

    // Ensure zero duplicate or null display_order across ALL products
    const allOrderSlots = reorderedItems.map(it => it.displayOrder);
    assert.strictEqual(new Set(allOrderSlots).size, allOrderSlots.length, 'All display_order slots must be unique (no duplicates)');
    assert.ok(allOrderSlots.every(n => Number.isInteger(n) && n >= 1), 'No NULL or <1 display_order slots allowed');

    const publicProdRes = await apiReq(baseUrl, 'GET', '/api/products?sort=display_order&page=1&limit=8');
    assert.strictEqual(publicProdRes.status, 200);
    const pubItems = publicProdRes.body.data || [];
    assert.strictEqual(Number(pubItems[0]?.id ?? pubItems[0]?.ProductId), vipProd700k, 'Storefront default/display_order page 1 slot 1 must match display_order=1');
    assert.strictEqual(Number(pubItems[1]?.id ?? pubItems[1]?.ProductId), vipProd300k, 'Storefront default/display_order page 1 slot 2 must match display_order=2');

    const adminAllRes = await apiReq(baseUrl, 'GET', '/api/admin/products?adminAll=true&sort=display_order', { token: adminUser.token });
    assert.strictEqual(adminAllRes.status, 200);
    assert.ok(Array.isArray(adminAllRes.body.data) && adminAllRes.body.data.length >= 2);
    logPass('PUT /api/admin/products/display-order, deterministic omitted append & Storefront sort=display_order verified');

    // =========================================================================
    // 10. SMART AI CHATBOX (R6): BOTH ROUTES, CARDS, BUDGET, & GUEST PII GUARD
    // =========================================================================
    logStep('10. Smart AI Chatbox (/api/chat & /api/chat/message), Cards, Budget & Guest PII Leak Guard');

    const guestSid = `e2e_chat_r6_${ts}`;
    const chatRes1 = await apiReq(baseUrl, 'POST', '/api/chat', {
      body: {
        sessionId: guestSid,
        message: 'so sánh xe vip và mẫu MGT999999 không tồn tại'
      }
    });
    assert.strictEqual(chatRes1.status, 200);
    const d1 = chatRes1.body.data;
    if (d1?.conversationId) state.createdConvIds.push(Number(d1.conversationId));
    assert.ok(Array.isArray(d1.recommended_products) && d1.recommended_products.length <= 4, 'recommended_products must be array with <= 4 items');
    assert.ok(Array.isArray(d1.suggested_replies) && d1.suggested_replies.length >= 2 && d1.suggested_replies.length <= 3, 'suggested_replies must have 2-3 chips');
    assert.ok(/chưa có|không tìm thấy|chưa kinh doanh|MGT999999/i.test(d1.reply || ''), 'Missing SKU MGT999999 must be honestly reported without hallucination');

    // Test /api/chat/message alias + budget advisor
    const chatRes2 = await apiReq(baseUrl, 'POST', '/api/chat/message', {
      body: {
        sessionId: guestSid,
        message: 'tầm 700k mua 2 xe'
      }
    });
    assert.strictEqual(chatRes2.status, 200);
    const d2 = chatRes2.body.data;
    assert.ok(Array.isArray(d2.recommended_products) && d2.recommended_products.length <= 4);
    assert.ok(Array.isArray(d2.suggested_replies) && d2.suggested_replies.length >= 2 && d2.suggested_replies.length <= 3);

    // Guest PII Leak Guard: Guest sends vipUser.email in body and asks for vipOrd1.orderCode -> MUST NOT leak PII!
    const guestLeakAttempt = await apiReq(baseUrl, 'POST', '/api/chat', {
      body: {
        sessionId: `e2e_chat_leak_${ts}`,
        customerEmail: vipUser.user.Email,
        customerPhone: '0981903477',
        message: `kiểm tra đơn ${vipOrd1.orderCode} và hạng vip của tôi`
      }
    });
    assert.strictEqual(guestLeakAttempt.status, 200);
    const leakData = guestLeakAttempt.body.data;
    if (leakData?.conversationId) state.createdConvIds.push(Number(leakData.conversationId));
    assert.ok(!String(leakData.reply || '').includes('VIP E2E Tester'), 'Guest must NEVER receive authenticated user name');
    assert.ok(!String(leakData.reply || '').includes('0981903477'), 'Guest must NEVER receive user phone');
    assert.ok(/đăng nhập/i.test(leakData.reply || ''), 'Guest querying personal orders/VIP must be asked to log in');

    // Authenticated user asks about own orders & VIP
    const authOrderChatRes = await apiReq(baseUrl, 'POST', '/api/chat/message', {
      token: vipUser.token,
      body: {
        sessionId: `e2e_chat_auth_ord_${ts}`,
        message: 'đơn hàng của tôi hiện tại'
      }
    });
    assert.strictEqual(authOrderChatRes.status, 200);
    const authOrderData = authOrderChatRes.body.data;
    if (authOrderData?.conversationId) state.createdConvIds.push(Number(authOrderData.conversationId));
    assert.ok(String(authOrderData.reply || '').includes('VIP E2E Tester') || String(authOrderData.reply || '').includes('MGT-'), 'Authenticated user must see own synced orders');

    const authVipChatRes = await apiReq(baseUrl, 'POST', '/api/chat/message', {
      token: vipUser.token,
      body: {
        sessionId: `e2e_chat_auth_vip_${ts}`,
        message: 'hạng vip hiện tại của tôi'
      }
    });
    assert.strictEqual(authVipChatRes.status, 200);
    const authData = authVipChatRes.body.data;
    if (authData?.conversationId) state.createdConvIds.push(Number(authData.conversationId));
    assert.ok(/Hạng hiện tại.*VIP\s*5/i.test(authData.reply || ''), 'Authenticated VIP 5 user must receive accurate personal VIP 5 status');
    assert.ok(/5[.,]200[.,]000/.test(authData.reply || ''), 'Authenticated VIP 5 user must see accurate 5,200,000 goods-only spend');
    logPass('AI Chatbox (/api/chat & /api/chat/message), recommended_products, suggested_replies, anti-hallucination & Guest PII guard verified');

    // =========================================================================
    // 11. REGISTRATION WITHOUT ADDRESS -> isProfileIncomplete: true
    // =========================================================================
    logStep('11. Auth Registration Without Address -> isProfileIncomplete: true');
    const regNoAddrRes = await apiReq(baseUrl, 'POST', '/api/auth/register', {
      body: {
        fullName: 'Khách Mới Chưa Địa Chỉ',
        email: `e2e_noaddr_${ts}@gmail.com`,
        phone: `0989${String(ts).slice(-6)}`,
        password: 'TestReg@2026!'
      }
    });
    assert.strictEqual(regNoAddrRes.status, 201, `Register without address must return 201: ${JSON.stringify(regNoAddrRes.body)}`);
    const regUser = regNoAddrRes.body.user || regNoAddrRes.body.data;
    assert.ok(regUser && Number(regUser.userId || regUser.id) > 0, 'Registered user id must be returned');
    state.createdUserIds.push(Number(regUser.userId || regUser.id));
    assert.strictEqual(regUser.isProfileIncomplete, true, 'Newly registered user without address must have isProfileIncomplete === true');
    assert.strictEqual(regUser.address, '', 'Newly registered user without address must have address === ""');
    assert.strictEqual(regUser.streetDetail, '', 'Newly registered user without address must have streetDetail === ""');
    const regMeRes = await apiReq(baseUrl, 'GET', '/api/auth/me', { token: regNoAddrRes.body.token });
    assert.strictEqual(regMeRes.status, 200);
    const regMeUser = regMeRes.body.user || regMeRes.body.data;
    assert.strictEqual(regMeUser.isProfileIncomplete, true, '/api/auth/me must keep isProfileIncomplete === true until address is saved');
    logPass('Registration without address returned 201 with isProfileIncomplete: true, address: "", streetDetail: ""');

    console.log('\n========================================================================');
    console.log('🎉 ALL E2E API & DB ACCEPTANCE TESTS PASSED SUCCESSFULLY!');
    console.log('========================================================================');
  } finally {
    // =========================================================================
    // STRICT CLEANUP OF ALL SYNTHETIC TEST DATA
    // =========================================================================
    logStep('Cleanup: Removing all synthetic test records from PostgreSQL');
    try {
      if (state.createdOrderIds.length > 0) {
        await db.query('DELETE FROM coupon_usages WHERE order_id = ANY(@oids::int[])', { oids: state.createdOrderIds }).catch(() => {});
        await db.query('DELETE FROM notifications WHERE order_id = ANY(@oids::int[])', { oids: state.createdOrderIds });
        await db.query('DELETE FROM OrderStatusHistory WHERE OrderId = ANY(@oids::int[])', { oids: state.createdOrderIds });
        await db.query('DELETE FROM OrderItems WHERE OrderId = ANY(@oids::int[])', { oids: state.createdOrderIds });
        await db.query('DELETE FROM Orders WHERE OrderId = ANY(@oids::int[])', { oids: state.createdOrderIds });
      }
      if (state.createdUserIds.length > 0) {
        await db.query('DELETE FROM notifications WHERE user_id = ANY(@uids::int[])', { uids: state.createdUserIds });
        await db.query('DELETE FROM chat_messages WHERE conversation_id IN (SELECT id FROM chat_conversations WHERE user_id = ANY(@uids::int[]))', { uids: state.createdUserIds });
        await db.query('DELETE FROM chat_conversations WHERE user_id = ANY(@uids::int[])', { uids: state.createdUserIds });
      }
      if (state.createdConvIds.length > 0) {
        await db.query('DELETE FROM chat_messages WHERE conversation_id = ANY(@cids::int[])', { cids: state.createdConvIds });
        await db.query('DELETE FROM chat_conversations WHERE id = ANY(@cids::int[])', { cids: state.createdConvIds });
      }
      if (state.createdProductIds.length > 0) {
        await db.query('DELETE FROM Products WHERE ProductId = ANY(@pids::int[])', { pids: state.createdProductIds });
      }
      if (Array.isArray(state.restoredProductDisplayOrders) && state.restoredProductDisplayOrders.length > 0) {
        const pids = state.restoredProductDisplayOrders.map(x => x.id);
        const ords = state.restoredProductDisplayOrders.map(x => x.displayOrder);
        await db.query(`
          UPDATE Products AS p
          SET display_order = u.ord
          FROM UNNEST(@pids::int[], @ords::int[]) AS u(pid, ord)
          WHERE p.ProductId = u.pid
        `, { pids, ords });
      }
      if (state.createdUserIds.length > 0) {
        await db.query('DELETE FROM Users WHERE UserId = ANY(@uids::int[])', { uids: state.createdUserIds });
      }
      if (state.backedUpAdminNotifs) {
        await db.query(`DELETE FROM notifications WHERE audience = 'admin'`);
        for (const row of state.restoredAdminNotifs) {
          await db.query(`
            INSERT INTO notifications (audience, user_id, order_id, order_code, event_type, title, message, title_en, message_en, metadata, is_read, read_at, created_at)
            VALUES (@audience, @user_id, @order_id, @order_code, @event_type, @title, @message, @title_en, @message_en, CAST(@metadata AS JSONB), @is_read, @read_at, @created_at)
          `, {
            audience: row.audience || 'admin',
            user_id: row.user_id ?? null,
            order_id: row.order_id ?? null,
            order_code: row.order_code ?? null,
            event_type: row.event_type || 'ORDER_CREATED',
            title: row.title || '',
            message: row.message || '',
            title_en: row.title_en ?? null,
            message_en: row.message_en ?? null,
            metadata: JSON.stringify(row.metadata || {}),
            is_read: Boolean(row.is_read),
            read_at: row.read_at ?? null,
            created_at: row.created_at || new Date()
          });
        }
      }
      logPass('All synthetic test records cleaned up and pre-existing admin notifications restored');
    } catch (cleanErr) {
      console.error('⚠️ Cleanup warning:', cleanErr.message);
    }

    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    try {
      await db.getPool().end();
    } catch (_) {}
  }
}

runTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('\n❌ TEST SUITE FAILED:', err);
    process.exit(1);
  });
