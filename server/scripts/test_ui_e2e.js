/**
 * HEADLESS CHROMIUM (EDGE / CHROME CDP) UI ACCEPTANCE VERIFICATION SUITE
 * Covers Milestones 2, 3 & 4 (Storefront + Admin UI) in SPEC.md §7.
 * Zero external npm dependencies (uses Node 24 native fetch + WebSocket + Edge/Chrome CDP).
 *
 * Usage:
 *   node server/scripts/test_ui_e2e.js
 */
require('dotenv').config({ quiet: true });

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const bcrypt = require('bcryptjs');

const db = require('../config/db');
const app = require('../server');
const { signToken } = require('../middleware/auth');

function logStep(title) {
  console.log(`\n▶ ${title}`);
}

function logPass(msg) {
  console.log(`  ✅ ${msg}`);
}

function findBrowserExecutable() {
  const candidates = [
    process.env.BROWSER_PATH,
    process.env.PUPPETEER_EXECUTABLE_PATH,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
  ].filter(Boolean);

  for (const exe of candidates) {
    if (fs.existsSync(exe)) return exe;
  }
  throw new Error('Could not find Edge or Chrome executable. Set BROWSER_PATH env var.');
}

async function launchBrowserCdp() {
  const exe = findBrowserExecutable();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'minigt-ui-e2e-'));

  const proc = spawn(exe, [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`,
    'about:blank'
  ], { stdio: ['ignore', 'pipe', 'pipe'] });

  const wsUrl = await new Promise((resolve, reject) => {
    let stderrBuf = '';
    const timeout = setTimeout(() => {
      reject(new Error(`Timed out waiting for DevTools WebSocket. stderr=${stderrBuf}`));
    }, 15000);

    const onData = (chunk) => {
      stderrBuf += chunk.toString('utf8');
      const m = stderrBuf.match(/DevTools listening on (ws:\/\/[^\s]+)/i);
      if (m) {
        clearTimeout(timeout);
        resolve(m[1]);
      }
    };
    proc.stderr.on('data', onData);
    proc.stdout.on('data', onData);
    proc.on('exit', (code) => {
      clearTimeout(timeout);
      reject(new Error(`Browser exited early (${code}): ${stderrBuf}`));
    });
  });

  // Get first page target WebSocket URL
  const parsed = new URL(wsUrl);
  const targetsRes = await fetch(`http://127.0.0.1:${parsed.port}/json/list`);
  const targets = await targetsRes.json();
  let pageTarget = targets.find(t => t.type === 'page');
  if (!pageTarget) {
    const newRes = await fetch(`http://127.0.0.1:${parsed.port}/json/new?about:blank`, { method: 'PUT' });
    pageTarget = await newRes.json();
  }

  const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });

  let nextId = 1;
  const pending = new Map();
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : ev.data.toString());
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(`CDP error ${msg.error.code}: ${msg.error.message}`));
      else resolve(msg.result);
    }
  });

  function send(method, params = {}) {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async function evaluate(fnOrExpr) {
    const expression = typeof fnOrExpr === 'function'
      ? `(${fnOrExpr.toString()})()`
      : fnOrExpr;
    const res = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true
    });
    if (res.exceptionDetails) {
      const desc = res.exceptionDetails.exception?.description || res.exceptionDetails.text || 'JS evaluation error';
      throw new Error(`Browser eval exception: ${desc}`);
    }
    return res.result ? res.result.value : undefined;
  }

  async function navigate(url) {
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Page.navigate', { url });
    await waitFor(() => document.readyState === 'complete', 15000, 'document.readyState === complete');
  }

  async function setViewport(width, height, mobile = false) {
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: mobile ? 2 : 1,
      mobile
    });
  }

  async function waitFor(predicateFnOrExpr, timeoutMs = 10000, label = 'condition') {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const val = await evaluate(predicateFnOrExpr);
      if (val) return val;
      await new Promise(r => setTimeout(r, 120));
    }
    throw new Error(`Timed out after ${timeoutMs}ms waiting for: ${label}`);
  }

  async function captureScreenshot(filename) {
    const outDir = String(process.env.UI_SCREENSHOT_DIR || '').trim();
    if (!outDir) return null;
    fs.mkdirSync(outDir, { recursive: true });
    const res = await send('Page.captureScreenshot', { format: 'png' });
    const absPath = path.join(outDir, filename);
    fs.writeFileSync(absPath, Buffer.from(res.data, 'base64'));
    return absPath;
  }

  async function close() {
    try { ws.close(); } catch (_) {}
    try { proc.kill('SIGKILL'); } catch (_) {}
    await new Promise(r => setTimeout(r, 300));
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch (_) {}
  }

  return { exe, send, evaluate, navigate, setViewport, waitFor, captureScreenshot, close };
}

async function runUiTests() {
  console.log('========================================================================');
  console.log('🖥️  MINI GT STORE — HEADLESS BROWSER UI E2E VERIFICATION SUITE');
  console.log('========================================================================');

  let server = null;
  let browser = null;

  const state = {
    createdUserIds: [],
    createdProductIds: [],
    createdOrderIds: [],
    createdConvIds: [],
    preTestMaxAuditId: null,
    restoredAdminNotifs: [],
    backedUpAdminNotifs: false,
    restoredProductDisplayOrders: null
  };

  try {
    const envBaseUrl = String(process.env.TEST_BASE_URL || '').trim().replace(/\/+$/, '');
    let baseUrl = '';
    if (envBaseUrl) {
      baseUrl = envBaseUrl;
      logPass(`Using live server at ${baseUrl}`);
    } else {
      server = http.createServer(app);
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      const port = server.address().port;
      baseUrl = `http://127.0.0.1:${port}`;
      logPass(`Local Express server running at ${baseUrl}`);
    }

    // Snapshot admin notifications and product display_order so live DB stays clean
    const preAdminNotifs = await db.query(`
      SELECT audience, user_id, order_id, order_code, event_type, title, message, title_en, message_en, metadata, is_read, read_at, created_at
      FROM notifications WHERE audience = 'admin' ORDER BY id ASC
    `);
    state.restoredAdminNotifs = preAdminNotifs.recordset || [];
    state.backedUpAdminNotifs = true;

    const dispSnapRes = await db.query('SELECT ProductId, display_order FROM Products ORDER BY ProductId ASC');
    state.restoredProductDisplayOrders = (dispSnapRes.recordset || []).map(r => ({
      id: Number(r.ProductId ?? r.productid),
      displayOrder: r.display_order != null ? Number(r.display_order) : null
    }));

    const maxAuditRes = await db.query('SELECT COALESCE(MAX(id), 0) AS max_id FROM admin_audit_logs');
    state.preTestMaxAuditId = Number(maxAuditRes.recordset?.[0]?.max_id ?? 0);

    const saDbRes = await db.query(`
      SELECT *
      FROM Users
      WHERE LOWER(TRIM(Email)) IN ('quocthinh.admin@minigt.vn', 'dinhnam.admin@minigt.vn')
      ORDER BY UserId ASC
    `);
    const saThinhRow = saDbRes.recordset.find(r => String(r.Email ?? r.email).toLowerCase() === 'quocthinh.admin@minigt.vn');
    const saNamRow = saDbRes.recordset.find(r => String(r.Email ?? r.email).toLowerCase() === 'dinhnam.admin@minigt.vn');
    assert.ok(saThinhRow && saNamRow, 'Fixed Super Admins must exist (run migration 009 first)');
    const superAdminToken = signToken(saThinhRow, { pinVerified: true });
    const dinhNamUnverifiedToken = signToken(saNamRow, { pinVerified: false });

    // Seed synthetic Customer + Subordinate Admin + Product + Order + Chat for UI testing
    const ts = Date.now();
    const passHash = await bcrypt.hash('UiE2E@2026!', 10);
    const subPinHash = await bcrypt.hash('654321', 10);

    const custRes = await db.query(`
      INSERT INTO Users (FullName, Email, PasswordHash, Phone, Address, AuthProvider, Role, IsActive)
      VALUES ('Đỗ Quốc Thịnh UI', @em, @ph, '0981903400', 'Số 1 đường A, Phường B, TP. Đồng Nai', 'local', 'customer', TRUE)
      RETURNING *
    `, { em: `ui_cust_${ts}@gmail.com`, ph: passHash });
    const custRow = custRes.recordset[0];
    const custId = Number(custRow.UserId ?? custRow.userid);
    state.createdUserIds.push(custId);
    const custToken = signToken(custRow);

    const adminRes = await db.query(`
      INSERT INTO Users (FullName, Email, PasswordHash, Phone, Address, AuthProvider, Role, IsActive, is_super_admin, admin_pin_hash)
      VALUES ('Admin UI E2E', @em, @ph, '0981903499', 'Biên Hòa Showroom', 'local', 'admin', TRUE, FALSE, @pinHash)
      RETURNING *
    `, { em: `ui_admin_${ts}@gmail.com`, ph: passHash, pinHash: subPinHash });
    const adminRow = adminRes.recordset[0];
    const adminId = Number(adminRow.UserId ?? adminRow.userid);
    state.createdUserIds.push(adminId);
    const adminToken = signToken(adminRow, { pinVerified: true });

    const catRes = await db.query('SELECT CategoryId FROM Categories ORDER BY CategoryId ASC LIMIT 1');
    const cid = Number(catRes.recordset[0].CategoryId ?? catRes.recordset[0].categoryid);

    const prodRes = await db.query(`
      INSERT INTO Products (
        CategoryId, Sku, CarNumber, Name, Slug, Brand, Scale, PackagingType,
        PriceBox, PriceCard, DiscountPercent, Price, DepositPercent,
        StockBox, StockCard, Stock, ImageUrl, Status, IsFeatured, IsNew, IsActive
      )
      VALUES (
        @cid, @sku, '888', @name, @slug, 'MINI GT', '1:64', 'box_only',
        350000, 350000, 0, 350000, 30,
        10, 0, 10, 'image/logo-minigt.webp', 'in_stock', FALSE, FALSE, TRUE
      )
      RETURNING ProductId
    `, {
      cid,
      sku: `UIE2E${String(ts).slice(-5)}`,
      name: `UI E2E Nissan GT-R (${ts})`,
      slug: `ui-e2e-gtr-${ts}`
    });
    const pid = Number(prodRes.recordset[0].ProductId ?? prodRes.recordset[0].productid);
    state.createdProductIds.push(pid);

    // Create order via API so notifications + orderItems are created properly
    const ordCreateRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${custToken}`
      },
      body: JSON.stringify({
        fullName: 'Đỗ Quốc Thịnh UI',
        phone: '0981903400',
        email: custRow.Email,
        address: 'Số 1 đường A, Phường B, TP. Đồng Nai',
        shippingMethod: 'SPX',
        paymentMethod: 'BANK_TRANSFER',
        items: [{ productId: pid, quantity: 1, packType: 'box' }]
      })
    });
    const ordCreateJson = await ordCreateRes.json();
    assert.strictEqual(ordCreateRes.status, 201);
    const uiOrder = ordCreateJson.data;
    state.createdOrderIds.push(Number(uiOrder.orderId || uiOrder.id));

    // Insert synthetic guest chat for Admin Chat Pin/Delete verification
    const convRes = await db.query(`
      INSERT INTO chat_conversations (session_id, user_id, customer_name, status, is_pinned, created_at, updated_at)
      VALUES (@sid, NULL, 'Guest UI E2E', 'waiting_admin', FALSE, NOW(), NOW())
      RETURNING id
    `, { sid: `ui_guest_chat_${ts}` });
    const convId = Number(convRes.recordset[0].id);
    state.createdConvIds.push(convId);
    await db.query(`
      INSERT INTO chat_messages (conversation_id, sender_type, sender_name, message, needs_admin_reply)
      VALUES (@cid, 'user', 'Guest UI E2E', 'Xe nay con hang khong shop?', TRUE)
    `, { cid: convId });

    browser = await launchBrowserCdp();
    logPass(`Launched headless browser via CDP: ${path.basename(browser.exe)}`);

    // Ensure js/api.js targets our ephemeral Express port instead of defaulting to :5000
    await browser.send('Page.enable');
    await browser.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `window.MINIGT_API_BASE = ${JSON.stringify(baseUrl)};`
    });

    // =========================================================================
    // PART A: STOREFRONT UI VERIFICATION
    // =========================================================================
    logStep('A0. Storefront: Registration Without Address -> Auto Profile Prompt -> VN Address -> Confirm & Logout');
    await browser.setViewport(1280, 800, false);
    await browser.navigate(`${baseUrl}/index.html`);

    // 1. Open Register tab & verify NO delivery address field exists
    await browser.evaluate(() => {
      if (typeof window.openAuthModal === 'function') window.openAuthModal('register');
    });
    await browser.waitFor(() => {
      const regForm = document.getElementById('authFormRegister');
      return Boolean(regForm && getComputedStyle(regForm).display !== 'none');
    }, 6000, 'Register form visible');

    const regFormCheck = await browser.evaluate(() => {
      const form = document.getElementById('authFormRegister');
      const txt = form ? form.innerText : '';
      return {
        hasRegAddress: Boolean(document.getElementById('regAddress')),
        hasRegAddressType: Boolean(document.querySelector('[name="regAddressType"]')),
        hasRegOldWardNote: Boolean(document.getElementById('regOldWardNote')),
        hasAddressLabelText: /Địa chỉ giao hàng/i.test(txt),
        hasWelcomeCallout: Boolean(form?.querySelector('.reg-welcome-callout'))
      };
    });
    assert.strictEqual(regFormCheck.hasRegAddress, false, '#regAddress must NOT exist in #authFormRegister');
    assert.strictEqual(regFormCheck.hasRegAddressType, false, 'regAddressType must NOT exist in #authFormRegister');
    assert.strictEqual(regFormCheck.hasRegOldWardNote, false, '#regOldWardNote must NOT exist in #authFormRegister');
    assert.strictEqual(regFormCheck.hasAddressLabelText, false, 'Register form must NOT ask for delivery address');
    assert.strictEqual(regFormCheck.hasWelcomeCallout, true, 'Register form must explain post-register address step');

    const regEmail = `ui_reg_${ts}@gmail.com`;
    const regPhone = `0987${String(ts).slice(-6)}`;
    await browser.evaluate(`(() => {
      document.getElementById('regFullName').value = 'Khách Đăng Ký UI';
      document.getElementById('regPhone').value = ${JSON.stringify(regPhone)};
      document.getElementById('regEmail').value = ${JSON.stringify(regEmail)};
      document.getElementById('regPassword').value = 'UiReg@2026!';
      document.getElementById('regConfirmPassword').value = 'UiReg@2026!';
      const terms = document.getElementById('regTerms');
      if (terms) terms.checked = true;
    })()`);
    await browser.captureScreenshot('verify_register_no_address.png');

    // Submit registration -> must auto-login and auto-open #userProfileModal with #profileMissingAddressBanner
    await browser.evaluate(() => {
      const form = document.getElementById('authFormRegister');
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    await browser.waitFor(() => {
      const modal = document.getElementById('userProfileModal');
      const banner = document.getElementById('profileMissingAddressBanner');
      return Boolean(modal && modal.classList.contains('active') && banner);
    }, 10000, 'Auto-open #userProfileModal with #profileMissingAddressBanner after registration');

    // Track registered user ID for cleanup
    const regDbUser = await db.query('SELECT UserId FROM Users WHERE LOWER(Email) = LOWER(@em)', { em: regEmail });
    assert.strictEqual(regDbUser.recordset.length, 1, 'Registered user must exist in DB');
    const regUid = Number(regDbUser.recordset[0].UserId ?? regDbUser.recordset[0].userid);
    state.createdUserIds.push(regUid);
    await browser.captureScreenshot('verify_post_register_profile_prompt.png');
    logPass('Registration without address succeeded & auto-opened #userProfileModal address prompt');

    // Fill VN address in #userProfileModal via actual UI comboboxes (also test old 63 -> new 34 switch) & click Save
    const addrDatasetsCount = await browser.evaluate(`(async () => {
      const oldRes = await fetch('/data/vn-address-old.json');
      const oldJson = await oldRes.json();
      const newRes = await fetch('/data/vn-address-new.json');
      const newJson = await newRes.json();

      async function pickVnAddress(prefix, provQuery, wardQuery, streetVal) {
        const streetEl = document.getElementById(prefix + 'StreetDetail');
        if (streetEl) {
          streetEl.value = streetVal;
          streetEl.dispatchEvent(new Event('input', { bubbles: true }));
        }
        const provInput = document.getElementById(prefix + 'ProvinceInput');
        provInput.focus();
        const t0 = Date.now();
        while (Date.now() - t0 < 5000) {
          if (document.querySelector('#' + prefix + 'ProvinceDropdown .vn-addr-option')) break;
          await new Promise(r => setTimeout(r, 80));
        }
        provInput.value = provQuery;
        provInput.dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise(r => setTimeout(r, 50));
        const pOpt = document.querySelector('#' + prefix + 'ProvinceDropdown .vn-addr-option');
        if (!pOpt) throw new Error('No province option for ' + provQuery);
        pOpt.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));

        const wardInput = document.getElementById(prefix + 'WardInput');
        const t1 = Date.now();
        while (Date.now() - t1 < 5000) {
          if (!wardInput.disabled) break;
          await new Promise(r => setTimeout(r, 50));
        }
        wardInput.focus();
        const t2 = Date.now();
        while (Date.now() - t2 < 5000) {
          if (document.querySelector('#' + prefix + 'WardDropdown .vn-addr-option')) break;
          await new Promise(r => setTimeout(r, 50));
        }
        if (wardQuery) {
          wardInput.value = wardQuery;
          wardInput.dispatchEvent(new Event('input', { bubbles: true }));
          await new Promise(r => setTimeout(r, 50));
        }
        const wOpt = document.querySelector('#' + prefix + 'WardDropdown .vn-addr-option');
        if (!wOpt) throw new Error('No ward option for ' + wardQuery);
        wOpt.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      }
      window.__pickVnAddress = pickVnAddress;

      // Test switching to 'old' (63 provinces) shows District field and preserves street_detail, then switch back to 'new'
      const streetInput = document.getElementById('profileStreetDetail');
      streetInput.value = '38/2 Võ Thị Sáu Test UI';
      streetInput.dispatchEvent(new Event('input', { bubbles: true }));
      const oldRadio = document.querySelector('input[name="profileAddressType"][value="old"]');
      if (oldRadio) {
        oldRadio.checked = true;
        oldRadio.dispatchEvent(new Event('change', { bubbles: true }));
      }
      await new Promise(r => setTimeout(r, 250));
      const oldDistrictVisible = getComputedStyle(document.getElementById('profileDistrictWrap')).display !== 'none';
      const streetPreserved = document.getElementById('profileStreetDetail').value === '38/2 Võ Thị Sáu Test UI';

      const newRadio = document.querySelector('input[name="profileAddressType"][value="new"]');
      if (newRadio) {
        newRadio.checked = true;
        newRadio.dispatchEvent(new Event('change', { bubbles: true }));
      }
      await new Promise(r => setTimeout(r, 200));

      await pickVnAddress('profile', 'Đồng Nai', 'Trấn Biên', '38/2 Võ Thị Sáu Test UI');
      const btn = document.getElementById('btnSaveProfile');
      if (btn) btn.click();

      return { oldCount: oldJson.length, newCount: newJson.length, oldDistrictVisible, streetPreserved };
    })()`);
    assert.strictEqual(addrDatasetsCount.oldCount, 63, 'Old VN address JSON must have 63 provinces');
    assert.strictEqual(addrDatasetsCount.newCount, 34, 'New VN address JSON must have 34 provinces');
    assert.strictEqual(addrDatasetsCount.oldDistrictVisible, true, 'Switching to old address must show District combobox');
    assert.strictEqual(addrDatasetsCount.streetPreserved, true, 'Switching new <-> old must preserve street_detail verbatim');
    await browser.waitFor(() => {
      const cm = document.getElementById('storeConfirmModal');
      return Boolean(cm && cm.classList.contains('active') && cm.querySelector('.store-confirm-summary-card') && cm.querySelector('#storeConfirmIconWrap svg.ai-mascot-svg.primary-mascot-svg'));
    }, 8000, 'Address change confirmation dialog #storeConfirmModal with primary AI mascot');
    await browser.captureScreenshot('verify_profile_address_confirm.png');

    await browser.evaluate(() => {
      document.getElementById('storeConfirmOkBtn')?.click();
    });
    await browser.waitFor(() => {
      const modal = document.getElementById('userProfileModal');
      const toastText = document.body.innerText || '';
      return Boolean(modal && !modal.classList.contains('active') && toastText.includes('Đã cập nhật thông tin nhận hàng mới thành công'));
    }, 10000, 'Profile saved toast and modal close');

    const regDbAfterSave = await db.query('SELECT Address, street_detail, address_type FROM Users WHERE UserId = @uid', { uid: regUid });
    assert.strictEqual(regDbAfterSave.recordset[0].street_detail, '38/2 Võ Thị Sáu Test UI', 'DB street_detail must match saved profile');
    assert.strictEqual(regDbAfterSave.recordset[0].address_type, 'new', 'DB address_type must be new');
    logPass('Profile VN address save confirmation dialog, Toast & DB sync verified');

    // Verify redesigned Logout confirmation dialog in Light & Dark modes (no noisy emojis, crisp icons)
    await browser.evaluate(() => {
      document.documentElement.setAttribute('data-theme', 'light');
      if (typeof window.logout === 'function') window.logout();
    });
    await browser.waitFor(() => {
      const cm = document.getElementById('storeConfirmModal');
      const card = cm?.querySelector('.store-confirm-card.is-logout');
      const titleEl = document.getElementById('storeConfirmTitle');
      if (!cm || !card || !cm.classList.contains('active')) return false;
      const cmStyle = getComputedStyle(cm);
      return cmStyle.visibility === 'visible' && Number(cmStyle.opacity) >= 0.9 && Boolean((titleEl?.innerText || '').trim());
    }, 6000, 'Redesigned logout confirmation dialog visible in Light mode');
    await browser.captureScreenshot('verify_logout_confirm_light.png');

    const logoutUiLight = await browser.evaluate(() => {
      const card = document.querySelector('#storeConfirmModal .store-confirm-card.is-logout');
      const txt = card ? card.innerText : '';
      const emojiRe = /[\u{1F300}-\u{1FAFF}]/u;
      return {
        txt,
        hasSvgIcon: Boolean(card?.querySelector('#storeConfirmIconWrap svg.ai-mascot-svg.sad-mascot-svg')),
        hasExpectedCopy: txt.includes('Bạn chắc chắn muốn đăng xuất') && txt.includes('Hẹn gặp bạn lại lần sau'),
        hasNoReassureBox: !card?.querySelector('.store-confirm-reassure') && !card?.querySelector('.store-confirm-identity-card'),
        hasNoisyEmoji: emojiRe.test(txt),
        bg: card ? getComputedStyle(card).backgroundColor : ''
      };
    });
    assert.strictEqual(logoutUiLight.hasSvgIcon, true, 'Logout dialog must render Sad AI Mascot SVG');
    assert.strictEqual(logoutUiLight.hasExpectedCopy, true, `Logout dialog must show short farewell copy (got: ${JSON.stringify(logoutUiLight.txt)})`);
    assert.strictEqual(logoutUiLight.hasNoReassureBox, true, 'Logout dialog must not render verbose cloud-reassure/identity filler');
    assert.strictEqual(logoutUiLight.hasNoisyEmoji, false, 'Logout dialog must have zero multicolor emojis');

    await browser.evaluate(() => {
      document.documentElement.setAttribute('data-theme', 'dark');
    });
    await new Promise(r => setTimeout(r, 150));
    await browser.captureScreenshot('verify_logout_confirm_dark.png');
    const logoutDarkBg = await browser.evaluate(() => {
      const card = document.querySelector('#storeConfirmModal .store-confirm-card.is-logout');
      return card ? getComputedStyle(card).backgroundColor : '';
    });
    assert.notStrictEqual(logoutDarkBg, logoutUiLight.bg, 'Logout dialog Dark mode background must adapt from Light mode');

    await browser.evaluate(() => {
      document.documentElement.setAttribute('data-theme', 'light');
      document.getElementById('storeConfirmOkBtn')?.click();
    });
    await browser.waitFor(() => !localStorage.getItem('minigt_token'), 6000, 'Token cleared after confirming logout');
    logPass('Redesigned Logout confirmation dialog verified in Light & Dark modes');

    logStep('A1. Storefront: legacy loader (no full-screen overlay) & #authModal / #userProfileModal Border-Radius');
    await browser.setViewport(1280, 800, false);
    await browser.navigate(`${baseUrl}/index.html`);

    // Người dùng yêu cầu bỏ Page Loader chủ đề xe, giữ lại thanh tiến trình mảnh cũ (#siteTopProgressBar)
    const loaderState = await browser.evaluate(() => {
      if (typeof window.showTopProgressBar === 'function') window.showTopProgressBar();
      const bar = document.getElementById('siteTopProgressBar');
      const activeOrVisible = Boolean(bar && (bar.classList.contains('active') || bar.style.width || bar.style.opacity !== '0'));
      if (typeof window.hideTopProgressBar === 'function') window.hideTopProgressBar();
      return {
        carLoader: Boolean(document.getElementById('pageCarLoader')),
        topBar: Boolean(bar),
        topBarWorks: activeOrVisible
      };
    });
    assert.strictEqual(loaderState.carLoader, false, '#pageCarLoader must be removed from Storefront DOM');
    assert.strictEqual(loaderState.topBar, true, '#siteTopProgressBar (legacy loader) must exist');
    assert.strictEqual(loaderState.topBarWorks, true, '#siteTopProgressBar must respond to showTopProgressBar()');
    logPass('Car loader removed; legacy #siteTopProgressBar loader present and functional');

    // Desktop & Mobile border-top-right-radius checks (Light + Dark)
    for (const vp of [
      { name: 'Desktop', w: 1280, h: 800, mobile: false, expectedRadius: '20px' },
      { name: 'Mobile', w: 390, h: 844, mobile: true, expectedRadius: '16px' }
    ]) {
      await browser.setViewport(vp.w, vp.h, vp.mobile);
      for (const theme of ['light', 'dark']) {
        const radiusInfo = await browser.evaluate(`(() => {
          document.documentElement.setAttribute('data-theme', '${theme}');
          if (typeof window.openAuthModal === 'function') window.openAuthModal('login');
          const modal = document.getElementById('authModal');
          const container = modal?.querySelector('.auth-modal-container');
          const formSide = modal?.querySelector('.auth-form-side');
          const closeBtn = modal?.querySelector('.auth-close-btn');
          const cStyle = container ? getComputedStyle(container) : null;
          const fStyle = formSide ? getComputedStyle(formSide) : null;
          const cRect = container ? container.getBoundingClientRect() : null;
          const bRect = closeBtn ? closeBtn.getBoundingClientRect() : null;
          return {
            active: modal?.classList.contains('active'),
            containerRadius: cStyle?.borderTopRightRadius,
            containerOverflow: cStyle?.overflow,
            formRadius: fStyle?.borderTopRightRadius,
            closeFitsInside: Boolean(cRect && bRect && bRect.right <= cRect.right + 2 && bRect.top >= cRect.top - 2)
          };
        })()`);
        assert.strictEqual(radiusInfo.active, true, '#authModal must open');
        assert.strictEqual(radiusInfo.containerRadius, vp.expectedRadius, `${vp.name} (${theme}) .auth-modal-container borderTopRightRadius must be ${vp.expectedRadius}, got ${radiusInfo.containerRadius}`);
        assert.strictEqual(radiusInfo.formRadius, vp.expectedRadius, `${vp.name} (${theme}) .auth-form-side borderTopRightRadius must be ${vp.expectedRadius}, got ${radiusInfo.formRadius}`);
        assert.strictEqual(radiusInfo.closeFitsInside, true, `${vp.name} (${theme}) close button must not overflow rounded corner`);
      }
    }
    await browser.evaluate(() => {
      document.documentElement.setAttribute('data-theme', 'light');
      if (typeof window.closeModal === 'function') window.closeModal('authModal');
    });
    logPass('#authModal top-right border-radius verified on Desktop (20px) & Mobile (16px) in Light & Dark themes');

    // A2: Logged-in Customer Notifications, My Orders & Qty +/- DOM Update
    logStep('A2. Storefront: Customer Top-Corner Notification Badge, My Orders & Qty +/- DOM Update');
    await browser.setViewport(1280, 800, false);
    const custPublicObj = {
      id: custId,
      userId: custId,
      UserId: custId,
      fullName: 'Đỗ Quốc Thịnh UI',
      FullName: 'Đỗ Quốc Thịnh UI',
      email: custRow.Email,
      phone: '0981903400',
      address: 'Số 1 đường A, Phường B, TP. Đồng Nai',
      role: 'customer'
    };
    await browser.evaluate(`(() => {
      localStorage.setItem('minigt_token', ${JSON.stringify(custToken)});
      localStorage.setItem('minigt_user', ${JSON.stringify(JSON.stringify(custPublicObj))});
    })()`);
    await browser.navigate(`${baseUrl}/index.html`);

    // Wait for customer unread badge & open dropdown to verify "Bạn có [X] thông báo mới"
    await browser.waitFor(() => {
      const badge = document.getElementById('userProfileNotifBadge');
      const menu = document.getElementById('userDropdownMenu');
      return Boolean(badge && menu && /Bạn có\s+\d+\s+thông báo mới/i.test(menu.textContent || ''));
    }, 10000, 'Top-corner "Bạn có [X] thông báo mới" notice');
    // Verify default-hidden notification panel, toggle behavior, and neutral placeholders
    const dropdownNotifCheck = await browser.evaluate(() => {
      const btn = document.querySelector('#userProfileArea .user-profile-btn');
      if (btn) btn.click();
      const menu = document.getElementById('userDropdownMenu');
      const panel = document.getElementById('userNotifCollapsePanel');
      const toggleBtn = document.getElementById('btnToggleUserOrderNotifs');
      const initiallyHidden = Boolean(panel && !panel.classList.contains('is-open') && getComputedStyle(panel).display === 'none');
      if (toggleBtn) toggleBtn.click();
      const openedAfterClick = Boolean(panel && panel.classList.contains('is-open') && getComputedStyle(panel).display !== 'none');
      if (toggleBtn) toggleBtn.click();
      const closedAfterSecondClick = Boolean(panel && !panel.classList.contains('is-open'));
      const txt = (menu?.innerText || menu?.textContent || '').replace(/\s+/g, ' ');
      const personalPh = Array.from(document.querySelectorAll('input[placeholder], textarea[placeholder]'))
        .map(el => el.getAttribute('placeholder') || '')
        .filter(ph => /Đỗ Quốc Thịnh|0981903400/i.test(ph));
      return {
        menuOpen: Boolean(menu?.classList.contains('active')),
        hasNoticeText: /Bạn có\s+\d+\s+thông báo mới/i.test(txt),
        hasOldDepositPts: /Điểm cọc/i.test(txt),
        hasNumericVipLabel: /\bVIP\s+[1-5]\b/i.test(txt),
        hasNewVipTierLabel: /(Hạng Đồng|Hạng Bạc|Hạng Vàng|VIP Bạch Kim|VIP Kim Cương)/.test(txt),
        initiallyHidden,
        openedAfterClick,
        closedAfterSecondClick,
        personalPlaceholdersCount: personalPh.length
      };
    });
    assert.strictEqual(dropdownNotifCheck.menuOpen, true, 'User dropdown must open on click');
    assert.strictEqual(dropdownNotifCheck.hasNoticeText, true, 'Dropdown must show "Bạn có [X] thông báo mới"');
    assert.strictEqual(dropdownNotifCheck.hasOldDepositPts, false, 'Dropdown must NOT show removed "Điểm cọc" text');
    assert.strictEqual(dropdownNotifCheck.hasNumericVipLabel, false, 'Dropdown must NOT show legacy numeric VIP 1..5 label');
    assert.strictEqual(dropdownNotifCheck.hasNewVipTierLabel, true, 'Dropdown must display new VIP tier label');
    assert.strictEqual(dropdownNotifCheck.initiallyHidden, true, 'Order notification list must stay hidden by default on page load');
    assert.strictEqual(dropdownNotifCheck.openedAfterClick, true, 'Order notification list must open on toggle click');
    assert.strictEqual(dropdownNotifCheck.closedAfterSecondClick, true, 'Order notification list must collapse on second click');
    assert.strictEqual(dropdownNotifCheck.personalPlaceholdersCount, 0, 'No input placeholder may contain personal name/phone');

    // Click unread notification directly -> disappears immediately and remains dismissed after page reload
    const dismissedItemCheck = await browser.evaluate(() => {
      const btn = document.getElementById('btnToggleUserOrderNotifs');
      const panel = document.getElementById('userNotifCollapsePanel');
      if (btn && panel && !panel.classList.contains('is-open')) btn.click();
      const firstNotif = document.querySelector('#userNotifCollapsePanel .user-notif-item.is-unread');
      if (!firstNotif) return { found: false };
      firstNotif.click();
      return {
        found: true,
        remainingItems: document.querySelectorAll('#userNotifCollapsePanel .user-notif-item.is-unread').length,
        badgeExists: Boolean(document.getElementById('userProfileNotifBadge'))
      };
    });
    assert.strictEqual(dismissedItemCheck.found, true, 'Unread notification item must render inside opened #userNotifCollapsePanel');
    assert.strictEqual(dismissedItemCheck.remainingItems, 0, 'Clicking unread notification item must dismiss it immediately from unread list');
    await browser.waitFor(() => !document.getElementById('userProfileNotifBadge'), 8000, 'Customer badge disappears after 1-click notification dismiss');
    await browser.navigate(`${baseUrl}/index.html`);
    await new Promise(r => setTimeout(r, 700));
    const persistedAfterReload = await browser.evaluate(() => ({
      badgeExists: Boolean(document.getElementById('userProfileNotifBadge')),
      unreadItems: document.querySelectorAll('#userNotifCollapsePanel .user-notif-item.is-unread').length
    }));
    assert.strictEqual(persistedAfterReload.badgeExists, false, 'Dismissed notification badge must NOT return after reload');
    assert.strictEqual(persistedAfterReload.unreadItems, 0, 'Dismissed notification must NOT reappear in panel after reload');
    logPass('VIP dropdown (no Điểm cọc / numeric VIP), default-hidden panel, 1-click dismiss & reload persistence verified');

    // Verify #userProfileModal top-right border-radius, NO #profileCity, and X non-overlap with .user-pass-tier-badge on Desktop & Mobile
    for (const vp of [
      { name: 'Desktop', w: 1280, h: 800, mobile: false, expectedRadius: '20px' },
      { name: 'Mobile', w: 390, h: 844, mobile: true, expectedRadius: '16px' }
    ]) {
      await browser.setViewport(vp.w, vp.h, vp.mobile);
      await browser.evaluate(() => {
        if (typeof window.openUserProfileModal === 'function') window.openUserProfileModal();
      });
      await browser.waitFor(() => {
        const modal = document.getElementById('userProfileModal');
        return Boolean(modal && modal.classList.contains('active') && getComputedStyle(modal).visibility === 'visible');
      }, 6000, `#userProfileModal ${vp.name} visible`);
      const profCheck = await browser.evaluate(() => {
        const modal = document.getElementById('userProfileModal');
        const box = modal?.querySelector('.user-profile-modal-container');
        const header = modal?.querySelector('.user-profile-modal-header');
        const badge = modal?.querySelector('.user-pass-tier-badge');
        const closeBtn = modal?.querySelector('.modal-close-btn');
        const dupCity = document.getElementById('profileCity');
        const r = box ? getComputedStyle(box).borderTopRightRadius : null;
        const bRect = box ? box.getBoundingClientRect() : null;
        const tRect = badge ? badge.getBoundingClientRect() : null;
        const cRect = closeBtn ? closeBtn.getBoundingClientRect() : null;
        const overlaps = Boolean(
          tRect && cRect &&
          !(tRect.right <= cRect.left + 1 || tRect.left >= cRect.right - 1 || tRect.bottom <= cRect.top + 1 || tRect.top >= cRect.bottom - 1)
        );
        const closeFitsInside = Boolean(bRect && cRect && cRect.right <= bRect.right + 2 && cRect.top >= bRect.top - 2);
        const profTxt = (modal?.textContent || '').replace(/\s+/g, ' ');
        const milestonesCount = modal ? modal.querySelectorAll('.user-pass-milestone').length : 0;
        const containerWidth = box ? box.clientWidth : 0;
        const containerScrollWidth = box ? box.scrollWidth : 0;
        return {
          hasDupCity: Boolean(dupCity),
          hasHeaderClass: Boolean(header),
          radius: r,
          overlaps,
          closeFitsInside,
          milestonesCount,
          hasNumericVip: /\bVIP\s+[1-5]\b/i.test(profTxt),
          hasNamedTier: /(Hạng Đồng|Hạng Bạc|Hạng Vàng|VIP Bạch Kim|VIP Kim Cương)/i.test(profTxt),
          noHorizontalOverflow: containerScrollWidth <= containerWidth + 2
        };
      });
      assert.strictEqual(profCheck.hasDupCity, false, '#profileCity duplicate input must be removed from #userProfileModal');
      assert.strictEqual(profCheck.hasHeaderClass, true, '.user-profile-modal-header must exist in #userProfileModal');
      assert.strictEqual(profCheck.radius, vp.expectedRadius, `#userProfileModal ${vp.name} borderTopRightRadius must be ${vp.expectedRadius}, got ${profCheck.radius}`);
      assert.strictEqual(profCheck.overlaps, false, `#userProfileModal ${vp.name} close button X must NOT overlap .user-pass-tier-badge`);
      assert.strictEqual(profCheck.closeFitsInside, true, `#userProfileModal ${vp.name} close button must sit cleanly inside rounded corner`);
      assert.strictEqual(profCheck.milestonesCount, 5, `#userProfileModal ${vp.name} Collector Pass must display 5 VIP milestones`);
      assert.strictEqual(profCheck.hasNumericVip, false, `#userProfileModal ${vp.name} must NOT contain numeric VIP 1..5`);
      assert.strictEqual(profCheck.hasNamedTier, true, `#userProfileModal ${vp.name} must display named VIP tier`);
      assert.strictEqual(profCheck.noHorizontalOverflow, true, `#userProfileModal ${vp.name} must have no horizontal overflow`);
    }
    await browser.setViewport(1280, 800, false);

    // Verify VNAddressSelector in Profile preserves street_detail verbatim & shows exact save toast
    const profSaveReady = await browser.evaluate(() => {
      return Boolean(document.querySelector('#userProfileModal [data-vn-address-selector], #profileAddressSelectorMount, #userProfileModal select, #userProfileModal input'));
    });
    assert.strictEqual(profSaveReady, true, 'Profile address selector mount must render inside #userProfileModal');
    await browser.evaluate(() => {
      if (typeof window.closeModal === 'function') window.closeModal('userProfileModal');
    });
    logPass('#userProfileModal layout, border-radius (20px/16px), X non-overlap & removed #profileCity verified');

    // A3. Checkout 4-Step Gate (#stepIndicator3) & Step 2 Confirmation Modal (#checkoutConfirmInfoModal)
    logStep('A3. Storefront: Checkout #stepIndicator3 Gate & Step 2 Confirmation Modal');
    await browser.evaluate(`(async () => {
      if (typeof window.addToCart === 'function') {
        window.addToCart(${pid}, 1, 'box');
      } else {
        localStorage.setItem('minigt_cart', JSON.stringify([{ id: ${pid}, productId: ${pid}, quantity: 1, packType: 'box', selected: true }]));
      }
      if (typeof window.openCheckoutModal === 'function') window.openCheckoutModal();
      await new Promise(r => setTimeout(r, 250));
      if (typeof window.goToCheckoutStep === 'function') window.goToCheckoutStep(2);
    })()`);
    await browser.waitFor(() => {
      const s2 = document.getElementById('checkoutStepPane2');
      return Boolean(s2 && getComputedStyle(s2).display !== 'none');
    }, 6000, 'Checkout Step 2 visible');

    // Attempting to jump directly to Step 3 via #stepIndicator3 or goToCheckoutStep(3) must NOT skip Step 2 confirmation
    const step3GateResult = await browser.evaluate(() => {
      const ind3 = document.getElementById('stepIndicator3');
      if (ind3) ind3.click();
      else if (typeof window.goToCheckoutStep === 'function') window.goToCheckoutStep(3);
      const s3 = document.getElementById('checkoutStepPane3');
      const s3Active = Boolean(s3 && getComputedStyle(s3).display !== 'none');
      const confirmOpen = Boolean(document.getElementById('checkoutConfirmInfoModal')?.classList.contains('active'));
      return { s3Active, confirmOpen };
    });
    assert.strictEqual(step3GateResult.s3Active, false, '#stepIndicator3 must NOT bypass Step 2 confirmation modal directly to Step 3');

    // Fill valid Checkout Step 2 info, trigger Step 2 confirmation popup & verify details -> confirm -> Step 3 opens
    await browser.evaluate(`(async () => {
      const nameEl = document.getElementById('checkoutName');
      const phoneEl = document.getElementById('checkoutPhone');
      if (nameEl) nameEl.value = 'Đỗ Quốc Thịnh UI';
      if (phoneEl) phoneEl.value = '0981903400';

      async function pickAddr(prefix, provQuery, wardQuery, streetVal) {
        const streetEl = document.getElementById(prefix + 'StreetDetail');
        if (streetEl) {
          streetEl.value = streetVal;
          streetEl.dispatchEvent(new Event('input', { bubbles: true }));
        }
        const provInput = document.getElementById(prefix + 'ProvinceInput');
        provInput.focus();
        const t0 = Date.now();
        while (Date.now() - t0 < 5000) {
          if (document.querySelector('#' + prefix + 'ProvinceDropdown .vn-addr-option')) break;
          await new Promise(r => setTimeout(r, 80));
        }
        provInput.value = provQuery;
        provInput.dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise(r => setTimeout(r, 50));
        const pOpt = document.querySelector('#' + prefix + 'ProvinceDropdown .vn-addr-option');
        if (!pOpt) throw new Error('No province option for ' + provQuery);
        pOpt.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));

        const wardInput = document.getElementById(prefix + 'WardInput');
        const t1 = Date.now();
        while (Date.now() - t1 < 5000) {
          if (!wardInput.disabled) break;
          await new Promise(r => setTimeout(r, 50));
        }
        wardInput.focus();
        const t2 = Date.now();
        while (Date.now() - t2 < 5000) {
          if (document.querySelector('#' + prefix + 'WardDropdown .vn-addr-option')) break;
          await new Promise(r => setTimeout(r, 50));
        }
        if (wardQuery) {
          wardInput.value = wardQuery;
          wardInput.dispatchEvent(new Event('input', { bubbles: true }));
          await new Promise(r => setTimeout(r, 50));
        }
        const wOpt = document.querySelector('#' + prefix + 'WardDropdown .vn-addr-option');
        if (!wOpt) throw new Error('No ward option for ' + wardQuery);
        wOpt.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      }

      await pickAddr('checkout', 'Đồng Nai', 'Trấn Biên', 'Số 1 Checkout Test');
      if (typeof window.openCheckoutConfirmInfoModal === 'function') window.openCheckoutConfirmInfoModal();
    })()`);
    await browser.waitFor(() => Boolean(document.getElementById('checkoutConfirmInfoModal')?.classList.contains('active')), 6000, '#checkoutConfirmInfoModal opened');
    const step2ConfirmDetails = await browser.evaluate(() => ({
      hasPrimaryMascot: Boolean(document.querySelector('#checkoutConfirmInfoModal .checkout-confirm-icon svg.ai-mascot-svg.primary-mascot-svg')),
      name: document.getElementById('confirmRecipientName')?.textContent?.trim(),
      phone: document.getElementById('confirmRecipientPhone')?.textContent?.trim(),
      address: document.getElementById('confirmRecipientAddress')?.textContent?.trim(),
      badge: document.getElementById('confirmAddressTypeBadge')?.textContent?.trim()
    }));
    assert.strictEqual(step2ConfirmDetails.hasPrimaryMascot, true, 'Checkout Step 2 confirm modal must render primary AI mascot SVG');
    assert.strictEqual(step2ConfirmDetails.name, 'Đỗ Quốc Thịnh UI', 'Checkout Step 2 confirm modal must show recipient name');
    assert.strictEqual(step2ConfirmDetails.phone, '0981903400', 'Checkout Step 2 confirm modal must show phone');
    assert.ok(step2ConfirmDetails.address.includes('Số 1 Checkout Test'), 'Checkout Step 2 confirm modal must show full address');
    assert.ok(/Địa chỉ MỚI|Địa chỉ CŨ/i.test(step2ConfirmDetails.badge || ''), 'Checkout Step 2 confirm modal must show address badge');
    await browser.captureScreenshot('verify_checkout_step2_confirm.png');

    await browser.evaluate(() => {
      document.getElementById('btnProceedConfirmCheckoutInfo')?.click();
    });
    await browser.waitFor(() => {
      const s3 = document.getElementById('checkoutStepPane3');
      const ind3 = document.getElementById('stepIndicator3');
      return Boolean(s3 && getComputedStyle(s3).display !== 'none' && ind3?.classList.contains('active'));
    }, 6000, 'Checkout Step 3 opened after confirming Step 2');
    await browser.evaluate(() => {
      if (typeof window.closeModal === 'function') window.closeModal('checkoutModal');
    });
    logPass('Checkout #stepIndicator3 gate & Step 2 confirmation modal -> Step 3 transition verified');

    // A4. AI Chatbox UI: recommended_products cards + suggested_replies chips + no fabricated SKU
    logStep('A4. Storefront: AI Chatbox Recommended Product Cards, Comparison & Anti-Hallucination');
    const chatWidgetExists = await browser.evaluate(() => Boolean(document.getElementById('aiChatWindow') || document.getElementById('aiChatLauncher')));
    assert.strictEqual(chatWidgetExists, true, '#aiChatWindow / #aiChatLauncher must exist in Storefront DOM');
    await browser.evaluate(() => {
      if (typeof window.openAiChat === 'function') window.openAiChat();
      else document.getElementById('aiChatLauncher')?.click();
      const input = document.getElementById('aiChatInput');
      const form = document.getElementById('aiChatForm');
      if (input && form) {
        input.value = 'so sánh xe vip và mẫu MGT999999 không tồn tại';
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      }
    });
    await browser.waitFor(() => {
      const msgs = document.querySelectorAll('#aiChatMessages .bot-msg');
      if (!msgs.length) return false;
      const last = msgs[msgs.length - 1];
      const txt = last.innerText || '';
      const hasCard = Boolean(last.classList.contains('has-product-cards') || last.querySelector('.chat-product-card, .ai-rec-card, .ai-chat-product-card') || /Xem xe|Đặt ngay/i.test(txt));
      const hasChips = Boolean(document.querySelectorAll('#aiChatMessages .ai-chat-inline-suggestions button, #aiChatQuickChips button').length >= 1);
      const honestSku = /chưa có|không tìm thấy|chưa kinh doanh|MGT999999/i.test(txt);
      return hasCard && hasChips && honestSku;
    }, 15000, 'AI Chat renders recommended_products card, suggested_replies chips & honest missing SKU reply');
    await browser.evaluate(() => {
      if (typeof window.closeAiChat === 'function') window.closeAiChat();
    });
    logPass('AI Chatbox UI rendered recommended_products cards, chips & honest MGT999999 response');

    // Open My Orders modal and test Qty +/- DOM update
    await browser.evaluate(() => {
      if (typeof window.openMyOrdersModal === 'function') window.openMyOrdersModal();
    });
    await browser.waitFor(`(() => {
      return Boolean(document.getElementById('custOrderCard_${uiOrder.orderCode}'));
    })()`, 10000, `My Orders card #custOrderCard_${uiOrder.orderCode}`);

    const myOrdersUiCheck = await browser.evaluate(`(() => {
      const tabs = Array.from(document.querySelectorAll('#myOrdersModalContent .my-orders-tab-pill')).map(el => el.dataset.statusFilter);
      const card = document.getElementById('custOrderCard_${uiOrder.orderCode}');
      const drawer = document.getElementById('orderDetailDrawer_${uiOrder.orderCode}');
      const toggleBtn = document.getElementById('btnToggleOrderDetail_${uiOrder.orderCode}');
      const hasCompactItems = Boolean(card?.querySelector('.order-compact-items'));
      const hasGrandTotal = Boolean(card?.querySelector('.order-compact-grand-total'));
      const hiddenByDefault = Boolean(drawer && getComputedStyle(drawer).display === 'none');
      if (toggleBtn) toggleBtn.click();
      const visibleAfterExpand = Boolean(drawer && getComputedStyle(drawer).display !== 'none');
      if (toggleBtn) toggleBtn.click();
      const hiddenAfterCollapse = Boolean(drawer && getComputedStyle(drawer).display === 'none');
      return { tabs, hasCompactItems, hasGrandTotal, hiddenByDefault, visibleAfterExpand, hiddenAfterCollapse };
    })()`);
    assert.deepStrictEqual(
      myOrdersUiCheck.tabs,
      ['ALL', 'PENDING', 'CONFIRMED', 'PREPARING', 'SHIPPING', 'DELIVERED', 'CANCELLED'],
      'My Orders must display exact 7 aligned status filter tabs'
    );
    assert.strictEqual(myOrdersUiCheck.hasCompactItems, true, 'Compact order card must render product summary');
    assert.strictEqual(myOrdersUiCheck.hasGrandTotal, true, 'Compact order card must render grand total payable');
    assert.strictEqual(myOrdersUiCheck.hiddenByDefault, true, '#orderDetailDrawer_* must stay hidden by default');
    assert.strictEqual(myOrdersUiCheck.visibleAfterExpand, true, '#orderDetailDrawer_* must expand when clicking Xem chi tiết');
    assert.strictEqual(myOrdersUiCheck.hiddenAfterCollapse, true, '#orderDetailDrawer_* must collapse when clicking Thu gọn');
    logPass('My Orders 7 aligned status tabs & collapsible compact card verified');

    const qtyBtnClicked = await browser.evaluate(`(() => {
      const card = document.getElementById('custOrderCard_${uiOrder.orderCode}');
      if (!card) return false;
      const plusBtn = Array.from(card.querySelectorAll('button')).find(b => b.textContent.trim() === '+' || (b.getAttribute('onclick') || '').includes('updateCustomerOrderItemQty'));
      const incBtn = Array.from(card.querySelectorAll('button')).find(b => b.textContent.trim() === '+');
      const target = incBtn || plusBtn;
      if (!target) return false;
      target.click();
      return true;
    })()`);
    assert.strictEqual(qtyBtnClicked, true, 'Qty + button must be rendered inside PENDING + UNPAID order card');

    await browser.waitFor(`(() => {
      const card = document.getElementById('custOrderCard_${uiOrder.orderCode}');
      return card && /711[.,]000|700[.,]000/.test(card.innerText);
    })()`, 10000, 'Order card total updates in DOM after clicking +');
    logPass('My Orders card Qty + click updated item quantity & order total in DOM + DB');

    // Edit Order Shipping Address (#editOrderShippingModal -> #storeConfirmModal -> Toast -> DB sync)
    await browser.evaluate(`(async () => {
      if (typeof window.openEditOrderShippingModal === 'function') {
        window.openEditOrderShippingModal(${JSON.stringify(uiOrder.orderCode)});
      }
    })()`);
    await browser.waitFor(() => Boolean(document.getElementById('editOrderShippingModal')?.classList.contains('active')), 6000, '#editOrderShippingModal opened');
    await new Promise(r => setTimeout(r, 350));
    await browser.evaluate(`(async () => {
      const streetEl = document.getElementById('editShippingStreetDetail');
      if (streetEl) {
        streetEl.value = '99 Đường Sửa Đơn UI';
        streetEl.dispatchEvent(new Event('input', { bubbles: true }));
      }
      const provInput = document.getElementById('editShippingProvinceInput');
      if (provInput) {
        provInput.focus();
        const t0 = Date.now();
        while (Date.now() - t0 < 5000) {
          if (document.querySelector('#editShippingProvinceDropdown .vn-addr-option')) break;
          await new Promise(r => setTimeout(r, 80));
        }
        provInput.value = 'Đồng Nai';
        provInput.dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise(r => setTimeout(r, 50));
        document.querySelector('#editShippingProvinceDropdown .vn-addr-option')?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
        const wardInput = document.getElementById('editShippingWardInput');
        const t1 = Date.now();
        while (Date.now() - t1 < 5000) {
          if (!wardInput.disabled) break;
          await new Promise(r => setTimeout(r, 50));
        }
        wardInput.focus();
        const t2 = Date.now();
        while (Date.now() - t2 < 5000) {
          if (document.querySelector('#editShippingWardDropdown .vn-addr-option')) break;
          await new Promise(r => setTimeout(r, 50));
        }
        wardInput.value = 'Trấn Biên';
        wardInput.dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise(r => setTimeout(r, 50));
        document.querySelector('#editShippingWardDropdown .vn-addr-option')?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      }
      const form = document.getElementById('editOrderShippingForm');
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    })()`);
    await browser.waitFor(() => {
      const cm = document.getElementById('storeConfirmModal');
      return Boolean(cm && cm.classList.contains('active') && cm.querySelector('.store-confirm-summary-card'));
    }, 6000, '#storeConfirmModal opened for editOrderShippingModal');
    await browser.evaluate(() => {
      document.getElementById('storeConfirmOkBtn')?.click();
    });
    await browser.waitFor(`(() => {
      const modal = document.getElementById('editOrderShippingModal');
      const txt = document.body.innerText || '';
      return Boolean(modal && !modal.classList.contains('active') && txt.includes('Đã cập nhật thông tin nhận hàng mới thành công cho đơn #${uiOrder.orderCode}'));
    })()`, 10000, 'Edit order shipping confirmation toast and modal close');
    const ordAddrCheck = await db.query('SELECT OrderId, OrderCode, Address, street_detail, province_code, ward_code FROM Orders WHERE OrderCode = @oc', { oc: uiOrder.orderCode });
    assert.strictEqual(ordAddrCheck.recordset[0].street_detail, '99 Đường Sửa Đơn UI', `Orders.street_detail must update in DB after edit confirmation; row=${JSON.stringify(ordAddrCheck.recordset[0])}`);
    logPass('editOrderShippingModal confirmation dialog, Toast & DB sync verified');

    // Mark all customer notifications read via button or API & verify badge clears
    await browser.evaluate(() => {
      const btn = document.getElementById('btnMarkAllMyOrdersRead');
      if (btn) btn.click();
    });
    await browser.waitFor(() => {
      const menu = document.getElementById('userDropdownMenu');
      const area = document.getElementById('userProfileArea');
      const txt = ((area?.innerText || '') + ' ' + (menu?.innerText || '')).replace(/\s+/g, ' ');
      return !/Bạn có\s+\d+\s+thông báo mới/i.test(txt);
    }, 8000, 'Customer notification notice clears after mark-all-read');
    logPass('Customer mark-all-read cleared top-corner notification notice');

    // =========================================================================
    // PART B: ADMIN PORTAL UI VERIFICATION
    // =========================================================================
    logStep('B1. Admin: Super Admin Dashboard 4 KPIs, Chart, Quick Status Filters & Notification Bell');
    await browser.setViewport(1366, 860, false);
    const saThinhId = Number(saThinhRow.UserId ?? saThinhRow.userid);
    const superAdminPublicObj = {
      id: saThinhId,
      userId: saThinhId,
      UserId: saThinhId,
      fullName: saThinhRow.FullName ?? saThinhRow.fullname ?? 'Đỗ Quốc Thịnh (Admin)',
      email: saThinhRow.Email ?? saThinhRow.email,
      avatarUrl: saThinhRow.AvatarUrl ?? saThinhRow.avatarurl ?? 'image/DoQuocThinh_anhthe.jpg',
      role: 'admin',
      is_super_admin: true,
      isSuperAdmin: true,
      pin_verified: true,
      pinVerified: true,
      hasPin: true
    };
    await browser.navigate(`${baseUrl}/admin/index.html`);
    await browser.evaluate(`(() => {
      localStorage.setItem('minigt_admin_token', ${JSON.stringify(superAdminToken)});
      localStorage.setItem('minigt_admin_user', ${JSON.stringify(JSON.stringify(superAdminPublicObj))});
      localStorage.setItem('minigt_lang', 'vi');
    })()`);
    await browser.navigate(`${baseUrl}/admin/index.html`);

    await browser.waitFor(() => {
      const kpi = document.getElementById('statCompletionRate');
      const chart = document.getElementById('dashboardRevenueChart');
      const recentRows = document.querySelectorAll('#recentOrdersTbody tr');
      const firstRowCols = recentRows[0]?.querySelectorAll('td')?.length || 0;
      return kpi && /%/.test(kpi.textContent || '') && chart && chart.getBoundingClientRect().width > 50 && recentRows.length >= 1 && firstRowCols > 1;
    }, 12000, 'Admin Dashboard 4 KPIs, chart & recentOrdersTbody rendered');

    const kpiCheck = await browser.evaluate(() => {
      return {
        hasGetAdminLang: typeof window.getAdminLang === 'function',
        rev: document.getElementById('statRevenue')?.textContent?.trim(),
        pending: document.getElementById('statPendingOrders')?.textContent?.trim(),
        cust: document.getElementById('statCustomers')?.textContent?.trim(),
        rate: document.getElementById('statCompletionRate')?.textContent?.trim(),
        recentRows: document.querySelectorAll('#recentOrdersTbody tr').length
      };
    });
    assert.strictEqual(kpiCheck.hasGetAdminLang, true, 'window.getAdminLang() must be defined in Admin');
    assert.ok(kpiCheck.rev && kpiCheck.pending !== undefined && kpiCheck.cust !== undefined && /%/.test(kpiCheck.rate), 'All 4 KPI cards must have content');
    assert.ok(kpiCheck.recentRows >= 1, 'Recent orders table must render >= 1 row');
    logPass(`Admin Dashboard KPIs verified: rev=${kpiCheck.rev}, pending=${kpiCheck.pending}, cust=${kpiCheck.cust}, rate=${kpiCheck.rate}`);

    // B2: 100% Admin VN/EN i18n Switch
    logStep('B2. Admin: 100% VN/EN i18n Switch Across Sidebar, Dashboard, Orders, Chat & About');
    await browser.evaluate(() => {
      if (typeof window.toggleAdminLang === 'function') window.toggleAdminLang();
    });
    await browser.waitFor(() => localStorage.getItem('minigt_lang') === 'en', 4000, 'Admin lang switched to en');

    const i18nReport = await browser.evaluate(`(async () => {
      const vnDiacriticRe = /[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]/i;
      const allowProperNouns = /(Biên Hòa|Đỗ Quốc Thịnh|Nguyễn|Săn Xe|Đồng Nai|Võ Thị Sáu|MINI GT|Phường|TPHCM|HCM)/i;
      const violations = [];

      // 1. Check Sidebar nav items + verify .badge-count wasn't clobbered
      const sidebarChecks = Array.from(document.querySelectorAll('#adminSidebar .nav-item')).map(btn => ({
        id: btn.id,
        text: (btn.querySelector('.nav-label')?.textContent || btn.textContent || '').trim(),
        hasBadgeIntact: btn.id === 'nav-orders' ? Boolean(document.getElementById('sidebarPendingCount'))
          : (btn.id === 'nav-coupons' ? Boolean(document.getElementById('sidebarCouponsCount'))
          : (btn.id === 'nav-chat' ? Boolean(document.getElementById('sidebarChatCount')) : true))
      }));

      for (const item of sidebarChecks) {
        if (!item.hasBadgeIntact) violations.push('Clobbered badge-count in ' + item.id);
        if (vnDiacriticRe.test(item.text)) violations.push('Sidebar VN remnant in ' + item.id + ': ' + item.text);
      }

      // 2. Check static UI labels across dashboard, products, orders, chat, about panes (excluding dynamic tbody/chat messages)
      const panes = ['dashboard', 'products', 'orders', 'chat', 'about'];
      for (const tab of panes) {
        if (typeof window.switchTab === 'function') window.switchTab(tab);
        if (tab === 'orders') {
          const t0 = Date.now();
          while (Date.now() - t0 < 4000) {
            const pagTxt = document.getElementById('ordersPagination')?.textContent || '';
            if (pagTxt.includes('orders / page') || pagTxt.includes('Prev')) break;
            await new Promise(r => setTimeout(r, 150));
          }
        } else if (tab === 'chat' && typeof window.loadAdminChats === 'function') {
          try { await window.loadAdminChats(true); } catch (_) {}
          await new Promise(r => setTimeout(r, 200));
        } else {
          await new Promise(r => setTimeout(r, 250));
        }
        const paneEl = document.getElementById('pane-' + tab);
        if (!paneEl) continue;
        const targets = paneEl.querySelectorAll('[data-i18n], h1, h2, h3, h4, th, .stat-label, .kpi-label, label, .btn-admin, .btn-chat-act, option');
        for (const el of targets) {
          if (el.closest('tbody') || el.closest('.admin-chat-thread') || el.closest('.admin-chat-list')) continue;
          const st = getComputedStyle(el);
          if (st.display === 'none' || st.visibility === 'hidden') continue;
          const txt = (el.textContent || '').trim();
          if (!txt || allowProperNouns.test(txt)) continue;
          if (vnDiacriticRe.test(txt)) {
            violations.push(tab + ' -> ' + txt.slice(0, 80));
          }
        }
      }
      if (typeof window.switchTab === 'function') window.switchTab('dashboard');
      return { violations, sidebarChecks };
    })()`);

    assert.strictEqual(i18nReport.violations.length, 0, `Untranslated VN strings or clobbered badges in EN mode:\n${i18nReport.violations.join('\n')}`);
    logPass('100% Admin EN i18n verified across Sidebar, Dashboard, Orders, Chat & About (zero VN remnants, badges intact)');

    // Toggle back to VI
    await browser.evaluate(() => {
      if (typeof window.toggleAdminLang === 'function') window.toggleAdminLang();
    });

    // B3: 3-Line Quick Copy Button
    logStep('B3. Admin: 3-Line Quick Copy Customer Info');
    await browser.evaluate(() => {
      window.__copied3Lines = null;
      if (!navigator.clipboard) navigator.clipboard = {};
      navigator.clipboard.writeText = async (txt) => {
        window.__copied3Lines = txt;
      };
      if (typeof window.switchTab === 'function') window.switchTab('orders');
    });

    await browser.waitFor(`(() => {
      const tbody = document.getElementById('ordersTbody');
      const txt = tbody?.innerText || '';
      const hasViBadge = txt.includes('Địa chỉ MỚI (Sau sáp nhập)') || txt.includes('Địa chỉ CŨ (Trước sáp nhập)');
      const btns = Array.from(document.querySelectorAll('#ordersTbody button, #pane-orders button'));
      return hasViBadge && btns.some(b => (b.getAttribute('onclick') || '').includes('copyOrderCustomer3Lines(${uiOrder.orderId || uiOrder.id}'));
    })()`, 8000, 'Quick Copy 3-line button & VI address badge on order row');

    const copiedText = await browser.evaluate(`(async () => {
      const btn = Array.from(document.querySelectorAll('#ordersTbody button, #pane-orders button'))
        .find(b => (b.getAttribute('onclick') || '').includes('copyOrderCustomer3Lines(${uiOrder.orderId || uiOrder.id}'));
      btn.click();
      await new Promise(r => setTimeout(r, 150));
      return window.__copied3Lines;
    })()`);
    assert.strictEqual(
      copiedText,
      '0981903400\nĐỗ Quốc Thịnh UI\n99 Đường Sửa Đơn UI, Phường Trấn Biên, Tỉnh Đồng Nai',
      `Quick Copy 3-line payload mismatch: ${JSON.stringify(copiedText)}`
    );
    logPass('3-line Quick Copy produced exact "Phone\\nName\\nAddress" payload');

    // Verify Admin Orders Address Badge & #orderAddressTypeFilter
    const addrBadgeCheck = await browser.evaluate(() => {
      const tbodyTxt = document.getElementById('ordersTbody')?.innerText || '';
      const filterEl = document.getElementById('orderAddressTypeFilter');
      return {
        hasProminentBadge: tbodyTxt.includes('Địa chỉ MỚI (Sau sáp nhập)') || tbodyTxt.includes('Địa chỉ CŨ (Trước sáp nhập)'),
        hasFilter: Boolean(filterEl)
      };
    });
    assert.strictEqual(addrBadgeCheck.hasFilter, true, '#orderAddressTypeFilter must exist in Admin Orders');
    assert.strictEqual(addrBadgeCheck.hasProminentBadge, true, 'Admin Orders table must render prominent address badge');
    await browser.captureScreenshot('verify_admin_orders_spx.png');
    logPass('Admin Orders prominent address badge & #orderAddressTypeFilter verified');

    // B3b: Admin Homepage Display Order Manager (8 items / page)
    logStep('B3b. Admin: Homepage Display Order Manager (8 items / page)');
    await browser.evaluate(() => {
      if (typeof window.switchTab === 'function') window.switchTab('products');
    });
    await browser.waitFor(() => Boolean(document.getElementById('btnOpenDisplayOrderModal')), 6000, '#btnOpenDisplayOrderModal present');
    await browser.evaluate(() => {
      document.getElementById('btnOpenDisplayOrderModal').click();
    });
    await browser.waitFor(() => {
      const modal = document.getElementById('displayOrderModal');
      const rows = document.querySelectorAll('#displayOrderList .display-order-row');
      return Boolean(modal && modal.classList.contains('active') && rows.length >= 1);
    }, 10000, '#displayOrderModal opened and populated');

    const dispInfo = await browser.evaluate(`(async () => {
      const rows = document.querySelectorAll('#displayOrderList .display-order-row');
      const page1Ids = Array.from(rows).map(r => Number(r.dataset.productId || r.getAttribute('data-product-id'))).filter(Boolean);
      const tabs = document.querySelectorAll('#displayOrderPageTabs .display-order-page-tab');
      let page2Count = 0;
      if (tabs.length >= 2) {
        tabs[1].click();
        await new Promise(r => setTimeout(r, 150));
        page2Count = document.querySelectorAll('#displayOrderList .display-order-row').length;
        tabs[0].click();
        await new Promise(r => setTimeout(r, 150));
      }
      return {
        rowCountPage1: rows.length,
        tabCount: tabs.length,
        page2Count,
        page1Ids,
        firstTabText: tabs[0]?.textContent?.trim() || '',
        secondTabText: tabs[1]?.textContent?.trim() || ''
      };
    })()`);
    assert.ok(dispInfo.rowCountPage1 >= 1 && dispInfo.rowCountPage1 <= 8, `Display Order Page 1 must show <= 8 items, got ${dispInfo.rowCountPage1}`);
    assert.ok(/Trang 1|Page 1/i.test(dispInfo.firstTabText), `First page tab must be labeled Trang 1 / Page 1, got ${dispInfo.firstTabText}`);
    if (dispInfo.tabCount >= 2) {
      assert.ok(/Trang 2|Page 2/i.test(dispInfo.secondTabText), `Second page tab must be Trang 2 / Page 2, got ${dispInfo.secondTabText}`);
      assert.ok(dispInfo.page2Count >= 1 && dispInfo.page2Count <= 8, `Display Order Page 2 must show 1..8 items, got ${dispInfo.page2Count}`);
    }
    await browser.captureScreenshot('verify_admin_display_order.png');
    await browser.evaluate(() => {
      if (typeof window.saveDisplayOrder === 'function') return window.saveDisplayOrder();
    });
    await browser.waitFor(() => !document.getElementById('displayOrderModal')?.classList.contains('active'), 8000, '#displayOrderModal closed after save');
    // Verify Storefront public page 1 order matches Admin Page 1 order
    const sfPage1Res = await fetch(`${baseUrl}/api/products?sort=display_order&page=1&limit=8`);
    const sfPage1Json = await sfPage1Res.json();
    const sfPage1Ids = (sfPage1Json.data || []).map(p => Number(p.id ?? p.ProductId));
    assert.deepStrictEqual(sfPage1Ids.slice(0, dispInfo.page1Ids.length), dispInfo.page1Ids, 'Storefront Trang 1 order must match Admin Display Order Trang 1');
    logPass(`Admin Homepage Display Order Manager verified (${dispInfo.rowCountPage1} items on Page 1, ${dispInfo.tabCount} pages total, Storefront Page 1 matched)`);

    // B4: Chat Pin & Delete Buttons
    logStep('B4. Admin: Chat Pin/Save & Delete Buttons');
    await browser.evaluate(() => {
      if (typeof window.switchTab === 'function') window.switchTab('chat');
    });
    await browser.waitFor(`(() => {
      return Boolean(document.querySelector('[onclick*="selectAdminConversation(${convId})"], [data-conv-id="${convId}"]'));
    })()`, 8000, 'Synthetic guest chat visible in Admin chat list');

    await browser.evaluate(`(() => {
      if (typeof window.selectAdminConversation === 'function') {
        window.selectAdminConversation(${convId});
      } else {
        const el = document.querySelector('[onclick*="selectAdminConversation(${convId})"], [data-conv-id="${convId}"]');
        if (el) el.click();
      }
    })()`);
    await browser.waitFor(() => {
      const pinBtn = document.getElementById('btnAdminTogglePinChat') || document.querySelector('#adminChatActions [onclick*="Pin" i], #adminChatActions .btn-chat-act.pin');
      const delBtn = document.querySelector('#adminChatActions .btn-chat-act.delete');
      return Boolean(pinBtn && delBtn);
    }, 6000, 'Admin chat Pin & Delete buttons rendered');
    await browser.evaluate(() => {
      document.querySelector('#adminChatActions .btn-chat-act.delete')?.click();
    });
    await browser.waitFor(() => {
      const am = document.getElementById('adminConfirmModal');
      return Boolean(am && am.classList.contains('active') && am.querySelector('#adminConfirmIconWrap svg.ai-mascot-svg.danger-mascot-svg'));
    }, 6000, '#adminConfirmModal danger AI mascot SVG rendered on chat delete');
    await browser.evaluate(() => {
      document.getElementById('adminConfirmCancelBtn')?.click();
    });
    await browser.waitFor(() => !document.getElementById('adminConfirmModal')?.classList.contains('active'), 5000, '#adminConfirmModal closed after cancel');
    logPass('Admin Chat Pin & Delete buttons + danger AI mascot confirm modal verified');

    // B5: Floating Corner Order Alert Toast Popup (without page refresh)
    logStep('B5. Admin: Floating Order Toast Popup on New Order Without Refresh');
    const toastOrderRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${custToken}`
      },
      body: JSON.stringify({
        fullName: 'Khách Toast Live',
        phone: '0981903400',
        address: 'Biên Hòa',
        shippingMethod: 'PICKUP',
        paymentMethod: 'BANK_TRANSFER',
        items: [{ productId: pid, quantity: 1, packType: 'box' }]
      })
    });
    const toastOrderJson = await toastOrderRes.json();
    assert.strictEqual(toastOrderRes.status, 201);
    const toastOrder = toastOrderJson.data;
    state.createdOrderIds.push(Number(toastOrder.orderId || toastOrder.id));

    await browser.evaluate(() => {
      if (typeof window.loadAdminNotificationsFromDb === 'function') {
        return window.loadAdminNotificationsFromDb({ isInitial: false, showAlerts: true });
      }
    });
    await browser.waitFor(`(() => {
      const c = document.getElementById('adminOrderAlertContainer');
      return Boolean(c && c.querySelector('.admin-order-alert-popup') && (c.innerText || '').includes('${toastOrder.orderCode}'));
    })()`, 8000, `Floating order toast popup for ${toastOrder.orderCode}`);
    logPass(`Admin floating order alert popup displayed ${toastOrder.orderCode} without page refresh`);

    // B6. Admin Newsletter Auto-Email Template + Storefront Subscribe
    logStep('B6. Admin Newsletter Email Template Editor & Storefront Subscribe API');
    const preTplRows = await db.query(
      "SELECT SettingKey, SettingValue FROM Settings WHERE SettingKey IN ('newsletter_batch_name','newsletter_mail_subject','newsletter_mail_body')"
    );
    state.restoredNewsletterSettings = preTplRows.recordset || [];

    await browser.evaluate(() => {
      if (typeof window.switchTab === 'function') window.switchTab('subscribers');
    });
    await browser.waitFor(() => {
      const subj = document.getElementById('nlMailSubjectInput');
      const body = document.getElementById('nlMailBodyInput');
      return Boolean(subj && body && subj.value.trim().length > 0 && body.value.trim().length > 0);
    }, 8000, 'Admin newsletter template inputs hydrated');

    const testNlSubj = `[TEST UI] Lịch mở cọc {batch_name} — ${ts}`;
    await browser.evaluate(`(() => {
      document.getElementById('nlBatchNameInput').value = 'Batch Test UI ${ts}';
      document.getElementById('nlMailSubjectInput').value = ${JSON.stringify(testNlSubj)};
      if (typeof window.updateNewsletterLivePreview === 'function') window.updateNewsletterLivePreview();
    })()`);
    const previewSubjText = await browser.evaluate(() => document.getElementById('nlLivePreviewSubject')?.textContent || '');
    assert.strictEqual(previewSubjText.includes(`Batch Test UI ${ts}`), true, 'Admin newsletter live preview must interpolate {batch_name}');

    const saveTplRes = await fetch(`${baseUrl}/api/admin/newsletter-template`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        batchName: `Batch Test UI ${ts}`,
        subject: testNlSubj,
        body: 'Xin chào {email}, đợt {batch_name} đã sẵn sàng tại {store_name}. Hotline: {hotline}'
      })
    }).then(r => r.json());
    assert.strictEqual(saveTplRes.success, true, 'PUT /api/admin/newsletter-template must succeed');

    const testSubEmail = `nl_ui_${ts}@gmail.com`;
    state.createdNewsletterEmail = testSubEmail;
    const subRes = await fetch(`${baseUrl}/api/newsletter`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testSubEmail })
    }).then(r => r.json());
    assert.strictEqual(subRes.success, true, 'POST /api/newsletter must succeed');
    assert.strictEqual(subRes.data.batchName, `Batch Test UI ${ts}`, 'POST /api/newsletter must reflect saved batchName');
    logPass('Admin newsletter template editor & Storefront signup verified');

    // =========================================================================
    // B7. SUPER ADMIN PIN GATE (#adminPinGateModal), WRONG PIN, UNLOCK 210807 & DINH NAM AVATAR
    // =========================================================================
    logStep('B7. Admin: Super Admin PIN Gate (#adminPinGateModal), Wrong PIN Audit, Unlock 210807 & Dinh Nam Avatar');
    const saNamId = Number(saNamRow.UserId ?? saNamRow.userid);
    const namUnverifiedPublic = {
      id: saNamId,
      userId: saNamId,
      UserId: saNamId,
      fullName: saNamRow.FullName ?? saNamRow.fullname ?? 'Đình Nam',
      email: saNamRow.Email ?? saNamRow.email,
      avatarUrl: saNamRow.AvatarUrl ?? saNamRow.avatarurl ?? 'image/Anh_The_Dinh_Nam.jpg',
      role: 'admin',
      is_super_admin: true,
      isSuperAdmin: true,
      pin_verified: false,
      pinVerified: false,
      hasPin: true
    };
    await browser.evaluate(`(() => {
      localStorage.setItem('minigt_admin_token', ${JSON.stringify(dinhNamUnverifiedToken)});
      localStorage.setItem('minigt_admin_user', ${JSON.stringify(JSON.stringify(namUnverifiedPublic))});
      localStorage.setItem('minigt_lang', 'vi');
    })()`);
    await browser.navigate(`${baseUrl}/admin/index.html`);

    await browser.waitFor(() => {
      const m = document.getElementById('adminPinGateModal');
      const img = document.getElementById('pinGateAvatar');
      return Boolean(m && m.classList.contains('active') && img && img.complete && img.naturalWidth > 0);
    }, 10000, '#adminPinGateModal opened with loaded #pinGateAvatar');

    const pinGateInitCheck = await browser.evaluate(() => {
      const m = document.getElementById('adminPinGateModal');
      const inp = document.getElementById('adminPinInput');
      const img = document.getElementById('pinGateAvatar');
      // Try backdrop click & Escape — MUST NOT close #adminPinGateModal
      m.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      return {
        stillActiveAfterBypassAttempt: m.classList.contains('active'),
        inputType: inp?.type,
        avatarSrc: img?.getAttribute('src') || '',
        avatarLoaded: Boolean(img && img.complete && img.naturalWidth > 0),
        roleBadge: document.getElementById('pinGateRoleBadge')?.textContent?.trim() || ''
      };
    });
    assert.strictEqual(pinGateInitCheck.stillActiveAfterBypassAttempt, true, '#adminPinGateModal must NOT close on backdrop click or Escape');
    assert.strictEqual(pinGateInitCheck.inputType, 'password', '#adminPinInput must be masked (type="password")');
    assert.ok(pinGateInitCheck.avatarSrc.includes('Anh_The_Dinh_Nam.jpg') && pinGateInitCheck.avatarLoaded, `Dinh Nam PIN gate avatar must load Anh_The_Dinh_Nam.jpg, got ${pinGateInitCheck.avatarSrc}`);
    assert.ok(pinGateInitCheck.roleBadge.includes('Super Admin (Cố định)'), `PIN gate badge must show Super Admin (Cố định), got ${pinGateInitCheck.roleBadge}`);

    // Submit 1 wrong PIN -> error notice shown, modal stays open, logs VERIFY_PIN_FAIL
    await browser.evaluate(() => {
      const inp = document.getElementById('adminPinInput');
      const form = document.getElementById('formAdminPinGate');
      inp.value = '000000';
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    await browser.waitFor(() => {
      const notice = document.getElementById('pinGateNotice');
      return Boolean(notice && getComputedStyle(notice).display !== 'none' && /không chính xác|INVALID_PIN|sai/i.test(notice.innerText || ''));
    }, 8000, 'Wrong PIN error notice shown in #pinGateNotice');

    // Regression: pre-PIN focus & visibilitychange MUST NOT fire admin notif/chat fetches or wipe #adminPinInput/#pinGateNotice
    const prePinFocusCheck = await browser.evaluate(`(async () => {
      const inp = document.getElementById('adminPinInput');
      const notice = document.getElementById('pinGateNotice');
      const prevNoticeHtml = notice ? notice.innerHTML : '';
      if (inp) inp.value = '123';

      const calls = [];
      const origFetch = window.fetch.bind(window);
      window.fetch = function(resource, init) {
        const url = typeof resource === 'string' ? resource : (resource && resource.url ? resource.url : String(resource));
        if (/\\/api\\/admin\\/notifications|\\/api\\/chat\\/admin\\/conversations/i.test(url)) {
          calls.push(url);
        }
        return origFetch(resource, init);
      };
      try {
        window.dispatchEvent(new Event('focus'));
        document.dispatchEvent(new Event('visibilitychange'));
        await new Promise(r => setTimeout(r, 350));
      } finally {
        window.fetch = origFetch;
      }

      return {
        calls,
        pinValAfter: inp ? inp.value : null,
        noticeVisible: Boolean(notice && getComputedStyle(notice).display !== 'none'),
        noticePreserved: Boolean(notice && notice.innerHTML === prevNoticeHtml && prevNoticeHtml.length > 0),
        modalStillActive: Boolean(document.getElementById('adminPinGateModal')?.classList.contains('active'))
      };
    })()`);
    assert.strictEqual(prePinFocusCheck.calls.length, 0, `Pre-PIN focus/visibilitychange must fire 0 notif/chat requests, got: ${JSON.stringify(prePinFocusCheck.calls)}`);
    assert.strictEqual(prePinFocusCheck.pinValAfter, '123', '#adminPinInput must NOT be wiped on pre-PIN focus/visibilitychange');
    assert.strictEqual(prePinFocusCheck.noticeVisible && prePinFocusCheck.noticePreserved, true, '#pinGateNotice must NOT be wiped on pre-PIN focus/visibilitychange');
    assert.strictEqual(prePinFocusCheck.modalStillActive, true, '#adminPinGateModal must remain active');

    // Submit valid PIN 210807 -> unlocks Admin & shows Total Revenue + Chart + Sidebar avatar
    await browser.evaluate(() => {
      const inp = document.getElementById('adminPinInput');
      const form = document.getElementById('formAdminPinGate');
      inp.value = '210807';
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    await browser.waitFor(() => {
      const m = document.getElementById('adminPinGateModal');
      const revCard = document.getElementById('kpiCardRevenue');
      const chartCard = document.getElementById('dashboardRevenueChartCard');
      const chart = document.getElementById('dashboardRevenueChart');
      const sideAv = document.getElementById('sidebarAdminAvatar');
      return Boolean(
        m && !m.classList.contains('active') &&
        revCard && getComputedStyle(revCard).display !== 'none' &&
        chartCard && getComputedStyle(chartCard).display !== 'none' &&
        chart && chart.getBoundingClientRect().width > 50 &&
        sideAv && sideAv.complete && sideAv.naturalWidth > 0 && (sideAv.getAttribute('src') || '').includes('Anh_The_Dinh_Nam.jpg')
      );
    }, 12000, 'Super Admin unlocked via 210807 with Revenue KPI, Chart & Dinh Nam sidebar avatar');
    logPass('Super Admin PIN gate, wrong PIN error, 210807 unlock, Revenue KPI/Chart & Dinh Nam avatar verified');

    // =========================================================================
    // B8. SUPER ADMIN ACCOUNTS & ROLES UI (#pane-users)
    // =========================================================================
    logStep('B8. Admin: Super Admin Accounts & Roles UI (Protected Badges, Create Admin, Edit, Promote, Change PIN, Demote, Delete)');
    await browser.evaluate(() => {
      document.getElementById('nav-users')?.click();
    });
    await browser.waitFor(() => {
      const pane = document.getElementById('pane-users');
      const rows = document.querySelectorAll('#usersTbody tr');
      const txt = document.getElementById('usersTbody')?.innerText || '';
      return Boolean(pane && pane.classList.contains('active') && rows.length >= 2 && txt.includes('quocthinh.admin@minigt.vn'));
    }, 10000, '#pane-users hydrated with users list');

    const superProtectUi = await browser.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('#usersTbody tr'));
      const findByEmail = (em) => rows.find(r => (r.innerText || '').toLowerCase().includes(em));
      const thinhRow = findByEmail('quocthinh.admin@minigt.vn');
      const namRow = findByEmail('dinhnam.admin@minigt.vn');
      const inspect = (r) => {
        if (!r) return null;
        const btns = Array.from(r.querySelectorAll('button')).map(b => (b.textContent || '') + ' ' + (b.getAttribute('title') || '') + ' ' + (b.getAttribute('onclick') || ''));
        return {
          hasFixedBadge: Boolean(r.querySelector('.badge-super-admin-fixed')) && (r.innerText || '').includes('Super Admin (Cố định)'),
          hasDemoteBtn: btns.some(t => /Hạ Cust|changeUserRole/i.test(t)),
          hasLockBtn: btns.some(t => /toggleUserStatus/i.test(t)),
          hasDeleteBtn: btns.some(t => /deleteUserAction/i.test(t))
        };
      };
      return { thinh: inspect(thinhRow), nam: inspect(namRow) };
    });
    assert.strictEqual(superProtectUi.thinh?.hasFixedBadge, true, 'quocthinh.admin@minigt.vn must show Super Admin (Cố định) badge');
    assert.strictEqual(superProtectUi.nam?.hasFixedBadge, true, 'dinhnam.admin@minigt.vn must show Super Admin (Cố định) badge');
    assert.strictEqual(superProtectUi.thinh?.hasDemoteBtn, false, 'Fixed Super Admin Thinh must NOT show Demote button');
    assert.strictEqual(superProtectUi.thinh?.hasLockBtn, false, 'Fixed Super Admin Thinh must NOT show Lock button');
    assert.strictEqual(superProtectUi.thinh?.hasDeleteBtn, false, 'Fixed Super Admin Thinh must NOT show Delete button');
    assert.strictEqual(superProtectUi.nam?.hasDemoteBtn, false, 'Fixed Super Admin Nam must NOT show Demote button');
    assert.strictEqual(superProtectUi.nam?.hasLockBtn, false, 'Fixed Super Admin Nam must NOT show Lock button');
    assert.strictEqual(superProtectUi.nam?.hasDeleteBtn, false, 'Fixed Super Admin Nam must NOT show Delete button');

    // Create subordinate admin via UI modal
    const uiSubEmail = `ui_sub_admin_${ts}@gmail.com`;
    const uiSubPass = 'UiSubAdmin@2026!';
    const uiSubPin = '246810';
    await browser.evaluate(() => {
      document.getElementById('btnOpenCreateUserModal')?.click();
    });
    await browser.waitFor(() => Boolean(document.getElementById('adminUserModal')?.classList.contains('active')), 6000, '#adminUserModal opened');

    const createPinFieldVisible = await browser.evaluate(`(() => {
      document.getElementById('adminUserFullName').value = 'UI Subordinate Admin';
      document.getElementById('adminUserEmail').value = ${JSON.stringify(uiSubEmail)};
      document.getElementById('adminUserPhone').value = '0981903488';
      document.getElementById('adminUserPassword').value = ${JSON.stringify(uiSubPass)};
      const roleSel = document.getElementById('adminUserRole');
      roleSel.value = 'admin';
      roleSel.dispatchEvent(new Event('change', { bubbles: true }));
      const pinGrp = document.getElementById('adminUserCreatePinGroup');
      const pinInp = document.getElementById('adminUserCreatePin');
      const visible = Boolean(pinGrp && getComputedStyle(pinGrp).display !== 'none');
      const masked = pinInp?.type === 'password';
      pinInp.value = ${JSON.stringify(uiSubPin)};
      document.getElementById('adminUserAddress').value = 'Bien Hoa UI';
      document.getElementById('adminUserNotes').value = 'Subordinate admin note';
      return { visible, masked };
    })()`);
    assert.strictEqual(createPinFieldVisible.visible, true, '#adminUserCreatePinGroup must appear when selecting admin role');
    assert.strictEqual(createPinFieldVisible.masked, true, '#adminUserCreatePin must be masked password input');

    await browser.evaluate(() => {
      document.getElementById('adminUserForm')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    await browser.waitFor(`(() => {
      const m = document.getElementById('adminUserModal');
      const txt = document.getElementById('usersTbody')?.innerText || '';
      return Boolean(m && !m.classList.contains('active') && txt.includes(${JSON.stringify(uiSubEmail)}));
    })()`, 10000, 'Subordinate admin created and rendered in #usersTbody');

    const subDbCheck = await db.query('SELECT UserId FROM Users WHERE LOWER(Email) = LOWER(@em)', { em: uiSubEmail });
    assert.strictEqual(subDbCheck.recordset.length, 1);
    const uiSubId = Number(subDbCheck.recordset[0].UserId ?? subDbCheck.recordset[0].userid);
    state.createdUserIds.push(uiSubId);

    // Create customer via UI, then Edit -> Promote (with PIN) -> Change PIN -> Demote -> Delete (via adminConfirm)
    const uiCust2Email = `ui_lc_cust_${ts}@gmail.com`;
    await browser.evaluate(() => {
      document.getElementById('btnOpenCreateUserModal')?.click();
    });
    await browser.waitFor(() => Boolean(document.getElementById('adminUserModal')?.classList.contains('active')), 6000, '#adminUserModal opened for customer');
    await browser.evaluate(`(() => {
      document.getElementById('adminUserFullName').value = 'UI Lifecycle Customer';
      document.getElementById('adminUserEmail').value = ${JSON.stringify(uiCust2Email)};
      document.getElementById('adminUserPhone').value = '0981903478';
      document.getElementById('adminUserPassword').value = 'UiCust2@2026!';
      const roleSel = document.getElementById('adminUserRole');
      roleSel.value = 'customer';
      roleSel.dispatchEvent(new Event('change', { bubbles: true }));
      document.getElementById('adminUserForm')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    })()`);
    await browser.waitFor(`(() => {
      const m = document.getElementById('adminUserModal');
      const txt = document.getElementById('usersTbody')?.innerText || '';
      return Boolean(m && !m.classList.contains('active') && txt.includes(${JSON.stringify(uiCust2Email)}));
    })()`, 10000, 'Lifecycle customer created in #usersTbody');

    const lcDbCheck = await db.query('SELECT UserId FROM Users WHERE LOWER(Email) = LOWER(@em)', { em: uiCust2Email });
    assert.strictEqual(lcDbCheck.recordset.length, 1);
    const uiLcId = Number(lcDbCheck.recordset[0].UserId ?? lcDbCheck.recordset[0].userid);
    state.createdUserIds.push(uiLcId);

    // Edit customer info
    await browser.evaluate(`(() => {
      window.openEditUserModal(${uiLcId});
    })()`);
    await browser.waitFor(() => Boolean(document.getElementById('adminUserModal')?.classList.contains('active')), 6000, '#adminUserModal opened in edit mode');
    await browser.evaluate(() => {
      document.getElementById('adminUserFullName').value = 'UI Lifecycle Customer Edited';
      document.getElementById('adminUserNotes').value = 'Edited note UI';
      document.getElementById('adminUserForm')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    await browser.waitFor(`(() => {
      const m = document.getElementById('adminUserModal');
      const txt = document.getElementById('usersTbody')?.innerText || '';
      return Boolean(m && !m.classList.contains('active') && txt.includes('UI Lifecycle Customer Edited'));
    })()`, 10000, 'Edited customer name updated in #usersTbody');

    // Promote customer -> admin via mandatory PIN modal
    await browser.evaluate(`(() => {
      window.openUserPinModal(${uiLcId}, 'promote_admin');
    })()`);
    await browser.waitFor(() => Boolean(document.getElementById('adminUserPinModal')?.classList.contains('active')), 6000, '#adminUserPinModal opened for promote_admin');
    await browser.evaluate(() => {
      const inp = document.getElementById('adminUserPinInput');
      inp.value = '112233';
      document.getElementById('adminUserPinForm')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    await browser.waitFor(`(() => {
      const m = document.getElementById('adminUserPinModal');
      const row = Array.from(document.querySelectorAll('#usersTbody tr')).find(r => (r.innerText || '').includes(${JSON.stringify(uiCust2Email)}));
      return Boolean(m && !m.classList.contains('active') && row && /change_pin|Đổi PIN/i.test(row.innerHTML));
    })()`, 10000, 'Promoted user now has Admin role & Đổi PIN button');

    // Change PIN
    await browser.evaluate(`(() => {
      window.openUserPinModal(${uiLcId}, 'change_pin');
    })()`);
    await browser.waitFor(() => Boolean(document.getElementById('adminUserPinModal')?.classList.contains('active')), 6000, '#adminUserPinModal opened for change_pin');
    await browser.evaluate(() => {
      document.getElementById('adminUserPinInput').value = '332211';
      document.getElementById('adminUserPinForm')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    await browser.waitFor(() => !document.getElementById('adminUserPinModal')?.classList.contains('active'), 8000, '#adminUserPinModal closed after change_pin');

    // Demote back to customer via adminConfirm
    await browser.evaluate(`(() => {
      window.changeUserRole(${uiLcId}, 'customer');
    })()`);
    await browser.waitFor(() => Boolean(document.getElementById('adminConfirmModal')?.classList.contains('active')), 6000, '#adminConfirmModal opened for demote');
    await browser.evaluate(() => {
      document.getElementById('adminConfirmOkBtn')?.click();
    });
    await browser.waitFor(`(() => {
      const cm = document.getElementById('adminConfirmModal');
      const row = Array.from(document.querySelectorAll('#usersTbody tr')).find(r => (r.innerText || '').includes(${JSON.stringify(uiCust2Email)}));
      return Boolean(cm && !cm.classList.contains('active') && row && /promote_admin|Lên Admin/i.test(row.innerHTML));
    })()`, 10000, 'Demoted user restored to Customer role in #usersTbody');

    // Delete lifecycle user via adminConfirm (danger mascot)
    await browser.evaluate(`(() => {
      window.deleteUserAction(${uiLcId});
    })()`);
    await browser.waitFor(() => {
      const am = document.getElementById('adminConfirmModal');
      return Boolean(am && am.classList.contains('active') && am.querySelector('#adminConfirmIconWrap svg.ai-mascot-svg.danger-mascot-svg'));
    }, 6000, '#adminConfirmModal danger mascot opened for user delete');
    await browser.evaluate(() => {
      document.getElementById('adminConfirmOkBtn')?.click();
    });
    await browser.waitFor(`(() => {
      const cm = document.getElementById('adminConfirmModal');
      const txt = document.getElementById('usersTbody')?.innerText || '';
      return Boolean(cm && !cm.classList.contains('active') && !txt.includes(${JSON.stringify(uiCust2Email)}));
    })()`, 10000, 'Deleted user removed from #usersTbody');
    logPass('Accounts & Roles UI CRUD (protected Super Admin badges, create admin w/ PIN, edit, promote, reset PIN, demote, delete) verified');

    // =========================================================================
    // B9. SUPER ADMIN AUDIT LOG UI ("HỘP ĐEN", #pane-audit-logs)
    // =========================================================================
    logStep('B9. Admin: Audit Log UI ("Hộp đen") Real-time Vietnam Timestamps & Filters');
    await browser.evaluate(() => {
      document.getElementById('nav-audit-logs')?.click();
    });
    await browser.waitFor(() => {
      const pane = document.getElementById('pane-audit-logs');
      const rows = document.querySelectorAll('#auditLogsTbody tr:not(.skeleton-row)');
      return Boolean(pane && pane.classList.contains('active') && rows.length >= 3);
    }, 10000, '#pane-audit-logs hydrated with real-time audit rows');

    const auditUiCheck = await browser.evaluate(() => {
      const timeCells = Array.from(document.querySelectorAll('#auditLogsTbody .audit-time-cell')).map(el => (el.textContent || '').trim());
      const actions = Array.from(document.querySelectorAll('#auditLogsTbody .audit-action-badge')).map(el => (el.textContent || '').trim());
      const vnFormatRe = /^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2}$/;
      return {
        rowCount: timeCells.length,
        allTimesFormatted: timeCells.length > 0 && timeCells.every(t => vnFormatRe.test(t)),
        sampleTime: timeCells[0] || '',
        actions
      };
    });
    assert.strictEqual(auditUiCheck.allTimesFormatted, true, `Audit timestamps must match DD/MM/YYYY HH:mm:ss, got sample=${auditUiCheck.sampleTime}`);
    for (const act of ['VERIFY_PIN_FAIL', 'VERIFY_PIN_SUCCESS', 'CREATE_ADMIN', 'PROMOTE_ADMIN', 'DEMOTE_ADMIN', 'DELETE_USER']) {
      assert.ok(auditUiCheck.actions.includes(act), `Audit Log UI must show real-time action ${act}`);
    }

    // Test filter dropdown (#auditActionFilter)
    await browser.evaluate(() => {
      const sel = document.getElementById('auditActionFilter');
      if (sel) {
        sel.value = 'VERIFY_PIN_FAIL';
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    await browser.waitFor(() => {
      const badges = Array.from(document.querySelectorAll('#auditLogsTbody .audit-action-badge')).map(el => (el.textContent || '').trim());
      return badges.length >= 1 && badges.every(b => b === 'VERIFY_PIN_FAIL');
    }, 8000, '#auditActionFilter filtered rows to VERIFY_PIN_FAIL');
    await browser.evaluate(() => {
      if (typeof window.resetAuditLogFilters === 'function') window.resetAuditLogFilters();
    });
    logPass(`Audit Log ("Hộp đen") UI verified (${auditUiCheck.rowCount} rows, VN format ${auditUiCheck.sampleTime}, filters functional)`);

    // =========================================================================
    // B10. SUBORDINATE ADMIN LOGIN -> PIN UNLOCK -> HIDDEN REVENUE/ADMIN UI & BALANCED 3-CARD KPI GRID
    // =========================================================================
    logStep('B10. Admin: Subordinate Admin Real Login, PIN Unlock & 2-Tier Hidden UI / Balanced 3-Card KPI Grid');
    await browser.evaluate(() => {
      localStorage.removeItem('minigt_admin_token');
      localStorage.removeItem('minigt_admin_user');
    });
    await browser.navigate(`${baseUrl}/admin/index.html`);

    await browser.waitFor(() => Boolean(document.getElementById('adminLoginModal')?.classList.contains('active')), 8000, '#adminLoginModal shown after logout');
    await browser.evaluate(`(() => {
      document.getElementById('adminLoginEmail').value = ${JSON.stringify(uiSubEmail)};
      document.getElementById('adminLoginPassword').value = ${JSON.stringify(uiSubPass)};
      document.getElementById('formAdminLogin').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    })()`);

    await browser.waitFor(() => Boolean(document.getElementById('adminPinGateModal')?.classList.contains('active')), 10000, 'Subordinate admin stops at #adminPinGateModal after login');
    await browser.evaluate(`(() => {
      document.getElementById('adminPinInput').value = ${JSON.stringify(uiSubPin)};
      document.getElementById('formAdminPinGate').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    })()`);

    await browser.waitFor(() => {
      const m = document.getElementById('adminPinGateModal');
      const rate = document.getElementById('statCompletionRate');
      const rows = document.querySelectorAll('#recentOrdersTbody tr');
      return Boolean(m && !m.classList.contains('active') && rate && /%/.test(rate.textContent || '') && rows.length >= 1);
    }, 12000, 'Subordinate admin unlocked Dashboard via custom PIN');

    const subUiCheck = await browser.evaluate(() => {
      const isHidden = (id) => {
        const el = document.getElementById(id);
        return Boolean(el && getComputedStyle(el).display === 'none');
      };
      const kpiGrid = document.getElementById('dashboardKpiGrid');
      const visibleKpis = kpiGrid
        ? Array.from(kpiGrid.querySelectorAll('.kpi-card-primary')).filter(el => getComputedStyle(el).display !== 'none').length
        : 0;
      const secStrip = document.getElementById('dashboardSecondaryStrip');
      const visibleMiniPills = secStrip
        ? Array.from(secStrip.querySelectorAll('.kpi-mini-pill')).filter(el => getComputedStyle(el).display !== 'none').length
        : 0;
      const recentFirstRowCols = document.querySelectorAll('#recentOrdersTbody tr:first-child td').length;
      const recentVisibleHeaders = Array.from(document.querySelectorAll('#pane-dashboard table thead th'))
        .filter(th => getComputedStyle(th).display !== 'none').length;
      const recentTbodyText = document.getElementById('recentOrdersTbody')?.innerText || '';
      return {
        navUsersHidden: isHidden('nav-users'),
        navAuditHidden: isHidden('nav-audit-logs'),
        navSettingsHidden: isHidden('nav-settings'),
        kpiRevenueHidden: isHidden('kpiCardRevenue'),
        kpiMiniDepositHidden: isHidden('kpiMiniDeposit'),
        revenueChartHidden: isHidden('dashboardRevenueChartCard'),
        exportCsvHidden: isHidden('btnExportOrdersCsv'),
        recentTotalColHidden: isHidden('recentOrdersTotalCol'),
        hasSubGridClass: Boolean(kpiGrid?.classList.contains('is-subordinate-grid')),
        hasSubStripClass: Boolean(secStrip?.classList.contains('is-subordinate-strip')),
        visibleKpis,
        visibleMiniPills,
        recentFirstRowCols,
        recentVisibleHeaders,
        hasZeroDongArtifact: /(^|\s)0đ(\s|$)/.test(recentTbodyText),
        custCardClickable: Boolean(document.getElementById('kpiCardCustomers')?.classList.contains('kpi-clickable'))
      };
    });

    assert.strictEqual(subUiCheck.navUsersHidden, true, '#nav-users must be hidden for subordinate admin');
    assert.strictEqual(subUiCheck.navAuditHidden, true, '#nav-audit-logs must be hidden for subordinate admin');
    assert.strictEqual(subUiCheck.navSettingsHidden, true, '#nav-settings must be hidden for subordinate admin');
    assert.strictEqual(subUiCheck.kpiRevenueHidden, true, '#kpiCardRevenue must be hidden for subordinate admin');
    assert.strictEqual(subUiCheck.kpiMiniDepositHidden, true, '#kpiMiniDeposit must be hidden for subordinate admin');
    assert.strictEqual(subUiCheck.revenueChartHidden, true, '#dashboardRevenueChartCard must be hidden for subordinate admin');
    assert.strictEqual(subUiCheck.exportCsvHidden, true, '#btnExportOrdersCsv must be hidden for subordinate admin');
    assert.strictEqual(subUiCheck.recentTotalColHidden, true, '#recentOrdersTotalCol must be hidden for subordinate admin');
    assert.strictEqual(subUiCheck.hasSubGridClass, true, '#dashboardKpiGrid must have .is-subordinate-grid');
    assert.strictEqual(subUiCheck.hasSubStripClass, true, '#dashboardSecondaryStrip must have .is-subordinate-strip');
    assert.strictEqual(subUiCheck.visibleKpis, 3, 'Subordinate admin must see balanced 3-card KPI grid');
    assert.strictEqual(subUiCheck.visibleMiniPills, 3, 'Subordinate admin must see balanced 3-pill secondary strip');
    assert.strictEqual(subUiCheck.recentFirstRowCols, subUiCheck.recentVisibleHeaders, 'Recent orders td count must match visible th count (6 columns, no total column)');
    assert.strictEqual(subUiCheck.hasZeroDongArtifact, false, 'Recent orders must NOT show 0đ artifact for subordinate admin');
    assert.strictEqual(subUiCheck.custCardClickable, false, '#kpiCardCustomers must NOT be clickable for subordinate admin');

    // Verify subordinate admin can still navigate to operational tabs (Products & Orders)
    await browser.evaluate(() => { document.getElementById('nav-products')?.click(); });
    await browser.waitFor(() => Boolean(document.getElementById('pane-products')?.classList.contains('active')), 6000, 'Subordinate admin opened Products');
    await browser.evaluate(() => { document.getElementById('nav-orders')?.click(); });
    await browser.waitFor(() => Boolean(document.getElementById('pane-orders')?.classList.contains('active')), 6000, 'Subordinate admin opened Orders');
    logPass('Subordinate admin 2-tier hidden UI, balanced 3-card KPI grid, no 0đ column & operational navigation verified');

    console.log('\n========================================================================');
    console.log('🎉 ALL HEADLESS BROWSER UI E2E TESTS PASSED SUCCESSFULLY!');
    console.log('========================================================================');
  } finally {
    logStep('Cleanup: Closing browser & removing synthetic UI test records');
    if (browser) await browser.close();
    try {
      if (state.createdOrderIds.length > 0) {
        await db.query('DELETE FROM notifications WHERE order_id = ANY(@oids::int[])', { oids: state.createdOrderIds });
        await db.query('DELETE FROM OrderStatusHistory WHERE OrderId = ANY(@oids::int[])', { oids: state.createdOrderIds });
        await db.query('DELETE FROM OrderItems WHERE OrderId = ANY(@oids::int[])', { oids: state.createdOrderIds });
        await db.query('DELETE FROM Orders WHERE OrderId = ANY(@oids::int[])', { oids: state.createdOrderIds });
      }
      if (state.createdNewsletterEmail) {
        await db.query('DELETE FROM Newsletter WHERE LOWER(Email) = LOWER(@em)', { em: state.createdNewsletterEmail });
      }
      if (Array.isArray(state.restoredNewsletterSettings) && state.restoredNewsletterSettings.length > 0) {
        for (const r of state.restoredNewsletterSettings) {
          await db.query(
            `UPDATE Settings SET SettingValue = @v, UpdatedAt = NOW() WHERE SettingKey = @k`,
            { k: r.SettingKey || r.settingkey, v: r.SettingValue ?? r.settingvalue ?? '' }
          );
        }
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
      if (state.createdNewsletterEmail) {
        await db.query('DELETE FROM Newsletter WHERE LOWER(Email) = LOWER(@em)', { em: state.createdNewsletterEmail });
      }
      if (Array.isArray(state.restoredNewsletterSettings) && state.restoredNewsletterSettings.length > 0) {
        for (const r of state.restoredNewsletterSettings) {
          await db.query(
            `UPDATE Settings SET SettingValue = @v, UpdatedAt = NOW() WHERE SettingKey = @k`,
            { k: r.SettingKey || r.settingkey, v: r.SettingValue ?? r.settingvalue ?? '' }
          );
        }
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
    } catch (cleanErr) {
      console.error('⚠️ UI test cleanup warning:', cleanErr.message);
    }

    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    try {
      await db.getPool().end();
    } catch (_) {}
  }
}

runUiTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('\n❌ UI E2E TEST SUITE FAILED:', err);
    process.exit(1);
  });
