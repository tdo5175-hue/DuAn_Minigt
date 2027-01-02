/**
 * LOCAL SECURITY VERIFICATION SUITE (RED-TEAM QA)
 * Chỉ chạy kiểm chứng trên http://localhost:5000 (từ chối mọi domain ngoài localhost).
 * Tự tạo dữ liệu test tạm, chạy các kịch bản kiểm chứng bảo mật và dọn sạch 100% trong finally.
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { signToken } = require('../middleware/auth');

const BASE_URL = (process.env.REDTEAM_BASE_URL || 'http://127.0.0.1:5000').replace(/\/+$/, '');
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(BASE_URL)) {
  console.error('❌ REFUSED: Script chỉ được phép chạy trên localhost / 127.0.0.1!');
  process.exit(1);
}

const results = [];
function record(name, blocked, detail) {
  results.push({ name, status: blocked ? 'BỊ CHẶN' : 'LỌT', detail });
  console.log(`${blocked ? '✅ [BỊ CHẶN]' : '❌ [LỌT]'} ${name} — ${detail}`);
}

async function api(path, { method = 'GET', token = null, body = null, headers = {} } = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    ...(body !== null ? { body: JSON.stringify(body) } : {}),
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { status: res.status, json };
}

async function main() {
  const ts = Date.now();
  const createdOrderCodes = [];
  const createdUserIds = [];
  const createdCouponCodes = [];
  let createdRewardId = null;
  let productSnapshot = null;

  try {
    // 0. Kiểm tra server local đang sống
    const health = await api('/api/health');
    if (health.status !== 200) {
      throw new Error(`Server local ${BASE_URL} chưa sẵn sàng (HTTP ${health.status})`);
    }

    // Lấy 1 sản phẩm đang sẵn kho Box >= 5 để test (và lưu snapshot hoàn trả kho cuối test)
    const prodRes = await db.query(`
      SELECT ProductId, Sku, Name, Price, PriceBox, PriceCard, DiscountPercent, StockBox, StockCard, Stock, Status, PackagingType
      FROM Products
      WHERE IsActive = TRUE AND Status = 'in_stock' AND COALESCE(StockBox, 0) >= 5
      ORDER BY ProductId ASC
      LIMIT 1
    `);
    if (!prodRes.recordset || prodRes.recordset.length === 0) {
      throw new Error('Không tìm thấy sản phẩm sẵn kho Box >= 5 để chạy kiểm chứng');
    }
    productSnapshot = prodRes.recordset[0];
    const pid = Number(productSnapshot.ProductId ?? productSnapshot.productid);

    // Tạo 2 khách hàng tạm (A & B) + 1 Admin cấp dưới tạm (non-super)
    const passHash = await bcrypt.hash('TestPass123!', 8);
    const pinHash = await bcrypt.hash('123456', 8);

    const insUser = async (fullName, email, phone, role = 'customer', adminPinHash = null) => {
      const r = await db.query(
        `INSERT INTO Users (FullName, Email, PasswordHash, Phone, Role, IsActive, is_super_admin, admin_pin_hash, loyalty_points, CreatedAt)
         VALUES (@fullName, @email, @passHash, @phone, @role, TRUE, FALSE, @pinHash, 0, NOW())
         RETURNING *`,
        { fullName, email, passHash, phone, role, pinHash: adminPinHash }
      );
      const u = r.recordset[0];
      createdUserIds.push(Number(u.UserId ?? u.userid));
      return u;
    };

    const userA = await insUser('RedTeam User A', `rt_a_${ts}@example.test`, `0911${String(ts).slice(-6)}`);
    const userB = await insUser('RedTeam User B', `rt_b_${ts}@example.test`, `0912${String(ts).slice(-6)}`);
    const subAdmin = await insUser('RedTeam SubAdmin', `rt_subadmin_${ts}@example.test`, `0913${String(ts).slice(-6)}`, 'admin', pinHash);

    const uidA = Number(userA.UserId ?? userA.userid);
    const uidB = Number(userB.UserId ?? userB.userid);

    const tokenA = signToken(userA);
    const tokenB = signToken(userB);
    const tokenSubAdmin = signToken(subAdmin, { pinVerified: true });

    // =========================================================================
    // KỊCH BẢN 1: PRICE TAMPERING (tự sửa giá xuống 1.000đ & shippingFee = 0)
    // =========================================================================
    const rPrice = await api('/api/orders', {
      method: 'POST',
      token: tokenA,
      body: {
        fullName: 'RedTeam User A',
        phone: userA.Phone || userA.phone,
        email: userA.Email || userA.email,
        address: '123 Đường Test, Phường Quyết Thắng, Biên Hòa, Đồng Nai',
        shippingMethod: 'SPX',
        paymentMethod: 'VIETQR_PAYOS',
        unitPrice: 1000,
        price: 1000,
        subtotal: 1000,
        total: 1000,
        shippingFee: 0,
        items: [{ productId: pid, packType: 'box', quantity: 1, unitPrice: 1000, price: 1000 }],
      },
    });
    const order1 = rPrice.json?.order || rPrice.json?.data;
    if (order1?.orderCode) createdOrderCodes.push(order1.orderCode);
    const realSubtotal = Number(order1?.subtotal || 0);
    const realTotal = Number(order1?.total || 0);
    record(
      '1. Price Tampering (sửa giá đơn về 1.000đ)',
      rPrice.status === 201 && realSubtotal > 10000 && realTotal > realSubtotal,
      `HTTP ${rPrice.status}, server tính subtotal=${realSubtotal}đ, total=${realTotal}đ (bỏ qua 1.000đ từ client)`
    );

    // =========================================================================
    // KỊCH BẢN 2: QUANTITY & VARIANT TAMPERING (-3, 0, 0.5, 1.5, packType giả)
    // =========================================================================
    const invalidCases = [
      { label: 'qty=-3', item: { productId: pid, packType: 'box', quantity: -3 } },
      { label: 'qty=0', item: { productId: pid, packType: 'box', quantity: 0 } },
      { label: 'qty=0.5', item: { productId: pid, packType: 'box', quantity: 0.5 } },
      { label: 'qty=1.5', item: { productId: pid, packType: 'box', quantity: 1.5 } },
      { label: 'pack=free_hack', item: { productId: pid, packType: 'free_hack', quantity: 1 } },
    ];
    const invalidResults = [];
    for (const c of invalidCases) {
      const resp = await api('/api/orders', {
        method: 'POST',
        token: tokenA,
        body: {
          fullName: 'RedTeam User A',
          phone: userA.Phone || userA.phone,
          address: '123 Đường Test, Biên Hòa, Đồng Nai',
          shippingMethod: 'SPX',
          paymentMethod: 'VIETQR_PAYOS',
          items: [c.item],
        },
      });
      if (resp.json?.order?.orderCode) createdOrderCodes.push(resp.json.order.orderCode);
      invalidResults.push(`${c.label}:${resp.status}`);
    }
    const allQtyBlocked = invalidResults.every((x) => x.endsWith(':400'));
    record('2. Quantity & Variant Tampering (-3, 0, 0.5, 1.5, pack giả)', allQtyBlocked, invalidResults.join(', '));

    // =========================================================================
    // KỊCH BẢN 3: VOUCHER RACE CONDITION (3 request song song dùng chung mã 1 lượt)
    // + CHẶN DÙNG VOUCHER CÁ NHÂN CỦA NGƯỜI KHÁC
    // =========================================================================
    const raceCode = `RTONCE${String(ts).slice(-5)}`;
    const personalCode = `RTPERS${String(ts).slice(-5)}`;
    createdCouponCodes.push(raceCode, personalCode);

    await db.query(
      `INSERT INTO Coupons (Code, Description, DiscountType, DiscountValue, MinOrderAmount, UsageLimit, UsedCount, IsActive, owner_user_id)
       VALUES (@code, 'RedTeam 1-use Race Test', 'amount', 20000, 0, 1, 0, TRUE, NULL)`,
      { code: raceCode }
    );
    await db.query(
      `INSERT INTO Coupons (Code, Description, DiscountType, DiscountValue, MinOrderAmount, UsageLimit, UsedCount, IsActive, owner_user_id)
       VALUES (@code, 'RedTeam Personal Voucher User A', 'amount', 25000, 0, 1, 0, TRUE, @uidA)`,
      { code: personalCode, uidA }
    );

    const raceReqs = [1, 2, 3].map((i) =>
      api('/api/orders', {
        method: 'POST',
        body: {
          fullName: `Race Guest ${i}`,
          phone: `09876543${10 + i}`,
          email: `race_${ts}_${i}@example.test`,
          address: '123 Đường Test, Biên Hòa, Đồng Nai',
          shippingMethod: 'SPX',
          paymentMethod: 'VIETQR_PAYOS',
          voucherCode: raceCode,
          items: [{ productId: pid, packType: 'box', quantity: 1 }],
        },
      })
    );
    const raceRes = await Promise.all(raceReqs);
    raceRes.forEach((r) => {
      if (r.json?.order?.orderCode) createdOrderCodes.push(r.json.order.orderCode);
    });
    const raceWins = raceRes.filter((r) => r.status === 201).length;
    const raceStatuses = raceRes.map((r) => r.status).join(',');
    const cCheck = await db.query('SELECT UsedCount FROM Coupons WHERE UPPER(Code) = @code', { code: raceCode });
    const finalUsed = Number(cCheck.recordset[0]?.UsedCount ?? cCheck.recordset[0]?.usedcount ?? 0);
    record(
      '3a. Voucher Race Condition (3 request song song cho mã giới hạn 1 lượt)',
      raceWins === 1 && finalUsed === 1,
      `HTTP=[${raceStatuses}], thành công=${raceWins}/3, DB UsedCount=${finalUsed}`
    );

    // User B thử dùng voucher cá nhân của User A
    const rPers = await api('/api/orders', {
      method: 'POST',
      token: tokenB,
      body: {
        fullName: 'RedTeam User B',
        phone: userB.Phone || userB.phone,
        email: userB.Email || userB.email,
        address: '123 Đường Test, Biên Hòa, Đồng Nai',
        shippingMethod: 'SPX',
        paymentMethod: 'VIETQR_PAYOS',
        voucherCode: personalCode,
        items: [{ productId: pid, packType: 'box', quantity: 1 }],
      },
    });
    if (rPers.json?.order?.orderCode) createdOrderCodes.push(rPers.json.order.orderCode);
    record(
      '3b. Voucher cá nhân (User B dùng mã owner_user_id của User A)',
      rPers.status === 400 || rPers.status === 403,
      `HTTP ${rPers.status} (${rPers.json?.message || ''})`
    );

    // =========================================================================
    // KỊCH BẢN 4: RBAC, SUB-ADMIN, IDOR & GOOGLE OAUTH SPOOFING
    // =========================================================================
    const rCustAdmin = await api('/api/admin/stats', { token: tokenA });
    const rSubRev = await api('/api/admin/revenue', { token: tokenSubAdmin });
    const rSubInsights = await api('/api/admin/user-insights', { token: tokenSubAdmin });
    const rSubAudit = await api('/api/admin/audit-logs', { token: tokenSubAdmin });
    const rSubSettings = await api('/api/admin/settings', { token: tokenSubAdmin });

    record(
      '4a. RBAC (Khách thường -> /api/admin/stats & Admin cấp dưới -> Super Admin APIs)',
      rCustAdmin.status === 403 &&
        rSubRev.status === 403 &&
        rSubInsights.status === 403 &&
        rSubAudit.status === 403 &&
        rSubSettings.status === 403,
      `cust->admin:${rCustAdmin.status}, subAdmin->rev:${rSubRev.status}, insights:${rSubInsights.status}, audit:${rSubAudit.status}, settings:${rSubSettings.status}`
    );

    // IDOR: Khách B thử xem chi tiết & hủy đơn của Khách A
    const orderCodeA = order1?.orderCode;
    const rIdorView = await api(`/api/orders/${encodeURIComponent(orderCodeA)}`, { token: tokenB });
    const rIdorCancel = await api(`/api/orders/${encodeURIComponent(orderCodeA)}/cancel`, {
      method: 'PUT',
      token: tokenB,
      body: { reason: 'IDOR cancel test' },
    });
    record(
      '4b. IDOR Đơn hàng (Khách B xem & hủy đơn của Khách A)',
      rIdorView.status === 403 && rIdorCancel.status === 403,
      `GET:${rIdorView.status}, PUT cancel:${rIdorCancel.status}`
    );

    // Google OAuth Account Takeover spoof (gửi email giả không có ID Token thật từ Google)
    const fakeJwtPayload = Buffer.from(JSON.stringify({ email: 'quocthinh.admin@minigt.vn', name: 'Fake' })).toString('base64url');
    const rGoogleSpoof = await api('/api/auth/google', {
      method: 'POST',
      body: { credential: `eyJhbGciOiJSUzI1NiJ9.${fakeJwtPayload}.fakesig` },
    });
    record(
      '4c. Google OAuth Spoofing (giả mạo ID Token chiếm tài khoản)',
      rGoogleSpoof.status === 401 || rGoogleSpoof.status === 400,
      `HTTP ${rGoogleSpoof.status} (${rGoogleSpoof.json?.code || rGoogleSpoof.json?.message || ''})`
    );

    // =========================================================================
    // KỊCH BẢN 5: LOYALTY RACE CONDITION (3x claim nhiệm vụ & 3x đổi quà song song)
    // =========================================================================
    const claimRes = await Promise.all(
      [1, 2, 3].map(() =>
        api('/api/loyalty/missions/claim', {
          method: 'POST',
          token: tokenB,
          body: { mission_type: 'daily_login' },
        })
      )
    );
    const claimWins = claimRes.filter((r) => r.status === 200).length;
    record(
      '5a. Loyalty Mission Claim Race Condition (3 request song song DAILY_LOGIN)',
      claimWins === 1,
      `HTTP=[${claimRes.map((r) => r.status).join(',')}], thành công=${claimWins}/3`
    );

    // Tạo phần quà tạm giá 100 điểm, cấp cho User B đúng 100 điểm -> bắn 3 request redeem song song
    const rwIns = await db.query(
      `INSERT INTO loyalty_rewards (title, description, reward_type, points_cost, discount_type, discount_value, min_order_amount, valid_days, stock_limit, redeemed_count, is_active, created_at, updated_at)
       VALUES (@title, 'RedTeam Reward', 'voucher', 100, 'amount', 15000, 0, 7, 10, 0, TRUE, NOW(), NOW())
       RETURNING id`,
      { title: `RT_REWARD_${ts}` }
    );
    createdRewardId = Number(rwIns.recordset[0].id);
    await db.query('UPDATE Users SET loyalty_points = 100 WHERE UserId = @uid', { uid: uidB });

    const redeemRes = await Promise.all(
      [1, 2, 3].map(() =>
        api('/api/loyalty/redeem', {
          method: 'POST',
          token: tokenB,
          body: { reward_id: createdRewardId },
        })
      )
    );
    redeemRes.forEach((r) => {
      if (r.json?.data?.coupon_code) createdCouponCodes.push(r.json.data.coupon_code);
    });
    const redeemWins = redeemRes.filter((r) => r.status === 200).length;
    const ptsCheck = await db.query('SELECT loyalty_points FROM Users WHERE UserId = @uid', { uid: uidB });
    const finalPts = Number(ptsCheck.recordset[0]?.loyalty_points ?? -1);
    record(
      '5b. Loyalty Redeem Race Condition (3 request song song với số dư chỉ đủ 1 lần)',
      redeemWins === 1 && finalPts === 0,
      `HTTP=[${redeemRes.map((r) => r.status).join(',')}], thành công=${redeemWins}/3, số dư cuối=${finalPts}đ (không âm)`
    );

    // =========================================================================
    // KỊCH BẢN 6: PAYOS WEBHOOK GIẢ MẠO CHỮ KÝ & UPLOAD SVG ĐỘC HẠI
    // =========================================================================
    const rWebhook = await api('/api/orders/payos-webhook', {
      method: 'POST',
      body: {
        code: '00',
        desc: 'success',
        success: true,
        data: {
          orderCode: 999888777,
          amount: realTotal,
          description: orderCodeA,
          status: 'PAID',
        },
        signature: '0000000000000000000000000000000000000000000000000000000000000000',
      },
    });
    const ordAfterWebhook = await db.query('SELECT PaymentStatus, Status FROM Orders WHERE OrderCode = @code', { code: orderCodeA });
    const pSt = String(ordAfterWebhook.recordset[0]?.PaymentStatus ?? ordAfterWebhook.recordset[0]?.paymentstatus ?? '');
    record(
      '6a. PayOS Webhook giả mạo chữ ký',
      rWebhook.status === 401 && pSt.toUpperCase() === 'UNPAID',
      `HTTP ${rWebhook.status}, đơn #${orderCodeA} vẫn giữ PaymentStatus=${pSt}`
    );

    const maliciousSvg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>').toString('base64');
    const rSvg = await api('/api/admin/upload-product-image', {
      method: 'POST',
      token: tokenSubAdmin,
      body: {
        filename: 'evil.png',
        data: `data:image/svg+xml;base64,${maliciousSvg}`,
      },
    });
    record(
      '6b. Upload file SVG chứa <script> giả mạo đuôi .png',
      rSvg.status === 400,
      `HTTP ${rSvg.status} (${rSvg.json?.message || ''})`
    );
  } finally {
    // =========================================================================
    // DỌN SẠCH 100% DỮ LIỆU TEST TRONG DATABASE
    // =========================================================================
    console.log('\n🧹 Đang dọn sạch dữ liệu test trong PostgreSQL...');
    try {
      for (const code of createdOrderCodes) {
        const oRes = await db.query('SELECT OrderId FROM Orders WHERE OrderCode = @code', { code });
        const oid = oRes.recordset[0]?.OrderId ?? oRes.recordset[0]?.orderid;
        if (oid) {
          await db.query('DELETE FROM OrderStatusHistory WHERE OrderId = @oid', { oid }).catch(() => {});
          await db.query('DELETE FROM OrderItems WHERE OrderId = @oid', { oid }).catch(() => {});
          await db.query('DELETE FROM coupon_usages WHERE order_id = @oid OR order_code = @code', { oid, code }).catch(() => {});
          await db.query('DELETE FROM Notifications WHERE Message LIKE @pat', { pat: `%${code}%` }).catch(() => {});
          await db.query('DELETE FROM Orders WHERE OrderId = @oid', { oid }).catch(() => {});
        }
      }

      if (productSnapshot) {
        const pid = Number(productSnapshot.ProductId ?? productSnapshot.productid);
        await db.query(
          `UPDATE Products SET StockBox = @sb, StockCard = @sc, Stock = @st, Status = @status WHERE ProductId = @pid`,
          {
            pid,
            sb: Number(productSnapshot.StockBox ?? productSnapshot.stockbox ?? 0),
            sc: Number(productSnapshot.StockCard ?? productSnapshot.stockcard ?? 0),
            st: Number(productSnapshot.Stock ?? productSnapshot.stock ?? 0),
            status: productSnapshot.Status ?? productSnapshot.status ?? 'in_stock',
          }
        ).catch(() => {});
      }

      for (const code of createdCouponCodes) {
        await db.query('DELETE FROM coupon_usages WHERE UPPER(code) = @code', { code: code.toUpperCase() }).catch(() => {});
        await db.query('DELETE FROM Coupons WHERE UPPER(Code) = @code', { code: code.toUpperCase() }).catch(() => {});
      }

      if (createdRewardId) {
        await db.query('DELETE FROM loyalty_redemptions WHERE reward_id = @rid', { rid: createdRewardId }).catch(() => {});
        await db.query('DELETE FROM loyalty_rewards WHERE id = @rid', { rid: createdRewardId }).catch(() => {});
      }

      for (const uid of createdUserIds) {
        await db.query('DELETE FROM loyalty_mission_claims WHERE user_id = @uid', { uid }).catch(() => {});
        await db.query('DELETE FROM loyalty_transactions WHERE user_id = @uid', { uid }).catch(() => {});
        await db.query('DELETE FROM loyalty_redemptions WHERE user_id = @uid', { uid }).catch(() => {});
        await db.query('DELETE FROM Notifications WHERE UserId = @uid', { uid }).catch(() => {});
        await db.query('DELETE FROM Users WHERE UserId = @uid', { uid }).catch(() => {});
      }
      console.log('✅ Đã hoàn trả tồn kho & xóa sạch toàn bộ dữ liệu Red-Team test khỏi DB.');
    } catch (cleanErr) {
      console.error('⚠️ Lỗi khi dọn dữ liệu test:', cleanErr.message);
    }
    if (typeof db.close === 'function') {
      await db.close().catch(() => {});
    } else if (db.pool && typeof db.pool.end === 'function') {
      await db.pool.end().catch(() => {});
    } else {
      const p = await db.getPool?.().catch(() => null);
      if (p && typeof p.end === 'function') await p.end().catch(() => {});
    }
  }

  console.log('\n=== TỔNG KẾT RED-TEAM LOCAL (localhost:5000) ===');
  const failed = results.filter((r) => r.status !== 'BỊ CHẶN');
  console.log(`Tổng: ${results.length} kịch bản | BỊ CHẶN: ${results.length - failed.length} | LỌT: ${failed.length}`);
  if (failed.length > 0) process.exit(1);
}

main().catch((err) => {
  console.error('❌ Lỗi chạy script:', err);
  process.exit(1);
});
