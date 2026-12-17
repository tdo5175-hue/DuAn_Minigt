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
const fs = require('fs');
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
    '007_address_vip_display_order.js',
    '009_super_admin_pin_audit.js',
    '010_ads_themes_cms_product_meta.js',
    '011_loyalty_tracking_user_prefs.js'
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
    createdCouponIds: [],
    createdAdIds: [],
    restoredAppearance: null,
    preTestMaxAuditId: null,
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

    // Verify Migration 009 schema, Super Admin seeds, Dinh Nam avatar & ?v=20261210_02 cache-busters
    const auditTblRes = await db.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = 'admin_audit_logs'
    `);
    assert.strictEqual(auditTblRes.recordset.length, 1, 'Table `admin_audit_logs` must exist after migration 009');

    const u009ColsRes = await db.query(`
      SELECT column_name FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'users'
        AND column_name IN ('is_super_admin', 'admin_pin_hash', 'pin_failed_attempts', 'pin_locked_until', 'admin_notes')
    `);
    const u009Cols = new Set(u009ColsRes.recordset.map(r => r.column_name));
    for (const c of ['is_super_admin', 'admin_pin_hash', 'pin_failed_attempts', 'pin_locked_until', 'admin_notes']) {
      assert.ok(u009Cols.has(c), `users.${c} must exist after migration 009`);
    }

    const saDbRes = await db.query(`
      SELECT UserId, FullName, Email, Role, AvatarUrl, is_super_admin, admin_pin_hash
      FROM Users
      WHERE LOWER(TRIM(Email)) IN ('quocthinh.admin@minigt.vn', 'dinhnam.admin@minigt.vn')
      ORDER BY UserId ASC
    `);
    assert.strictEqual(saDbRes.recordset.length, 2, 'Both fixed Super Admin accounts must exist after migration 009');
    const saThinhRow = saDbRes.recordset.find(r => String(r.Email ?? r.email).toLowerCase() === 'quocthinh.admin@minigt.vn');
    const saNamRow = saDbRes.recordset.find(r => String(r.Email ?? r.email).toLowerCase() === 'dinhnam.admin@minigt.vn');
    assert.ok(saThinhRow && saNamRow, 'Both quocthinh.admin@minigt.vn and dinhnam.admin@minigt.vn must exist');
    for (const saRow of [saThinhRow, saNamRow]) {
      assert.strictEqual(String(saRow.Role ?? saRow.role).toLowerCase(), 'admin');
      assert.strictEqual(Boolean(saRow.is_super_admin), true, `${saRow.Email} must have is_super_admin = TRUE`);
      assert.ok(String(saRow.admin_pin_hash || '').trim().length > 20, `${saRow.Email} must have bcrypt admin_pin_hash`);
    }
    assert.strictEqual(String(saNamRow.AvatarUrl ?? saNamRow.avatarurl), 'image/Anh_The_Dinh_Nam.jpg', 'dinhnam.admin@minigt.vn avatarUrl must be image/Anh_The_Dinh_Nam.jpg');

    const adminHtmlText = fs.readFileSync(path.join(ROOT_DIR, 'admin', 'index.html'), 'utf8');
    const storeHtmlText = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
    assert.ok(adminHtmlText.includes('css/admin.css?v=20261217_09'), 'admin/index.html must include css/admin.css?v=20261217_09');
    assert.ok(adminHtmlText.includes('../js/api.js?v=20261217_09'), 'admin/index.html must include ../js/api.js?v=20261217_09');
    assert.ok(adminHtmlText.includes('js/admin.js?v=20261217_09'), 'admin/index.html must include js/admin.js?v=20261217_09');
    assert.ok(storeHtmlText.includes('js/api.js?v=20261217_09'), 'index.html must include js/api.js?v=20261217_09');
    assert.ok(storeHtmlText.includes('js/app.js?v=20261217_09'), 'index.html must include js/app.js?v=20261217_09');

    // Snapshot max audit log ID before test mutations so cleanup removes only synthetic audit logs
    const maxAuditRes = await db.query('SELECT COALESCE(MAX(id), 0) AS max_id FROM admin_audit_logs');
    state.preTestMaxAuditId = Number(maxAuditRes.recordset?.[0]?.max_id ?? 0);
    logPass('Migration 009 schema, fixed Super Admin seeds, Dinh Nam avatar & ?v=20261217_09 cache-busters verified');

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

    // Create synthetic users: Customer A, Customer B, Subordinate Admin E2E (with PIN)
    const ts = Date.now();
    const passHash = await bcrypt.hash('TestE2E@2026!', 10);
    const defaultSubPinHash = await bcrypt.hash('654321', 10);

    const superAdmin1Token = signToken(saThinhRow, { pinVerified: true });
    const superAdmin2Token = signToken(saNamRow, { pinVerified: true });
    const superAdmin1UnverifiedToken = signToken(saThinhRow, { pinVerified: false });

    async function insertSyntheticUser({ fullName, email, phone, role, pinHash = undefined }) {
      const effectivePinHash = role === 'admin' ? (pinHash !== undefined ? pinHash : defaultSubPinHash) : null;
      const uRes = await db.query(`
        INSERT INTO Users (FullName, Email, PasswordHash, Phone, Address, AuthProvider, Role, IsActive, is_super_admin, admin_pin_hash)
        VALUES (@fullName, @email, @passHash, @phone, @addr, 'local', @role, TRUE, FALSE, @pinHash)
        RETURNING *
      `, {
        fullName,
        email,
        passHash,
        phone,
        addr: 'Số 1 Đường Võ Thị Sáu, P. Quyết Thắng, TP. Biên Hòa, Đồng Nai',
        role,
        pinHash: effectivePinHash
      });
      const row = uRes.recordset[0];
      const uid = Number(row.UserId ?? row.userid);
      state.createdUserIds.push(uid);
      const token = signToken(row, { pinVerified: role === 'admin' && Boolean(effectivePinHash) });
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
    assert.ok(Number(incOrder.items[0].originalUnitPrice) >= Number(incOrder.items[0].unitPrice), 'Order item must expose originalUnitPrice >= unitPrice');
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
    assert.ok(Array.isArray(matchedMyOrder.items) && Number(matchedMyOrder.items[0]?.originalUnitPrice) >= Number(matchedMyOrder.items[0]?.unitPrice), 'my-orders items must include originalUnitPrice >= unitPrice');

    // Verify notification deduplication for repeated qty updates on ord1
    const dedupeCheck = await db.query(
      `SELECT COUNT(*)::int AS cnt FROM notifications WHERE order_id = @oid AND event_type = 'ORDER_ITEMS_UPDATED' AND audience = 'customer' AND is_read = false`,
      { oid: ord1Id }
    );
    assert.ok(Number(dedupeCheck.recordset[0]?.cnt || 0) <= 1, 'Repeated ORDER_ITEMS_UPDATED events must deduplicate into at most 1 unread row per order');
    logPass('Customer notifications, DB dedupe, originalUnitPrice & /api/orders/my-orders unread counts verified');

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
    // 6. ADMIN DASHBOARD KPIs & CHART SERIES (7d, 30d, 12m) — SUPER ADMIN VS SUBORDINATE
    // =========================================================================
    logStep('6. Admin Dashboard KPIs & chartSeries (7d, 30d, 12m) — Super Admin Full vs Subordinate Stripped');
    const expectedLengths = { '7d': 7, '30d': 30, '12m': 12 };
    for (const [period, expectedLen] of Object.entries(expectedLengths)) {
      const dashRes = await apiReq(baseUrl, 'GET', `/api/admin/dashboard?period=${period}`, {
        token: superAdmin1Token
      });
      assert.strictEqual(dashRes.status, 200, `Dashboard period=${period} failed: ${JSON.stringify(dashRes.body)}`);
      const d = dashRes.body.data;
      assert.ok(d && d.stats, 'stats must exist');
      for (const kpiKey of ['totalRevenue', 'pendingOrders', 'totalCustomers', 'completionRate']) {
        assert.strictEqual(typeof d.stats[kpiKey], 'number', `Super Admin stats.${kpiKey} must be a number`);
      }
      assert.ok(d.kpis?.revenue && typeof d.kpis.revenue.total === 'number', 'Super Admin kpis.revenue must exist');
      assert.ok(d.stats.completionRate >= 0 && d.stats.completionRate <= 100, 'completionRate must be 0..100');
      assert.ok(Array.isArray(d.recentOrders), 'recentOrders must be an array');
      assert.ok(d.chartSeries, `chartSeries must exist for period=${period}`);
      assert.strictEqual(d.chartSeries.labels.length, expectedLen, `chartSeries.labels length for ${period} must be ${expectedLen}`);
      assert.strictEqual(d.chartSeries.revenue.length, expectedLen, `Super Admin chartSeries.revenue length for ${period} must be ${expectedLen}`);
      assert.strictEqual(d.chartSeries.orders.length, expectedLen, `chartSeries.orders length for ${period} must be ${expectedLen}`);
    }
    logPass('Super Admin Dashboard KPIs & chartSeries (7d/30d/12m) verified');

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

    const adminUserOrders300 = await apiReq(baseUrl, 'GET', `/api/admin/users/${vipUser.userId}/orders`, { token: superAdmin1Token });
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
    assert.ok(/Hạng hiện tại.*VIP Kim Cương/i.test(authData.reply || ''), 'Authenticated VIP Kim Cương user must receive accurate tier label');
    assert.ok(!/\bVIP\s+[1-5]\b/i.test(authData.reply || ''), 'VIP reply must use Vietnamese tier names instead of numeric VIP 1..5');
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

    // =========================================================================
    // 12. 2-TIER SUPER ADMIN, 6-DIGIT PIN SECURITY, REVENUE BLOCKING & AUDIT LOG
    // =========================================================================
    logStep('12A. Dinh Nam Avatar Asset & Protected Fixed Super Admins (403 on delete/lock/demote)');

    const avatarAssetRes = await fetch(`${baseUrl}/image/Anh_The_Dinh_Nam.jpg`);
    assert.strictEqual(avatarAssetRes.status, 200, 'GET /image/Anh_The_Dinh_Nam.jpg must return HTTP 200');
    const avatarContentType = String(avatarAssetRes.headers.get('content-type') || '').toLowerCase();
    assert.ok(avatarContentType.startsWith('image/'), `Avatar content-type must be image/*, got ${avatarContentType}`);

    const saThinhId = Number(saThinhRow.UserId ?? saThinhRow.userid);
    const saNamId = Number(saNamRow.UserId ?? saNamRow.userid);

    for (const [label, actorToken, targetId] of [
      ['Thinh self-delete', superAdmin1Token, saThinhId],
      ['Thinh delete Nam', superAdmin1Token, saNamId],
      ['Nam self-delete', superAdmin2Token, saNamId],
      ['Nam delete Thinh', superAdmin2Token, saThinhId]
    ]) {
      const delSaRes = await apiReq(baseUrl, 'DELETE', `/api/admin/users/${targetId}`, { token: actorToken });
      assert.strictEqual(delSaRes.status, 403, `${label} must return 403, got ${delSaRes.status}`);
      assert.strictEqual(delSaRes.body?.code, 'PROTECTED_SUPER_ADMIN');
    }
    for (const [label, actorToken, targetId] of [
      ['Thinh lock Nam', superAdmin1Token, saNamId],
      ['Nam lock Thinh', superAdmin2Token, saThinhId]
    ]) {
      const lockSaRes = await apiReq(baseUrl, 'PUT', `/api/admin/users/${targetId}/status`, {
        token: actorToken,
        body: { isActive: false }
      });
      assert.strictEqual(lockSaRes.status, 403, `${label} must return 403, got ${lockSaRes.status}`);
      assert.strictEqual(lockSaRes.body?.code, 'PROTECTED_SUPER_ADMIN');
    }
    for (const [label, actorToken, targetId] of [
      ['Thinh demote Nam', superAdmin1Token, saNamId],
      ['Nam demote Thinh', superAdmin2Token, saThinhId],
      ['Thinh self-demote', superAdmin1Token, saThinhId]
    ]) {
      const demoteSaRes = await apiReq(baseUrl, 'PUT', `/api/admin/users/${targetId}/role`, {
        token: actorToken,
        body: { role: 'customer' }
      });
      assert.strictEqual(demoteSaRes.status, 403, `${label} must return 403, got ${demoteSaRes.status}`);
      assert.strictEqual(demoteSaRes.body?.code, 'PROTECTED_SUPER_ADMIN');
    }
    logPass('Protected fixed Super Admins (403 PROTECTED_SUPER_ADMIN on delete/lock/demote) & Anh_The_Dinh_Nam.jpg HTTP 200 verified');

    logStep('12B. Unverified PIN Token Guard (403 PIN_REQUIRED) & Super Admin PIN Verify (210807)');

    // Unverified Admin token calling PUT /api/admin/products/:id -> 403 PIN_REQUIRED
    const unverifiedProdEdit = await apiReq(baseUrl, 'PUT', `/api/admin/products/${inStockPid}`, {
      token: superAdmin1UnverifiedToken,
      body: { name: `Should Block Unverified ${ts}` }
    });
    assert.strictEqual(unverifiedProdEdit.status, 403, `Unverified PUT /api/admin/products/:id must return 403, got ${unverifiedProdEdit.status}`);
    assert.strictEqual(unverifiedProdEdit.body?.code, 'PIN_REQUIRED');

    const unverifiedDash = await apiReq(baseUrl, 'GET', '/api/admin/dashboard', { token: superAdmin1UnverifiedToken });
    assert.strictEqual(unverifiedDash.status, 403);
    assert.strictEqual(unverifiedDash.body?.code, 'PIN_REQUIRED');

    const unverifiedCoupons = await apiReq(baseUrl, 'GET', '/api/coupons/admin', { token: superAdmin1UnverifiedToken });
    assert.strictEqual(unverifiedCoupons.status, 403);
    assert.strictEqual(unverifiedCoupons.body?.code, 'PIN_REQUIRED');

    const unverifiedMe = await apiReq(baseUrl, 'GET', '/api/auth/me', { token: superAdmin1UnverifiedToken });
    assert.strictEqual(unverifiedMe.status, 200, '/api/auth/me must stay accessible before PIN verification');
    assert.strictEqual((unverifiedMe.body.user || unverifiedMe.body.data)?.pin_verified, false);

    // Invalid PIN format -> 400 INVALID_PIN_FORMAT
    const badFormatPin = await apiReq(baseUrl, 'POST', '/api/admin/verify-pin', {
      token: superAdmin1UnverifiedToken,
      body: { pin: '12ab' }
    });
    assert.strictEqual(badFormatPin.status, 400);
    assert.strictEqual(badFormatPin.body?.code, 'INVALID_PIN_FORMAT');

    // 1 wrong PIN on Super Admin -> 401 INVALID_PIN + VERIFY_PIN_FAIL audit log (never lock Super Admin!)
    const wrongSuperPin = await apiReq(baseUrl, 'POST', '/api/admin/verify-pin', {
      token: superAdmin1UnverifiedToken,
      body: { pin: '999999' }
    });
    assert.strictEqual(wrongSuperPin.status, 401, `Wrong PIN must return 401, got ${wrongSuperPin.status}`);
    assert.strictEqual(wrongSuperPin.body?.code, 'INVALID_PIN');

    // Correct PIN 210807 for Super Admin -> 200 pin_verified: true + token + VERIFY_PIN_SUCCESS
    const okSuperPin = await apiReq(baseUrl, 'POST', '/api/admin/verify-pin', {
      token: superAdmin1UnverifiedToken,
      body: { pin: '210807' }
    });
    assert.strictEqual(okSuperPin.status, 200, `Correct Super Admin PIN 210807 failed: ${JSON.stringify(okSuperPin.body)}`);
    assert.strictEqual(okSuperPin.body?.pin_verified, true);
    assert.ok(okSuperPin.body?.token, 'verify-pin must return re-issued JWT token');
    assert.strictEqual(okSuperPin.body?.user?.admin_pin_hash, undefined, 'verify-pin must never leak admin_pin_hash');

    const unlockedDash = await apiReq(baseUrl, 'GET', '/api/admin/dashboard', { token: okSuperPin.body.token });
    assert.strictEqual(unlockedDash.status, 200);
    assert.strictEqual(typeof unlockedDash.body.data?.stats?.totalRevenue, 'number');
    assert.ok(Array.isArray(unlockedDash.body.data?.chartSeries?.revenue));
    logPass('PIN_REQUIRED (403), wrong PIN (401), and Super Admin 210807 unlock (200 + revenue) verified');

    logStep('12C. Disposable Synthetic Admin 5-Fail 15-Minute Lockout (423 PIN_LOCKED)');
    const lockTestPinHash = await bcrypt.hash('246810', 10);
    const lockTestAdmin = await insertSyntheticUser({
      fullName: 'Disposable PIN Lock Tester',
      email: `e2e_pin_lock_${ts}@gmail.com`,
      phone: '0981903498',
      role: 'admin',
      pinHash: lockTestPinHash
    });
    const lockTestUnverifiedToken = signToken(lockTestAdmin.user, { pinVerified: false });
    for (let attempt = 1; attempt <= 4; attempt++) {
      const failRes = await apiReq(baseUrl, 'POST', '/api/admin/verify-pin', {
        token: lockTestUnverifiedToken,
        body: { pin: '000000' }
      });
      assert.strictEqual(failRes.status, 401, `Attempt ${attempt}/5 must return 401, got ${failRes.status}`);
      assert.strictEqual(failRes.body?.code, 'INVALID_PIN');
      assert.strictEqual(Number(failRes.body?.failedAttempts), attempt);
    }
    const fifthFail = await apiReq(baseUrl, 'POST', '/api/admin/verify-pin', {
      token: lockTestUnverifiedToken,
      body: { pin: '000000' }
    });
    assert.strictEqual(fifthFail.status, 423, `5th failed attempt must return 423 PIN_LOCKED, got ${fifthFail.status}`);
    assert.strictEqual(fifthFail.body?.code, 'PIN_LOCKED');

    // Even with the right PIN, locked disposable admin remains blocked (423 PIN_LOCKED)
    const lockedEvenRight = await apiReq(baseUrl, 'POST', '/api/admin/verify-pin', {
      token: lockTestUnverifiedToken,
      body: { pin: '246810' }
    });
    assert.strictEqual(lockedEvenRight.status, 423, `Locked admin must stay 423 even with correct PIN, got ${lockedEvenRight.status}`);
    assert.strictEqual(lockedEvenRight.body?.code, 'PIN_LOCKED');
    assert.ok(Number(lockedEvenRight.body?.remainingSeconds) > 0, 'Locked response must include remainingSeconds > 0');

    // Concurrent PIN brute-force race regression: 6 parallel wrong PIN attempts against a disposable synthetic admin
    const raceAdmin = await insertSyntheticUser({
      fullName: 'Disposable PIN Race Tester',
      email: `e2e_pin_race_${ts}@gmail.com`,
      phone: '0981903497',
      role: 'admin',
      pinHash: lockTestPinHash
    });
    const raceUnverifiedToken = signToken(raceAdmin.user, { pinVerified: false });
    const raceResponses = await Promise.all(
      Array.from({ length: 6 }, () =>
        apiReq(baseUrl, 'POST', '/api/admin/verify-pin', {
          token: raceUnverifiedToken,
          body: { pin: '000000' }
        })
      )
    );
    assert.ok(
      raceResponses.some(r => r.status === 423 && r.body?.code === 'PIN_LOCKED'),
      `6 concurrent wrong PIN attempts must trigger at least one 423 PIN_LOCKED, got statuses=${raceResponses.map(r => r.status).join(',')}`
    );
    const raceDbRow = await db.query(
      'SELECT pin_failed_attempts, pin_locked_until FROM Users WHERE UserId = @uid',
      { uid: raceAdmin.userId }
    );
    assert.ok(
      Number(raceDbRow.recordset[0]?.pin_failed_attempts) >= 5,
      `Concurrent brute-force must record pin_failed_attempts >= 5, got ${raceDbRow.recordset[0]?.pin_failed_attempts}`
    );
    assert.ok(
      raceDbRow.recordset[0]?.pin_locked_until && new Date(raceDbRow.recordset[0].pin_locked_until).getTime() > Date.now(),
      'Concurrent brute-force must set pin_locked_until in the future'
    );
    logPass('5 consecutive + 6 concurrent failed PIN attempts locked disposable synthetic admins (423 PIN_LOCKED, atomic DB counter)');

    logStep('12D. Subordinate Admin Creation, Login -> PIN Verify -> Operational Access & Revenue/Super-Admin Blocking');
    const subAdminEmail = `e2e_sub_admin_${ts}@gmail.com`;
    const subAdminPass = 'SubAdmin@2026!';
    const subAdminPin = '135790';

    // Creating admin without valid 6-digit PIN must fail (400)
    const missingPinCreate = await apiReq(baseUrl, 'POST', '/api/admin/users', {
      token: superAdmin1Token,
      body: {
        fullName: 'Subordinate No Pin',
        email: `e2e_nopin_${ts}@gmail.com`,
        password: subAdminPass,
        role: 'admin'
      }
    });
    assert.strictEqual(missingPinCreate.status, 400, 'Creating admin without 6-digit PIN must return 400');

    const createSubRes = await apiReq(baseUrl, 'POST', '/api/admin/users', {
      token: superAdmin1Token,
      body: {
        fullName: 'E2E Subordinate Admin',
        email: subAdminEmail,
        password: subAdminPass,
        phone: '0981903455',
        address: 'Bien Hoa Hub',
        notes: 'Ca sang vận hành đơn',
        role: 'admin',
        pin: subAdminPin
      }
    });
    assert.strictEqual(createSubRes.status, 201, `Create subordinate admin failed: ${JSON.stringify(createSubRes.body)}`);
    const createdSub = createSubRes.body.data;
    const createdSubId = Number(createdSub.userId || createdSub.id);
    state.createdUserIds.push(createdSubId);
    assert.strictEqual(createdSub.role, 'admin');
    assert.strictEqual(createdSub.isSuperAdmin, false);
    assert.strictEqual(createdSub.hasPin, true);
    assert.strictEqual(createdSub.admin_pin_hash, undefined, 'Create user response must never include admin_pin_hash');
    assert.strictEqual(createdSub.passwordhash, undefined, 'Create user response must never include passwordhash');

    // Subordinate Admin logs in via POST /api/auth/login -> pin_verified: false + LOGIN_ADMIN log
    const subLoginRes = await apiReq(baseUrl, 'POST', '/api/auth/login', {
      body: { email: subAdminEmail, password: subAdminPass }
    });
    assert.strictEqual(subLoginRes.status, 200, `Subordinate login failed: ${JSON.stringify(subLoginRes.body)}`);
    const subLoginData = subLoginRes.body.data || subLoginRes.body;
    const subUnverifiedToken = subLoginData.token || subLoginRes.body.token;
    const subLoginUser = subLoginData.user || subLoginRes.body.user;
    assert.strictEqual(subLoginUser.pin_verified, false, 'Admin login must start with pin_verified: false');
    assert.strictEqual(subLoginUser.is_super_admin, false);
    assert.strictEqual(subLoginUser.admin_pin_hash, undefined);

    // Subordinate verifies PIN -> unlocks operational APIs
    const subPinRes = await apiReq(baseUrl, 'POST', '/api/admin/verify-pin', {
      token: subUnverifiedToken,
      body: { pin: subAdminPin }
    });
    assert.strictEqual(subPinRes.status, 200);
    assert.strictEqual(subPinRes.body?.pin_verified, true);
    const subVerifiedToken = subPinRes.body.token;

    // Subordinate CAN edit products, orders, vouchers, chat
    const subProdEdit = await apiReq(baseUrl, 'PUT', `/api/admin/products/${inStockPid}`, {
      token: subVerifiedToken,
      body: { name: `E2E Test Porsche 911 GT3 Updated (${ts})` }
    });
    assert.strictEqual(subProdEdit.status, 200, `Subordinate admin must be able to edit product: ${JSON.stringify(subProdEdit.body)}`);

    const voucherCode = `E2EV${String(ts).slice(-6)}`;
    const subCouponCreate = await apiReq(baseUrl, 'POST', '/api/admin/coupons', {
      token: subVerifiedToken,
      body: {
        code: voucherCode,
        description: 'E2E Subordinate Voucher',
        discountType: 'amount',
        discountValue: 20000,
        minOrderAmount: 100000,
        usageLimit: 10,
        isActive: true
      }
    });
    assert.strictEqual(subCouponCreate.status, 201, `Subordinate admin must be able to create voucher: ${JSON.stringify(subCouponCreate.body)}`);
    const createdCouponId = Number(subCouponCreate.body.data?.couponId || subCouponCreate.body.data?.id);
    if (createdCouponId > 0) state.createdCouponIds.push(createdCouponId);

    const subCouponDel = await apiReq(baseUrl, 'DELETE', `/api/admin/coupons/${createdCouponId}`, {
      token: subVerifiedToken
    });
    assert.strictEqual(subCouponDel.status, 200);

    // Subordinate Dashboard & Stats MUST strip ALL revenue fields & monetary fields on recentOrders
    for (const ep of ['/api/admin/dashboard?period=7d', '/api/admin/stats']) {
      const subDash = await apiReq(baseUrl, 'GET', ep, { token: subVerifiedToken });
      assert.strictEqual(subDash.status, 200);
      const sd = subDash.body.data;
      assert.strictEqual(sd.stats?.totalRevenue, undefined, `${ep} must omit stats.totalRevenue for subordinate admin`);
      assert.strictEqual(sd.stats?.grossOrderRevenue, undefined, `${ep} must omit stats.grossOrderRevenue for subordinate admin`);
      assert.strictEqual(sd.stats?.totalDeposits, undefined, `${ep} must omit stats.totalDeposits for subordinate admin`);
      assert.strictEqual(sd.stats?.total_revenue, undefined, `${ep} must omit stats.total_revenue for subordinate admin`);
      assert.strictEqual(sd.kpis?.revenue, undefined, `${ep} must omit kpis.revenue for subordinate admin`);
      assert.strictEqual(sd.chartSeries?.revenue, undefined, `${ep} must omit chartSeries.revenue for subordinate admin`);
      assert.ok(Array.isArray(sd.recentOrders) && sd.recentOrders.length > 0, `${ep} must include recentOrders for monetary-stripping check`);
      const itemMonetaryKeys = ['unitPrice', 'UnitPrice', 'lineTotal', 'LineTotal', 'price', 'Price', 'discount', 'Discount', 'total', 'Total'];
      for (const ro of sd.recentOrders) {
        assert.strictEqual(ro.total, undefined, `${ep} recentOrders must omit total for subordinate admin`);
        assert.strictEqual(ro.subtotal, undefined, `${ep} recentOrders must omit subtotal for subordinate admin`);
        assert.strictEqual(ro.depositAmount, undefined, `${ep} recentOrders must omit depositAmount for subordinate admin`);
        assert.strictEqual(ro.shippingFee, undefined, `${ep} recentOrders must omit shippingFee for subordinate admin`);
        if (Array.isArray(ro.items)) {
          for (const it of ro.items) {
            for (const mk of itemMonetaryKeys) {
              assert.strictEqual(
                Object.prototype.hasOwnProperty.call(it, mk),
                false,
                `${ep} recentOrders[].items must omit monetary field ${mk} for subordinate admin`
              );
            }
          }
        }
      }
    }

    // Subordinate calling /api/admin/analytics must get 200 WITHOUT any monetary fields
    const subAnalyticsRes = await apiReq(baseUrl, 'GET', '/api/admin/analytics?range=7d', { token: subVerifiedToken });
    assert.strictEqual(subAnalyticsRes.status, 200);
    const subAd = subAnalyticsRes.body.data;
    assert.strictEqual(subAd.financial, undefined, 'Subordinate admin must NOT receive financial object');
    assert.strictEqual(subAd.growth_pct?.revenue, undefined, 'Subordinate admin must NOT receive growth_pct.revenue');
    for (const pt of (subAd.timeseries || [])) {
      assert.strictEqual(pt.revenue, undefined, 'Subordinate timeseries must omit revenue');
      assert.strictEqual(pt.product_revenue, undefined, 'Subordinate timeseries must omit product_revenue');
    }
    for (const tp of (subAd.top_products || [])) {
      assert.strictEqual(tp.revenue, undefined, 'Subordinate top_products must omit revenue');
    }

    // Subordinate MUST get 403 on Super Admin & Financial endpoints
    const subForbiddenEndpoints = [
      ['GET', '/api/admin/users'],
      ['POST', '/api/admin/users', { fullName: 'Blocked', email: `blk_${ts}@gmail.com`, password: 'Password1!', role: 'customer' }],
      ['PUT', `/api/admin/users/${custA.userId}`, { fullName: 'Blocked Edit' }],
      ['PUT', `/api/admin/users/${custA.userId}/role`, { role: 'admin', pin: '111111' }],
      ['PUT', `/api/admin/users/${createdSubId}/pin`, { pin: '222222' }],
      ['PUT', `/api/admin/users/${custA.userId}/status`, { isActive: false }],
      ['DELETE', `/api/admin/users/${custA.userId}`],
      ['GET', '/api/admin/audit-logs'],
      ['GET', '/api/admin/settings'],
      ['PUT', '/api/admin/settings', { store_name: 'Blocked' }],
      ['GET', '/api/admin/orders/export'],
      ['GET', '/api/admin/revenue'],
      ['GET', '/api/admin/reports/revenue'],
      ['GET', '/api/admin/financial-report'],
      ['GET', '/api/admin/analytics/export']
    ];
    for (const [m, ep, body] of subForbiddenEndpoints) {
      const fRes = await apiReq(baseUrl, m, ep, { token: subVerifiedToken, body: body || null });
      assert.strictEqual(fRes.status, 403, `Subordinate ${m} ${ep} must return 403, got ${fRes.status}`);
      assert.strictEqual(fRes.body?.code, 'SUPER_ADMIN_REQUIRED');
    }
    logPass('Subordinate admin operational rights, revenue field stripping & 403 SUPER_ADMIN_REQUIRED guards verified');

    logStep('12E. Super Admin Full Accounts & Roles Lifecycle (Create Customer -> Edit -> Promote w/ PIN -> Reset PIN -> Lock -> Demote -> Delete)');
    const lcEmail = `e2e_lifecycle_${ts}@gmail.com`;
    const createCustRes = await apiReq(baseUrl, 'POST', '/api/admin/users', {
      token: superAdmin1Token,
      body: {
        fullName: 'Lifecycle Customer',
        email: lcEmail,
        password: 'Lifecycle@2026!',
        phone: '0981903466',
        address: 'Biên Hòa, Đồng Nai',
        notes: 'Initial note',
        role: 'customer'
      }
    });
    assert.strictEqual(createCustRes.status, 201);
    const lcId = Number(createCustRes.body.data?.userId || createCustRes.body.data?.id);
    state.createdUserIds.push(lcId);

    const editCustRes = await apiReq(baseUrl, 'PUT', `/api/admin/users/${lcId}`, {
      token: superAdmin1Token,
      body: {
        fullName: 'Lifecycle Customer Edited',
        phone: '0981903467',
        address: '38/2 Võ Thị Sáu, Biên Hòa',
        notes: 'Updated VIP note'
      }
    });
    assert.strictEqual(editCustRes.status, 200);
    assert.strictEqual(editCustRes.body.data?.fullName, 'Lifecycle Customer Edited');
    assert.strictEqual(editCustRes.body.data?.notes, 'Updated VIP note');

    // Promote without PIN -> 400
    const promoteNoPin = await apiReq(baseUrl, 'PUT', `/api/admin/users/${lcId}/role`, {
      token: superAdmin1Token,
      body: { role: 'admin' }
    });
    assert.strictEqual(promoteNoPin.status, 400);

    // Promote with 6-digit PIN -> 200
    const promoteOk = await apiReq(baseUrl, 'PUT', `/api/admin/users/${lcId}/role`, {
      token: superAdmin1Token,
      body: { role: 'admin', pin: '112233' }
    });
    assert.strictEqual(promoteOk.status, 200);
    assert.strictEqual(promoteOk.body.data?.role, 'admin');
    assert.strictEqual(promoteOk.body.data?.hasPin, true);

    // Reset PIN -> 200 & verify new PIN works
    const resetPinBad = await apiReq(baseUrl, 'PUT', `/api/admin/users/${lcId}/pin`, {
      token: superAdmin1Token,
      body: { pin: 'abc' }
    });
    assert.strictEqual(resetPinBad.status, 400);

    const resetPinOk = await apiReq(baseUrl, 'PUT', `/api/admin/users/${lcId}/pin`, {
      token: superAdmin1Token,
      body: { pin: '445566' }
    });
    assert.strictEqual(resetPinOk.status, 200);

    const lcLoginRes = await apiReq(baseUrl, 'POST', '/api/auth/login', {
      body: { email: lcEmail, password: 'Lifecycle@2026!' }
    });
    assert.strictEqual(lcLoginRes.status, 200);
    const lcVerifyNewPin = await apiReq(baseUrl, 'POST', '/api/admin/verify-pin', {
      token: (lcLoginRes.body.data || lcLoginRes.body).token,
      body: { pin: '445566' }
    });
    assert.strictEqual(lcVerifyNewPin.status, 200, 'Reset PIN 445566 must verify cleanly');

    // Lock & Unlock user
    const lockRes = await apiReq(baseUrl, 'PUT', `/api/admin/users/${lcId}/status`, {
      token: superAdmin1Token,
      body: { isActive: false }
    });
    assert.strictEqual(lockRes.status, 200);
    const unlockRes = await apiReq(baseUrl, 'PUT', `/api/admin/users/${lcId}/status`, {
      token: superAdmin1Token,
      body: { isActive: true }
    });
    assert.strictEqual(unlockRes.status, 200);

    // Demote back to customer -> clears admin_pin_hash
    const demoteOk = await apiReq(baseUrl, 'PUT', `/api/admin/users/${lcId}/role`, {
      token: superAdmin1Token,
      body: { role: 'customer' }
    });
    assert.strictEqual(demoteOk.status, 200);
    assert.strictEqual(demoteOk.body.data?.role, 'customer');
    assert.strictEqual(demoteOk.body.data?.hasPin, false);

    // Delete synthetic user (and also test deleting subordinate admin)
    const delLc = await apiReq(baseUrl, 'DELETE', `/api/admin/users/${lcId}`, { token: superAdmin1Token });
    assert.strictEqual(delLc.status, 200);
    const delSub = await apiReq(baseUrl, 'DELETE', `/api/admin/users/${createdSubId}`, { token: superAdmin1Token });
    assert.strictEqual(delSub.status, 200);
    logPass('Full Accounts & Roles lifecycle (create/edit/promote/reset-PIN/lock/demote/delete) verified');

    logStep('12F. Immutable Audit Log ("Hộp đen") Real-time Entries, Filters, Pagination & No Update/Delete');
    const auditRes = await apiReq(baseUrl, 'GET', '/api/admin/audit-logs?page=1&limit=50', {
      token: superAdmin2Token
    });
    assert.strictEqual(auditRes.status, 200, `GET /api/admin/audit-logs failed: ${JSON.stringify(auditRes.body)}`);
    assert.ok(Array.isArray(auditRes.body.data), 'audit-logs data must be an array');
    assert.ok(auditRes.body.pagination && typeof auditRes.body.pagination.total === 'number', 'audit-logs pagination must exist');
    assert.ok(auditRes.body.filters && Array.isArray(auditRes.body.filters.actors) && Array.isArray(auditRes.body.filters.actions), 'audit-logs filters metadata must exist');

    const recordedActions = new Set((auditRes.body.data || []).map(x => x.action));
    for (const expectedAct of [
      'LOGIN_ADMIN',
      'VERIFY_PIN_FAIL',
      'VERIFY_PIN_SUCCESS',
      'CREATE_ADMIN',
      'UPDATE_PRODUCT',
      'CREATE_VOUCHER',
      'DELETE_VOUCHER',
      'PROMOTE_ADMIN',
      'UPDATE_USER',
      'CHANGE_PIN',
      'DEMOTE_ADMIN',
      'DELETE_USER'
    ]) {
      assert.ok(recordedActions.has(expectedAct), `Audit log must contain real-time action ${expectedAct}`);
    }

    // Filter by action & adminEmail
    const filteredAuditRes = await apiReq(
      baseUrl,
      'GET',
      `/api/admin/audit-logs?action=VERIFY_PIN_FAIL&adminEmail=${encodeURIComponent(saThinhRow.Email || saThinhRow.email)}&limit=10`,
      { token: superAdmin2Token }
    );
    assert.strictEqual(filteredAuditRes.status, 200);
    assert.ok((filteredAuditRes.body.data || []).length >= 1, 'Filtered VERIFY_PIN_FAIL logs must be returned');
    assert.ok(
      filteredAuditRes.body.data.every(r => r.action === 'VERIFY_PIN_FAIL' && String(r.admin_email).toLowerCase() === 'quocthinh.admin@minigt.vn'),
      'Filtered audit logs must match both action and adminEmail'
    );

    // Immutability check: no POST/PUT/PATCH/DELETE routes exist on /api/admin/audit-logs
    for (const m of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      const targetPath = m === 'POST' ? '/api/admin/audit-logs' : `/api/admin/audit-logs/${auditRes.body.data[0].id}`;
      const mutRes = await apiReq(baseUrl, m, targetPath, { token: superAdmin1Token, body: { summary: 'tamper' } });
      assert.strictEqual(mutRes.status, 404, `Audit log ${m} ${targetPath} must not exist (404), got ${mutRes.status}`);
    }
    logPass('Immutable Audit Log ("Hộp đen") real-time entries, filters, pagination & zero mutation endpoints verified');

    // =========================================================================
    // 13. MIGRATION 010: ANALYTICS, SWAGGER, PRODUCT META, TIMED ADS, THEMES & AI CHAT
    // =========================================================================
    logStep('13A. Super Admin Analytics (today/7d/30d/custom UTC+7), Subordinate Strip & CSV Export');
    const vnToday = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
    const vnFrom = new Date(Date.now() + 7 * 3600 * 1000 - 6 * 86400000).toISOString().slice(0, 10);
    for (const [rKey, expectedLen] of [['7d', 7], ['30d', 30], ['12m', 12]]) {
      const aRes = await apiReq(baseUrl, 'GET', `/api/admin/analytics?range=${rKey}`, { token: superAdmin1Token });
      assert.strictEqual(aRes.status, 200, `Analytics range=${rKey} failed: ${JSON.stringify(aRes.body)}`);
      const ad = aRes.body.data;
      assert.strictEqual(ad.range_meta?.timezone, 'Asia/Ho_Chi_Minh');
      assert.ok(ad.financial && typeof ad.financial.net_product_revenue === 'number', 'Super Admin must get net_product_revenue');
      assert.strictEqual(
        Math.round(ad.financial.total_collected_revenue),
        Math.round(ad.financial.net_product_revenue + ad.financial.shipping_revenue),
        'total_collected_revenue must equal net_product_revenue + shipping_revenue'
      );
      assert.ok(typeof ad.financial.preorder_deposit_collected === 'number' && typeof ad.financial.aov === 'number');
      assert.ok(ad.growth_pct && typeof ad.growth_pct.revenue === 'number' && typeof ad.growth_pct.orders === 'number');
      assert.ok(ad.order_kpis && typeof ad.order_kpis.completion_rate_resolved === 'number' && typeof ad.order_kpis.cancel_rate === 'number');
      assert.strictEqual(ad.timeseries.length, expectedLen, `timeseries length for ${rKey} must be ${expectedLen}`);
      assert.ok(Array.isArray(ad.status_breakdown) && ad.status_breakdown.length === 6);
      assert.ok(Array.isArray(ad.payment_breakdown) && Array.isArray(ad.top_products) && Array.isArray(ad.low_stock_items));
    }
    const customAnalyticsRes = await apiReq(baseUrl, 'GET', `/api/admin/analytics?range=custom&from=${vnFrom}&to=${vnToday}`, { token: superAdmin1Token });
    assert.strictEqual(customAnalyticsRes.status, 200);
    assert.strictEqual(customAnalyticsRes.body.data.timeseries.length, 7, 'Custom 7-day range must return 7 zero-filled day buckets');

    // Super Admin CSV export (UTF-8 BOM + audit log)
    const expRaw = await fetch(`${baseUrl}/api/admin/analytics/export?range=custom&from=${vnFrom}&to=${vnToday}`, {
      headers: { Authorization: `Bearer ${superAdmin1Token}` }
    });
    assert.strictEqual(expRaw.status, 200, 'Super Admin CSV export must return 200');
    assert.ok(String(expRaw.headers.get('content-type') || '').includes('text/csv'));
    const expBuf = Buffer.from(await expRaw.arrayBuffer());
    assert.ok(expBuf.length >= 3 && expBuf[0] === 0xef && expBuf[1] === 0xbb && expBuf[2] === 0xbf, 'Analytics CSV export must send UTF-8 BOM bytes (EF BB BF)');
    const expText = expBuf.toString('utf8');
    assert.ok(expText.includes('BÁO CÁO THỐNG KÊ'), 'CSV must contain Vietnamese header');
    logPass('Analytics (today/7d/30d/12m/custom VN TZ), Subordinate filtering & Super Admin UTF-8 BOM CSV export verified');

    logStep('13B. Swagger /api-docs & /api-docs.json + DB Audit Verification');
    const docsHtmlRes = await fetch(`${baseUrl}/api-docs/`);
    assert.strictEqual(docsHtmlRes.status, 200, 'GET /api-docs/ must return HTTP 200');
    const docsHtml = await docsHtmlRes.text();
    assert.ok(/swagger-ui/i.test(docsHtml), '/api-docs/ must serve Swagger UI HTML');

    const docsJsonRes = await apiReq(baseUrl, 'GET', '/api-docs.json');
    assert.strictEqual(docsJsonRes.status, 200, 'GET /api-docs.json must return HTTP 200');
    const spec = docsJsonRes.body;
    assert.strictEqual(spec.openapi, '3.0.3');
    assert.ok(spec.components?.securitySchemes?.BearerAuth, 'Swagger spec must declare BearerAuth');
    for (const p of ['/api/auth/login', '/api/products', '/api/orders', '/api/admin/analytics', '/api/admin/analytics/export', '/api/ads/active', '/api/settings/public', '/api/admin/settings/appearance', '/api/coupons/validate', '/api/admin/users']) {
      assert.ok(spec.paths?.[p], `Swagger OpenAPI spec must document path ${p}`);
    }
    logPass('Swagger UI (/api-docs/) and OpenAPI 3.0.3 spec (/api-docs.json) verified');

    logStep('13C. Product Metadata (Ribbon, Brand Logo, Specs), Timed Ads & Appearance Themes');
    const metaProdRes = await apiReq(baseUrl, 'POST', '/api/admin/products', {
      token: superAdmin1Token,
      body: {
        sku: `MGT010${String(ts).slice(-4)}`,
        name: `Porsche 911 GT3 RS Meta Test (${ts})`,
        categoryId,
        priceBox: 380000,
        priceCard: 440000,
        stockBox: 4,
        stockCard: 2,
        ribbon_label: 'LIMITED 2026',
        ribbon_color: '#e10600',
        brand_logo_key: 'porsche',
        spec_attributes: [
          { label: 'Hãng xe', value: 'Porsche' },
          { label: 'Tỷ lệ', value: '1:64 Diecast' },
          { label: 'Đóng gói', value: 'Paper Box / Blister Card' }
        ]
      }
    });
    assert.strictEqual(metaProdRes.status, 201, `Create product w/ meta failed: ${JSON.stringify(metaProdRes.body)}`);
    const metaPid = Number(metaProdRes.body.data?.id || metaProdRes.body.data?.ProductId);
    state.createdProductIds.push(metaPid);
    assert.strictEqual(metaProdRes.body.data.ribbon_label, 'LIMITED 2026');
    assert.strictEqual(metaProdRes.body.data.brand_logo_key, 'porsche');
    assert.strictEqual(metaProdRes.body.data.spec_attributes.length, 3);

    const metaProdPub = await apiReq(baseUrl, 'GET', `/api/products/${metaPid}`);
    assert.strictEqual(metaProdPub.status, 200);
    assert.strictEqual(metaProdPub.body.data.ribbonLabel, 'LIMITED 2026');
    assert.strictEqual(metaProdPub.body.data.brandLogoKey, 'porsche');
    assert.strictEqual(metaProdPub.body.data.specAttributes[0]?.value, 'Porsche');

    const metaProdUpd = await apiReq(baseUrl, 'PUT', `/api/admin/products/${metaPid}`, {
      token: superAdmin1Token,
      body: {
        ribbon_label: 'VIP EXCLUSIVE',
        spec_attributes: [{ label: 'Hãng xe', value: 'Porsche Motorsport' }]
      }
    });
    assert.strictEqual(metaProdUpd.status, 200);
    assert.strictEqual(metaProdUpd.body.data.ribbon_label, 'VIP EXCLUSIVE');
    assert.strictEqual(metaProdUpd.body.data.brand_logo_key, 'porsche', 'Omitted brand_logo_key on PUT must be preserved');
    assert.strictEqual(metaProdUpd.body.data.spec_attributes[0]?.value, 'Porsche Motorsport');

    // Timed store_ads CRUD & /api/ads/active filtering
    const activeAdTitle = `E2E Active Ad ${ts}`;
    const expiredAdTitle = `E2E Expired Ad ${ts}`;
    const activeAdRes = await apiReq(baseUrl, 'POST', '/api/admin/ads', {
      token: superAdmin1Token,
      body: {
        title: activeAdTitle,
        image_url: '/image/hero-banner.jpg',
        link_url: '#catalog',
        sort_order: 1,
        duration_days: 7,
        is_active: true
      }
    });
    assert.strictEqual(activeAdRes.status, 201, `Create active ad failed: ${JSON.stringify(activeAdRes.body)}`);
    state.createdAdIds.push(Number(activeAdRes.body.data.id));

    const expiredAdRes = await apiReq(baseUrl, 'POST', '/api/admin/ads', {
      token: superAdmin1Token,
      body: {
        title: expiredAdTitle,
        image_url: '/image/hero-banner.jpg',
        sort_order: 2,
        start_at: '2025-01-01',
        end_at: '2025-01-10',
        is_active: true
      }
    });
    assert.strictEqual(expiredAdRes.status, 201, `Create expired ad failed: ${JSON.stringify(expiredAdRes.body)}`);
    state.createdAdIds.push(Number(expiredAdRes.body.data.id));

    const pubAdsRes = await apiReq(baseUrl, 'GET', '/api/ads/active');
    assert.strictEqual(pubAdsRes.status, 200);
    const activeTitles = (pubAdsRes.body.data || []).map(a => a.title);
    assert.ok(activeTitles.includes(activeAdTitle), '/api/ads/active must include active in-window ad');
    assert.ok(!activeTitles.includes(expiredAdTitle), '/api/ads/active must exclude expired ad');

    // Appearance CMS: save baseline -> christmas -> tet -> default reset
    const preAppRes = await apiReq(baseUrl, 'GET', '/api/admin/settings/appearance', { token: superAdmin1Token });
    assert.strictEqual(preAppRes.status, 200);
    state.restoredAppearance = preAppRes.body.data;

    for (const themeKey of ['christmas', 'tet']) {
      const appPut = await apiReq(baseUrl, 'PUT', '/api/admin/settings/appearance', {
        token: superAdmin1Token,
        body: {
          store_theme_config: { theme_key: themeKey, enable_effects: true, theme_chatbot: true }
        }
      });
      assert.strictEqual(appPut.status, 200);
      assert.strictEqual(appPut.body.data.store_theme_config.theme_key, themeKey);
      const pubSet = await apiReq(baseUrl, 'GET', '/api/settings/public');
      assert.strictEqual(pubSet.status, 200);
      assert.strictEqual(pubSet.body.data.store_theme_config.theme_key, themeKey);
      assert.strictEqual(pubSet.body.data.store_theme_config.theme_chatbot, true);
    }

    const resetAppRes = await apiReq(baseUrl, 'PUT', '/api/admin/settings/appearance', {
      token: superAdmin1Token,
      body: { reset: true }
    });
    assert.strictEqual(resetAppRes.status, 200);
    assert.strictEqual(resetAppRes.body.data.store_theme_config.theme_key, 'default');
    assert.strictEqual(resetAppRes.body.data.store_theme_config.enable_effects, false);

    // Free-form concise AI chat verification (works whether LLM key is configured or contextual fallback runs)
    for (const qText of [
      'gợi ý xe tầm giá dưới 450k có sẵn đáng mua nhất',
      'ship về tỉnh mất bao lâu và có freeship không?'
    ]) {
      const freeChat = await apiReq(baseUrl, 'POST', '/api/chat', {
        body: { sessionId: `e2e_free_chat_${ts}`, message: qText }
      });
      assert.strictEqual(freeChat.status, 200, `Free-form /api/chat failed for "${qText}"`);
      const fc = freeChat.body.data;
      if (fc?.conversationId) state.createdConvIds.push(Number(fc.conversationId));
      const nonEmptyLines = String(fc?.reply || '').split(/\r?\n/).filter(l => l.trim().length > 0);
      assert.ok(nonEmptyLines.length >= 1 && nonEmptyLines.length <= 10, `AI reply must be concise (got ${nonEmptyLines.length} lines)`);
      assert.ok(Array.isArray(fc?.recommended_products) && Array.isArray(fc?.suggested_replies) && fc.suggested_replies.length >= 2);
    }

    // Verify new Admin actions were logged in admin_audit_logs
    const newAuditCheck = await apiReq(baseUrl, 'GET', '/api/admin/audit-logs?limit=20', { token: superAdmin1Token });
    const actionsList = (newAuditCheck.body.data || []).map(r => r.action);
    for (const expAct of ['EXPORT_ANALYTICS', 'CREATE_AD', 'UPDATE_APPEARANCE', 'RESET_THEME_DEFAULT']) {
      assert.ok(actionsList.includes(expAct), `admin_audit_logs must record ${expAct}`);
    }
    logPass('Product Metadata, Timed Ads (/api/ads/active), Themes CMS (christmas->tet->default) & Concise AI Chat verified');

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
        await db.query('DELETE FROM ProductImages WHERE ProductId = ANY(@pids::int[])', { pids: state.createdProductIds }).catch(() => {});
        await db.query('DELETE FROM ProductReviews WHERE ProductId = ANY(@pids::int[])', { pids: state.createdProductIds }).catch(() => {});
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
      if (state.createdCouponIds.length > 0) {
        await db.query('DELETE FROM coupon_usages WHERE coupon_id = ANY(@cids::int[])', { cids: state.createdCouponIds }).catch(() => {});
        await db.query('DELETE FROM Coupons WHERE CouponId = ANY(@cids::int[])', { cids: state.createdCouponIds }).catch(() => {});
      }
      if (state.createdAdIds.length > 0) {
        await db.query('DELETE FROM store_ads WHERE id = ANY(@aids::int[])', { aids: state.createdAdIds }).catch(() => {});
      }
      if (state.restoredAppearance) {
        const settingsSvc = require('../services/settingsService');
        await settingsSvc.update({
          store_theme_config: state.restoredAppearance.store_theme_config,
          store_menu_config: state.restoredAppearance.store_menu_config
        }).catch(() => {});
      }
      if (state.preTestMaxAuditId !== null) {
        await db.query('DELETE FROM admin_audit_logs WHERE id > @maxId', { maxId: state.preTestMaxAuditId });
      }
      await db.query(`
        UPDATE Users
        SET pin_failed_attempts = 0,
            pin_locked_until = NULL
        WHERE LOWER(TRIM(Email)) IN ('quocthinh.admin@minigt.vn', 'dinhnam.admin@minigt.vn')
      `);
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
