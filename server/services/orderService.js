/**
 * ORDER SERVICE — MÁY TRẠNG THÁI ĐƠN HÀNG & QUẢN LÝ TỒN KHO TRANSACTIONAL (SUPABASE POSTGRESQL)
 */
const crypto = require('crypto');
const db = require('../config/db');
const { getSettings } = require('./settingsService');
const { calcDiscountedPrice } = require('./productService');
const mailService = require('./mailService');
const notificationService = require('./notificationService');
const { badRequest, notFound, conflict, forbidden } = require('../utils/http');
const v = require('../utils/validate');

let _payosCacheInvalidator = null;
function registerPayosCacheInvalidator(fn) {
  _payosCacheInvalidator = typeof fn === 'function' ? fn : null;
}
function invalidatePayosCache(orderCode) {
  if (_payosCacheInvalidator && orderCode) {
    try { _payosCacheInvalidator(orderCode); } catch (_) {}
  }
}

let _payosLinkBuilder = null;
function registerPayosLinkBuilder(fn) {
  _payosLinkBuilder = typeof fn === 'function' ? fn : null;
}
async function createPayosLinkForOrder(order, opts = {}) {
  if (!_payosLinkBuilder || !order) return null;
  return _payosLinkBuilder(order, opts);
}

let _orderItemLineTotalGenPromise = null;
async function isOrderItemLineTotalGenerated() {
  if (!_orderItemLineTotalGenPromise) {
    _orderItemLineTotalGenPromise = db.query(`
      SELECT is_generated
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'orderitems'
        AND column_name = 'linetotal'
      LIMIT 1
    `).then((res) => {
      const val = res.recordset?.[0]?.is_generated || '';
      return String(val).toUpperCase() === 'ALWAYS';
    }).catch(() => true);
  }
  return _orderItemLineTotalGenPromise;
}

let _pickupSchemaReady = false;
async function ensurePickupColumns() {
  if (_pickupSchemaReady) return;
  _pickupSchemaReady = true;
  try {
    await db.query(`
      ALTER TABLE Orders
        ADD COLUMN IF NOT EXISTS pickup_date DATE NULL,
        ADD COLUMN IF NOT EXISTS pickup_expires_at TIMESTAMPTZ NULL;
    `);
  } catch (_) {
    // Ignore if already exists or read-only
  }
}

function getVnTodayStr() {
  const vnNow = new Date(Date.now() + 7 * 60 * 60 * 1000);
  return vnNow.toISOString().slice(0, 10);
}

function formatDateDMY(isoDate) {
  const m = String(isoDate || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(isoDate || '');
}

function parseValidatedPickupDate(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    throw badRequest('Ngày hẹn đến lấy xe tại Showroom không hợp lệ (định dạng YYYY-MM-DD)');
  }
  const todayStr = getVnTodayStr();
  const maxDate = new Date(todayStr + 'T00:00:00Z');
  maxDate.setUTCDate(maxDate.getUTCDate() + 7);
  const maxStr = maxDate.toISOString().slice(0, 10);
  if (s < todayStr) {
    throw badRequest('Ngày hẹn đến Showroom phải từ hôm nay trở đi');
  }
  if (s > maxStr) {
    throw badRequest('Showroom chỉ giữ xe tối đa 7 ngày kể từ hôm nay. Vui lòng chọn ngày hẹn trong vòng 7 ngày tới!');
  }
  return s;
}

const ALLOWED_TRANSITIONS = {
  PENDING:   ['CONFIRMED', 'PREPARING', 'SHIPPING', 'CANCELLED'],
  CONFIRMED: ['PREPARING', 'SHIPPING', 'DELIVERED', 'CANCELLED'],
  PREPARING: ['SHIPPING', 'DELIVERED', 'CANCELLED'],
  SHIPPING:  ['DELIVERED', 'CANCELLED'],
  DELIVERED: [],
  CANCELLED: []
};

const ORDER_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateOrderCode() {
  const d = new Date();
  const ymd = d.getFullYear().toString()
    + String(d.getMonth() + 1).padStart(2, '0')
    + String(d.getDate()).padStart(2, '0');
  const bytes = crypto.randomBytes(6);
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += ORDER_CODE_ALPHABET[bytes[i] % ORDER_CODE_ALPHABET.length];
  }
  return `MGT-${ymd}-${suffix}`;
}

function extractStructuredAddress(payload = {}) {
  const rawType = payload.addressType ?? payload.address_type;
  const isOld = String(rawType || '').trim().toLowerCase() === 'old';
  const addressType = isOld ? 'old' : 'new';

  const provinceCode = v.cleanStr(payload.provinceCode ?? payload.province_code, 32) || null;
  const provinceName = v.cleanStr(payload.provinceName ?? payload.province_name, 150) || null;
  const districtCode = isOld ? (v.cleanStr(payload.districtCode ?? payload.district_code, 32) || null) : null;
  const districtName = isOld ? (v.cleanStr(payload.districtName ?? payload.district_name, 150) || null) : null;
  const wardCode = v.cleanStr(payload.wardCode ?? payload.ward_code, 32) || null;
  const wardName = v.cleanStr(payload.wardName ?? payload.ward_name, 150) || null;
  const rawStreet = payload.streetDetail ?? payload.street_detail;
  const streetDetail = (rawStreet !== undefined && rawStreet !== null)
    ? (String(rawStreet).trim().slice(0, 500) || null)
    : null;

  const hasStructured = Boolean(provinceCode || provinceName || wardCode || wardName || streetDetail);
  const composedAddress = (streetDetail && wardName && provinceName)
    ? [streetDetail, wardName, isOld ? districtName : null, provinceName].filter(Boolean).join(', ').slice(0, 255)
    : '';

  return {
    addressType,
    isOld,
    provinceCode,
    provinceName,
    districtCode,
    districtName,
    wardCode,
    wardName,
    streetDetail,
    hasStructured,
    composedAddress
  };
}

async function createOrder(payload, authUser = null) {
  const fullName = v.cleanStr(payload.fullName, 100);
  const phone = v.cleanStr(payload.phone, 20);
  const email = v.cleanStr(payload.email, 150);
  const structAddr = extractStructuredAddress(payload);
  const address = v.cleanStr(payload.address, 255) || structAddr.composedAddress;
  const note = v.cleanStr(payload.note, 500);

  const rawPay = String(payload.paymentMethod || 'BANK_TRANSFER').toUpperCase();
  const paymentMethod = ['COD', 'BANK_TRANSFER', 'DEPOSIT', 'VIETQR_PAYOS', 'PAYOS'].includes(rawPay)
    ? (rawPay === 'PAYOS' ? 'VIETQR_PAYOS' : rawPay)
    : (rawPay === 'VIETQR' || rawPay === 'BANK' || rawPay === 'FULL_TRANSFER' ? 'BANK_TRANSFER' : 'COD');

  const rawShip = String(payload.shippingMethod || 'SPX').toUpperCase();
  const shippingMethod = rawShip.includes('PICKUP') ? 'PICKUP' : 'SPX';

  let pickupDate = null;
  if (shippingMethod === 'PICKUP') {
    pickupDate = parseValidatedPickupDate(payload.pickupDate ?? payload.pickup_date);
    if (!pickupDate) {
      throw badRequest('Vui lòng chọn ngày hẹn đến nhận xe tại Showroom Biên Hòa (tối đa giữ xe 7 ngày)');
    }
  }

  if (fullName.length < 2) throw badRequest('Vui lòng nhập họ tên người nhận (tối thiểu 2 ký tự)');
  if (!v.isVNPhone(phone)) throw badRequest('Số điện thoại không đúng định dạng Việt Nam');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw badRequest('Địa chỉ Email không hợp lệ');
  if (shippingMethod === 'SPX' && address.length < 5) {
    throw badRequest('Vui lòng nhập địa chỉ nhận hàng chi tiết');
  }

  const reqItems = Array.isArray(payload.items) ? payload.items : [];
  if (reqItems.length === 0) throw badRequest('Giỏ hàng đang trống');

  const merged = new Map();
  for (const raw of reqItems) {
    const pid = v.posInt(raw.productId || raw.ProductId || raw.id, 0);
    const qty = v.posInt(raw.quantity || raw.Quantity, 0);
    const packType = String(raw.packType || raw.packagingOption || 'box').toLowerCase() === 'card' ? 'card' : 'box';
    if (!pid || !qty) throw badRequest('Sản phẩm hoặc số lượng trong giỏ không hợp lệ');
    const key = `${pid}_${packType}`;
    const prev = merged.get(key);
    merged.set(key, {
      productId: pid,
      packType,
      quantity: (prev ? prev.quantity : 0) + qty
    });
  }

  const cfg = await getSettings();
  // Chạy DDL schema check TRƯỚC khi mở transaction để tránh self-deadlock giữa SELECT (ACCESS SHARE) và ALTER TABLE (ACCESS EXCLUSIVE)
  await ensurePickupColumns();

  const created = await db.withTransaction(async (q) => {
    const lineItems = [];
    let subtotal = 0;
    let depositRequired = 0;
    let hasPreOrder = false;
    let preOrderExpected = null;

    for (const entry of merged.values()) {
      const { productId, packType, quantity } = entry;
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
        throw badRequest('Số lượng đặt cho mỗi mẫu xe phải từ 1 đến 50 chiếc!');
      }
      const pRes = await q(`
        SELECT ProductId, Sku, Name, Price, OldPrice, PriceBox, PriceCard, DiscountPercent,
               PackagingType, DepositAmount, DepositPercent, ExpectedDelivery, ReleaseDate,
               Stock, StockBox, StockCard, Status, IsActive
        FROM Products
        WHERE ProductId = @pid
        FOR UPDATE
      `, { pid: productId });

      if (pRes.recordset.length === 0 || !pRes.recordset[0].IsActive) {
        throw badRequest(`Sản phẩm #${productId} không tồn tại hoặc đã ngừng kinh doanh`);
      }
      const p = pRes.recordset[0];
      const isPreOrder = p.Status === 'pre_order';
      if (isPreOrder) {
        hasPreOrder = true;
        if (p.ExpectedDelivery && !preOrderExpected) {
          preOrderExpected = p.ExpectedDelivery;
        } else if (p.ReleaseDate && !preOrderExpected) {
          preOrderExpected = `Tháng ${new Date(p.ReleaseDate).getMonth() + 1}/${new Date(p.ReleaseDate).getFullYear()}`;
        }
      }

      const effectivePack = p.PackagingType === 'card_only'
        ? 'card'
        : (p.PackagingType === 'box_only' ? 'box' : packType);

      // Phân tách tồn kho độc lập: Hộp Box vs Vỉ Card
      let sBox = (p.StockBox != null) ? Number(p.StockBox) : ((p.stockbox != null) ? Number(p.stockbox) : 0);
      let sCard = (p.StockCard != null) ? Number(p.StockCard) : ((p.stockcard != null) ? Number(p.stockcard) : 0);
      if (p.PackagingType === 'box_only') sCard = 0;
      if (p.PackagingType === 'card_only') sBox = 0;
      if (sBox === 0 && sCard === 0 && Number(p.Stock || p.stock || 0) > 0) {
        if (p.PackagingType === 'card_only') sCard = Number(p.Stock || p.stock);
        else if (p.PackagingType === 'box_only') sBox = Number(p.Stock || p.stock);
        else {
          sBox = Math.ceil(Number(p.Stock || p.stock) * 0.5);
          sCard = Math.floor(Number(p.Stock || p.stock) * 0.5);
        }
      }

      const totalStock = Math.max(Number(p.Stock ?? p.stock ?? 0), (sBox + sCard));

      if (p.Status === 'sold_out' || totalStock <= 0) {
        throw conflict(isPreOrder ? `Mẫu xe "${p.Name}" hiện đã hết toàn bộ suất đặt cọc!` : `Mẫu xe "${p.Name}" hiện đã hết hàng trong kho!`);
      }

      // Giới hạn chống gom hàng đầu cơ cho xe Pre-Order: tối đa 5 xe / mẫu
      if (isPreOrder && quantity > 5) {
        throw badRequest(`Để đảm bảo quyền lợi sưu tầm công bằng, mỗi đơn hàng chỉ được đặt cọc tối đa 5 chiếc cho mẫu "${p.Name}"!`);
      }

      const packLabel = effectivePack === 'card' ? 'Bản Vỉ Card' : 'Bản Hộp Box';
      const slotWord = isPreOrder ? 'suất đặt cọc' : 'xe trong kho';
      const availableForPack = effectivePack === 'card' ? sCard : sBox;

      if (availableForPack <= 0) {
        throw conflict(isPreOrder ? `Mẫu xe "${p.Name}" (${packLabel}) hiện đã hết suất đặt cọc! Vui lòng chọn bản còn lại.` : `Mẫu xe "${p.Name}" (${packLabel}) hiện đã hết hàng trong kho! Vui lòng chọn bản còn lại.`);
      } else if (availableForPack < quantity) {
        throw conflict(`Mẫu xe "${p.Name}" (${packLabel}) chỉ còn ${availableForPack} ${slotWord} khả dụng (bạn đặt ${quantity}).`);
      }

      const nextBox = effectivePack === 'box' ? Math.max(0, sBox - quantity) : sBox;
      const nextCard = effectivePack === 'card' ? Math.max(0, sCard - quantity) : sCard;
      const nextTotal = Math.max(0, nextBox + nextCard);

      await q(`
        UPDATE Products
        SET StockBox = @nBox,
            StockCard = @nCard,
            Stock = @nTot,
            Status = CASE 
              WHEN @nTot <= 0 THEN 'sold_out' 
              ELSE Status 
            END,
            UpdatedAt = NOW()
        WHERE ProductId = @pid
      `, { pid: productId, nBox: nextBox, nCard: nextCard, nTot: nextTotal });

      const disc = Math.min(80, Math.max(0, Number(p.DiscountPercent || 0)));
      const baseBox = Number(p.PriceBox || 0) > 0 ? Number(p.PriceBox) : Number(p.Price);
      const baseCard = Number(p.PriceCard || 0) > 0 ? Number(p.PriceCard) : (p.PackagingType === 'box_only' ? baseBox : baseBox + 60000);
      const finalBox = disc > 0 ? calcDiscountedPrice(baseBox, disc) : Number(p.Price || baseBox);
      const finalCard = disc > 0 ? calcDiscountedPrice(baseCard, disc) : baseCard;

      const unitPrice = effectivePack === 'card' ? finalCard : finalBox;
      const lineTotal = unitPrice * quantity;
      subtotal += lineTotal;

      const depPct = Math.min(100, Math.max(10, Number(p.DepositPercent || 30)));
      const unitDeposit = isPreOrder ? Math.round(unitPrice * (depPct / 100)) : 0;
      depositRequired += unitDeposit * quantity;

      lineItems.push({
        productId: p.ProductId,
        productName: p.Name,
        packagingOption: effectivePack,
        unitPrice,
        quantity,
        lineTotal,
        isPreOrder,
        expectedDelivery: p.ExpectedDelivery || null
      });
    }

    const rawCfgShip = Number(cfg.shipping_fee);
    const baseShipping = Number.isFinite(rawCfgShip) && rawCfgShip >= 0 ? rawCfgShip : 11000;
    const shippingFee = shippingMethod === 'PICKUP' ? 0 : baseShipping;

    const protectorFee = 0;
    const voucherCode = String(payload.voucherCode || '').trim().toUpperCase();
    let voucherDiscount = 0;
    if (voucherCode) {
      try {
        const couponService = require('./couponService');
        const userContext = authUser || { email, phone };
        const vRes = await couponService.validateAndApplyCoupon(voucherCode, subtotal, userContext, { phone, email });
        if (vRes && vRes.valid) {
          voucherDiscount = Number(vRes.discount || 0);
        } else if (vRes && !vRes.valid) {
          throw badRequest(vRes.message || 'Mã giảm giá không hợp lệ hoặc đã hết lượt sử dụng!');
        }
      } catch (e) {
        if (e.status === 400 || (e.message && e.message.includes('Mã giảm giá'))) throw e;
        console.warn('[ORDER] Lỗi kiểm tra voucher:', e.message);
      }
    }

    // TÁCH BẠCH TUYỆT ĐỐI TIỀN HÀNG CỦA SHOP & PHÍ VẬN CHUYỂN CỦA ĐƠN VỊ SPX EXPRESS (11.000đ)
    const productPayable = Math.max(0, subtotal + protectorFee - voucherDiscount);
    const total = productPayable + shippingFee;
    let finalPaymentMethod = paymentMethod;
    if (hasPreOrder && finalPaymentMethod !== 'VIETQR_PAYOS') finalPaymentMethod = 'DEPOSIT';

    // KIỂM TRA ĐIỀU KIỆN SHIP COD 100% PHÒNG CHỐNG BOM ĐƠN (CHỈ TÍNH TIỀN HÀNG ĐƠN ĐÃ GIAO DELIVERED, TRỪ PHÍ SHIP)
    if (finalPaymentMethod === 'COD') {
      if (hasPreOrder) {
        throw badRequest('Đơn hàng chứa mẫu xe Pre-Order bắt buộc đặt cọc giữ suất trước qua VietQR!');
      }
      let isCodEligible = false;
      let totalAccumulated = 0;
      const uid = authUser ? Number(authUser.userId || authUser.id || 0) : 0;
      let uEmail = (authUser && authUser.email) ? String(authUser.email).trim().toLowerCase() : (email ? String(email).trim().toLowerCase() : '');
      let cleanPhone = phone ? String(phone).replace(/[\s.\-()]/g, '') : '';

      if (uid > 0 && (!uEmail || !cleanPhone)) {
        const uRowRes = await q('SELECT Email, Phone FROM Users WHERE UserId = @uid LIMIT 1', { uid });
        const uRow = uRowRes.recordset && uRowRes.recordset[0];
        if (uRow) {
          if (!uEmail && (uRow.Email || uRow.email)) uEmail = String(uRow.Email || uRow.email).trim().toLowerCase();
          if (!cleanPhone && (uRow.Phone || uRow.phone)) cleanPhone = String(uRow.Phone || uRow.phone).replace(/[\s.\-()]/g, '');
        }
      }

      if (uid > 0 || uEmail || cleanPhone) {
        const userOrdersRes = await q(`
          SELECT COALESCE(SUM(
            CASE WHEN UPPER(Status) = 'DELIVERED'
                 THEN GREATEST(0, COALESCE(Total, 0) - COALESCE(ShippingFee, 0))
                 ELSE 0
            END
          ), 0) AS total_accumulated
          FROM Orders
          WHERE UPPER(Status) = 'DELIVERED'
            AND (
              (UserId = @uid AND @uid > 0)
              OR (
                (UserId IS NULL OR UserId = 0)
                AND (
                  (@uEmail <> '' AND Email IS NOT NULL AND LOWER(TRIM(Email)) = @uEmail)
                  OR (@cleanPhone <> '' AND Phone IS NOT NULL AND REGEXP_REPLACE(Phone, '[\\s.\\-()]', '', 'g') = @cleanPhone)
                )
              )
            )
        `, { uid, uEmail: uEmail || '', cleanPhone: cleanPhone || '' });
        totalAccumulated = Number(userOrdersRes.recordset[0]?.total_accumulated || 0);
        if (totalAccumulated > 1000000) {
          isCodEligible = true;
        }
      }

      if (!isCodEligible) {
        throw badRequest(`Phương thức "Thanh toán khi nhận hàng (Ship COD 100%)" chỉ dành cho thành viên VIP Bạch Kim trở lên (đã tích lũy tiền hàng trên 1.000.000đ để đảm bảo an toàn đơn hàng). Tích lũy hiện tại của bạn: ${new Intl.NumberFormat('vi-VN').format(totalAccumulated)}đ. Vui lòng chọn Đặt cọc 30% hoặc Chuyển khoản VietQR!`);
      }
    }

    // Tiền cọc 30% CHỈ TÍNH TRÊN TIỀN SẢN PHẨM CỦA SHOP (productPayable), TUYỆT ĐỐI KHÔNG CỘNG PHÍ SHIP SPX 11K VÀO CỌC!
    const isPartialDepositMode = finalPaymentMethod === 'DEPOSIT' || (hasPreOrder && finalPaymentMethod === 'VIETQR_PAYOS');
    let depositAmount = 0;
    if (isPartialDepositMode && productPayable > 0) {
      if (hasPreOrder && depositRequired > 0) {
        const grossGoods = Math.max(1, subtotal + protectorFee);
        const rawPreDeposit = depositRequired + Math.round(protectorFee * 0.3);
        depositAmount = Math.min(productPayable, Math.round(rawPreDeposit * (productPayable / grossGoods)));
      } else {
        depositAmount = Math.min(productPayable, Math.round(productPayable * 0.3));
      }
    }

    // Tự động tìm kiếm và gắn UserId nếu khách hàng đã có tài khoản (theo email hoặc SĐT)
    let finalUserId = authUser ? (authUser.userId || authUser.id) : null;
    if (!finalUserId && (email || phone)) {
      try {
        const cleanP = phone ? String(phone).replace(/[\s.\-()]/g, '') : '';
        const uLookup = await q(`
          SELECT UserId FROM Users
          WHERE (LOWER(Email) = LOWER(@em) AND @em <> '')
             OR (REPLACE(REPLACE(REPLACE(Phone, ' ', ''), '-', ''), '.', '') = @ph AND @ph <> '')
          LIMIT 1
        `, { em: email ? String(email).trim().toLowerCase() : '', ph: cleanP });
        if (uLookup.recordset && uLookup.recordset[0]?.UserId) {
          finalUserId = Number(uLookup.recordset[0].UserId);
        }
      } catch (lookupErr) {
        console.warn('[ORDER] User lookup auto-link error:', lookupErr.message);
      }
    }

    let orderCode = generateOrderCode();
    for (let attempt = 0; attempt < 5; attempt++) {
      const existingCode = await q('SELECT 1 FROM Orders WHERE OrderCode = @code LIMIT 1', { code: orderCode });
      if (!existingCode.recordset || existingCode.recordset.length === 0) break;
      orderCode = generateOrderCode();
    }
    const pickupExpiresAt = shippingMethod === 'PICKUP' ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() : null;
    const pickupNoteTag = shippingMethod === 'PICKUP' && pickupDate && !String(note || '').includes('HẸN LẤY SHOWROOM')
      ? `[HẸN LẤY SHOWROOM: ${formatDateDMY(pickupDate)} • Giữ tối đa 7 ngày]`
      : '';
    const finalOrderNote = [pickupNoteTag, note].filter(Boolean).join(' | ');

    let oIns;
    try {
      oIns = await q(`
        INSERT INTO Orders
          (OrderCode, UserId, FullName, Phone, Email, Address,
           address_type, province_code, province_name, district_code, district_name, ward_code, ward_name, street_detail,
           Note, ShippingMethod, pickup_date, pickup_expires_at, PaymentMethod, PaymentStatus,
           Subtotal, ShippingFee, Total, DepositAmount, StockReserved,
           HasPreOrder, PreOrderExpected, Status)
        VALUES
          (@code, @uid, @name, @phone, @email, @addr,
           @addressType, @provinceCode, @provinceName, @districtCode, @districtName, @wardCode, @wardName, @streetDetail,
           @note, @shipMethod, @pickupDate, @pickupExpiresAt, @payMethod, 'UNPAID',
           @sub, @ship, @tot, @dep, TRUE,
           @hasPre, @preExp, 'PENDING')
        RETURNING *
      `, {
        code: orderCode,
        uid: finalUserId,
        name: fullName,
        phone: phone,
        email: email || null,
        addr: shippingMethod === 'PICKUP' && !address ? 'Nhận tại cửa hàng Showroom Biên Hòa' : address,
        addressType: structAddr.addressType,
        provinceCode: structAddr.provinceCode,
        provinceName: structAddr.provinceName,
        districtCode: structAddr.districtCode,
        districtName: structAddr.districtName,
        wardCode: structAddr.wardCode,
        wardName: structAddr.wardName,
        streetDetail: structAddr.streetDetail,
        note: finalOrderNote || null,
        shipMethod: shippingMethod,
        pickupDate,
        pickupExpiresAt,
        payMethod: finalPaymentMethod,
        sub: subtotal,
        ship: shippingFee,
        tot: total,
        dep: depositAmount,
        hasPre: hasPreOrder,
        preExp: preOrderExpected || (hasPreOrder ? 'Tháng 11/2026' : null)
      });
    } catch (insErr) {
      // Fallback an toàn: nếu database có constraint cũ chưa cập nhật, ghi nhận dạng BANK_TRANSFER với ghi chú PayOS
      if (insErr.message && insErr.message.includes('ck_orders_payment') && (finalPaymentMethod === 'VIETQR_PAYOS' || finalPaymentMethod === 'PAYOS')) {
        console.warn('[ORDER] DB constraint fallback: storing BANK_TRANSFER instead of VIETQR_PAYOS');
        oIns = await q(`
          INSERT INTO Orders
            (OrderCode, UserId, FullName, Phone, Email, Address,
             address_type, province_code, province_name, district_code, district_name, ward_code, ward_name, street_detail,
             Note, ShippingMethod, pickup_date, pickup_expires_at, PaymentMethod, PaymentStatus,
             Subtotal, ShippingFee, Total, DepositAmount, StockReserved,
             HasPreOrder, PreOrderExpected, Status)
          VALUES
            (@code, @uid, @name, @phone, @email, @addr,
             @addressType, @provinceCode, @provinceName, @districtCode, @districtName, @wardCode, @wardName, @streetDetail,
             @note, @shipMethod, @pickupDate, @pickupExpiresAt, 'BANK_TRANSFER', 'UNPAID',
             @sub, @ship, @tot, @dep, TRUE,
             @hasPre, @preExp, 'PENDING')
          RETURNING *
        `, {
          code: orderCode,
          uid: finalUserId,
          name: fullName,
          phone: phone,
          email: email || null,
          addr: shippingMethod === 'PICKUP' && !address ? 'Nhận tại cửa hàng Showroom Biên Hòa' : address,
          addressType: structAddr.addressType,
          provinceCode: structAddr.provinceCode,
          provinceName: structAddr.provinceName,
          districtCode: structAddr.districtCode,
          districtName: structAddr.districtName,
          wardCode: structAddr.wardCode,
          wardName: structAddr.wardName,
          streetDetail: structAddr.streetDetail,
          note: (finalOrderNote ? finalOrderNote + ' | ' : '') + '[Thanh toán VietQR PayOS]',
          shipMethod: shippingMethod,
          pickupDate,
          pickupExpiresAt,
          sub: subtotal,
          ship: shippingFee,
          tot: total,
          dep: depositAmount,
          hasPre: hasPreOrder,
          preExp: preOrderExpected || (hasPreOrder ? 'Tháng 11/2026' : null)
        });
      } else {
        throw insErr;
      }
    }
    const order = oIns.recordset[0];

    for (const it of lineItems) {
      const oiIns = await q(`
        INSERT INTO OrderItems (OrderId, ProductId, ProductName, PackagingOption, UnitPrice, Quantity)
        VALUES (@oid, @pid, @pname, @pack, @uprice, @qty)
        RETURNING OrderItemId
      `, {
        oid: order.OrderId,
        pid: it.productId,
        pname: it.productName,
        pack: it.packagingOption,
        uprice: it.unitPrice,
        qty: it.quantity
      });
      if (oiIns.recordset && oiIns.recordset[0]) {
        it.orderItemId = Number(oiIns.recordset[0].OrderItemId ?? oiIns.recordset[0].orderitemid);
      }
    }

    await q(`
      INSERT INTO OrderStatusHistory (OrderId, FromStatus, ToStatus, Note, ChangedBy)
      VALUES (@oid, NULL, 'PENDING', 'Khách tạo đơn và giữ hàng', @by)
    `, {
      oid: order.OrderId,
      by: authUser ? authUser.userId : null
    });

    if (voucherCode && voucherDiscount > 0) {
      try {
        const couponService = require('./couponService');
        await couponService.recordCouponUsage(voucherCode, order.OrderId, order.OrderCode, authUser, phone, email, q);
      } catch (cErr) {
        console.warn('[ORDER] recordCouponUsage error:', cErr.message);
      }
    }

    if (finalUserId && finalUserId > 0) {
      const loyaltyService = require('./loyaltyService');
      await loyaltyService.awardOrderPlacedPointsInTx(q, {
        userId: finalUserId,
        orderId: order.OrderId,
        orderCode: order.OrderCode,
        isRedemptionOrder: false
      });
    }

    return mapOrder(order, lineItems);
  });

  if (created) {
    await notificationService.notifyOrderCreated(created).catch((err) => {
      console.warn('[Notification] notifyOrderCreated warning:', err.message);
    });
  }

  if (created && (created.email || created.customer?.email)) {
    mailService.sendOrderConfirmationEmail(created).catch(err => {
      console.warn('[MailService] Failed to send order confirmation email:', err.message);
    });
  }

  return created;
}

async function transitionOrderStatus(orderIdOrCode, toStatus, { note, cancelReason, actorId = null, isAdmin = false, trackingCode = null, trackingCarrier = null } = {}) {
  const target = String(toStatus || '').toUpperCase();
  if (!ALLOWED_TRANSITIONS[target] && target !== 'DELIVERED' && target !== 'CANCELLED') {
    throw badRequest(`Trạng thái "${toStatus}" không hợp lệ`);
  }

  const resOrder = await db.withTransaction(async (q) => {
    const isNum = /^\d+$/.test(String(orderIdOrCode));
    const oRes = await q(`
      SELECT * FROM Orders
      WHERE ${isNum ? 'OrderId = @val' : 'OrderCode = @val'}
      FOR UPDATE
    `, { val: isNum ? parseInt(orderIdOrCode, 10) : String(orderIdOrCode) });

    if (oRes.recordset.length === 0) throw notFound('Không tìm thấy đơn hàng');
    const order = oRes.recordset[0];

    const fromStatus = String(order.Status).toUpperCase();
    if (fromStatus === target) {
      return { orderId: order.OrderId, changed: false, fromStatus, isPreOrderArrived: false };
    }

    const allowed = ALLOWED_TRANSITIONS[fromStatus] || [];
    if (!allowed.includes(target)) {
      throw conflict(`Không thể chuyển đơn từ "${fromStatus}" sang "${target}"`);
    }

    if (!isAdmin && !(fromStatus === 'PENDING' && target === 'CANCELLED') && !(fromStatus === 'SHIPPING' && target === 'DELIVERED')) {
      throw conflict('Bạn chỉ có thể hủy đơn khi đơn đang ở trạng thái Chờ xác nhận hoặc xác nhận nhận hàng khi đơn đang giao');
    }

    // RÀNG BUỘC VÒNG ĐỜI TRẠNG THÁI (STATE MACHINE) CHO ĐƠN PRE-ORDER (HÀNG ĐẶT TRƯỚC TỪ HÃNG):
    // 1. preorder_pending (PENDING): Chờ duyệt cọc / Chờ thanh toán -> Chuyển sang CONFIRMED hoặc CANCELLED
    // 2. waiting_from_manufacturer (CONFIRMED & !isGoodsArrived): Đang chờ hãng gửi về -> Tuyệt đối cấm gán SPX, cấm nhảy sang SHIPPING hoặc DELIVERED! Chỉ chuyển sang PREPARING khi bấm "Báo Hàng Về" (arrived_local_warehouse) hoặc CANCELLED
    // 3. arrived_local_warehouse (PREPARING & isGoodsArrived): Hàng đã về kho Biên Hòa -> Mở khóa gán mã vận đơn SPX và chuyển sang SHIPPING
    // 4. shipping (SHIPPING): Đang giao hàng SPX -> Chuyển sang DELIVERED khi hoàn tất
    const isPreOrder = Boolean(order.HasPreOrder || order.haspreorder);
    const isGoodsArrived = Boolean(order.PreOrderNotified || order.preordernotified);

    if (isPreOrder) {
      if (!isGoodsArrived) {
        // Đơn Pre-Order đang ở giai đoạn chờ hãng sản xuất gửi về
        if (['SHIPPING', 'DELIVERED'].includes(target)) {
          throw badRequest('Sản phẩm Pre-order chưa về kho (đang chờ hãng gửi về), không thể gán mã vận đơn hoặc giao hàng! Vui lòng bấm "Báo Hàng Về" sau khi lô xe cập bến kho Biên Hòa.');
        }
        if (trackingCode && String(trackingCode).trim()) {
          throw badRequest('Sản phẩm Pre-order chưa về kho, không thể gán mã vận đơn SPX! Vui lòng bấm "Báo Hàng Về" sau khi xe cập bến kho Biên Hòa.');
        }
        if (fromStatus === 'CONFIRMED' && !['PREPARING', 'CANCELLED'].includes(target)) {
          throw badRequest('Đơn Pre-order đang chờ hãng chỉ có thể chuyển sang "Hàng đã về kho" (PREPARING) khi bấm "Báo Hàng Về", hoặc Hủy đơn.');
        }
      }

      if (target === 'PREPARING' && !isGoodsArrived) {
        // Tự động kích hoạt PreOrderNotified khi chuyển sang PREPARING
        await q('UPDATE Orders SET PreOrderNotified = TRUE, UpdatedAt = NOW() WHERE OrderId = @oid', { oid: order.OrderId });
      }
    }

    if (target === 'CANCELLED' && (order.StockReserved || order.stockreserved)) {
      const itemsRes = await q('SELECT ProductId, Quantity, PackagingOption FROM OrderItems WHERE OrderId = @oid', { oid: order.OrderId });
      for (const it of itemsRes.recordset) {
        const itemPack = String(it.PackagingOption || it.packagingoption || 'box').toLowerCase() === 'card' ? 'card' : 'box';
        await q(`
          UPDATE Products
          SET StockBox = CASE WHEN @pack = 'box' THEN COALESCE(StockBox, 0) + @qty ELSE COALESCE(StockBox, 0) END,
              StockCard = CASE WHEN @pack = 'card' THEN COALESCE(StockCard, 0) + @qty ELSE COALESCE(StockCard, 0) END,
              Stock = (
                (CASE WHEN @pack = 'box' THEN COALESCE(StockBox, 0) + @qty ELSE COALESCE(StockBox, 0) END) +
                (CASE WHEN @pack = 'card' THEN COALESCE(StockCard, 0) + @qty ELSE COALESCE(StockCard, 0) END)
              ),
              Status = CASE 
                WHEN Status = 'sold_out' THEN 
                  (CASE WHEN COALESCE(DepositPercent, 0) > 0 OR COALESCE(DepositAmount, 0) > 0 OR PreOrderDeadline IS NOT NULL OR Name ILIKE '%preorder%' OR Name ILIKE '%pre-order%' OR (ReleaseDate IS NOT NULL AND ReleaseDate > NOW()) THEN 'pre_order' ELSE 'in_stock' END)
                ELSE Status 
              END,
              UpdatedAt = NOW()
          WHERE ProductId = @pid
        `, { pid: it.ProductId || it.productid, qty: it.Quantity || it.quantity, pack: itemPack });
      }
    }

    if (target !== 'CANCELLED' && !(order.StockReserved || order.stockreserved)) {
      const itemsRes = await q('SELECT ProductId, Quantity, PackagingOption FROM OrderItems WHERE OrderId = @oid', { oid: order.OrderId });
      for (const it of itemsRes.recordset) {
        const itemPack = String(it.PackagingOption || it.packagingoption || 'box').toLowerCase() === 'card' ? 'card' : 'box';
        await q(`
          UPDATE Products 
          SET StockBox = CASE WHEN @pack = 'box' THEN GREATEST(0, COALESCE(StockBox, 0) - @qty) ELSE COALESCE(StockBox, 0) END,
              StockCard = CASE WHEN @pack = 'card' THEN GREATEST(0, COALESCE(StockCard, 0) - @qty) ELSE COALESCE(StockCard, 0) END,
              Stock = GREATEST(0, 
                (CASE WHEN @pack = 'box' THEN GREATEST(0, COALESCE(StockBox, 0) - @qty) ELSE COALESCE(StockBox, 0) END) +
                (CASE WHEN @pack = 'card' THEN GREATEST(0, COALESCE(StockCard, 0) - @qty) ELSE COALESCE(StockCard, 0) END)
              ),
              Status = CASE 
                WHEN (
                  (CASE WHEN @pack = 'box' THEN GREATEST(0, COALESCE(StockBox, 0) - @qty) ELSE COALESCE(StockBox, 0) END) +
                  (CASE WHEN @pack = 'card' THEN GREATEST(0, COALESCE(StockCard, 0) - @qty) ELSE COALESCE(StockCard, 0) END)
                ) <= 0 THEN 'sold_out' 
                ELSE Status 
              END,
              UpdatedAt = NOW() 
          WHERE ProductId = @pid
        `, { pid: it.ProductId || it.productid, qty: it.Quantity || it.quantity, pack: itemPack });
      }
    }

    const payMethodUpper = String(order.PaymentMethod || '').toUpperCase();
    const isTransferOrDeposit = ['VIETQR_PAYOS', 'PAYOS', 'BANK_TRANSFER', 'DEPOSIT'].includes(payMethodUpper);
    const isUnpaid = String(order.PaymentStatus || '').toUpperCase() === 'UNPAID' || !order.PaymentStatus;

    let newPayStatus = order.PaymentStatus;

    // CHỐNG THẤT THOÁT HÀNG HÓA & LỖ HỔNG DUYỆT ĐƠN:
    // Đơn thanh toán Chuyển khoản hoặc Đặt cọc mà CHƯA nhận được tiền (UNPAID):
    // - Khách hàng hoặc luồng tự động không được tự ý duyệt đơn khi chưa thanh toán
    // - Khi Admin chủ động duyệt thủ công (sau khi đã check tài khoản MB Bank thấy tiền vào), hệ thống tự động xác nhận thanh toán
    if (isTransferOrDeposit && isUnpaid && ['CONFIRMED', 'PREPARING', 'SHIPPING', 'DELIVERED'].includes(target)) {
      if (!isAdmin) {
        throw badRequest('Đơn hàng thanh toán Chuyển khoản hoặc Đặt cọc chưa nhận được tiền thanh toán! Vui lòng kiểm tra biến động số dư tài khoản ngân hàng trước khi duyệt đơn.');
      } else {
        const hasDeposit = Number(order.DepositAmount) > 0 || Boolean(order.HasPreOrder);
        newPayStatus = hasDeposit ? 'PARTIALLY_PAID' : 'PAID';
      }
    }

    if (target === 'DELIVERED' && (payMethodUpper === 'COD' || order.PaymentStatus === 'PARTIALLY_PAID')) {
      newPayStatus = 'PAID';
    } else if (target === 'CANCELLED' && (order.PaymentStatus === 'PAID' || order.PaymentStatus === 'PARTIALLY_PAID')) {
      newPayStatus = 'REFUND_PENDING';
    }

    const newReserved = target === 'CANCELLED' ? false : true;
    await q(`
      UPDATE Orders
      SET Status = @st,
          PaymentStatus = @pst,
          StockReserved = @res,
          CancelReason = @reason,
          TrackingCode = @tCode,
          TrackingCarrier = @tCarrier,
          UpdatedAt = NOW()
      WHERE OrderId = @oid
    `, {
      oid: order.OrderId,
      st: target,
      pst: newPayStatus,
      res: newReserved,
      reason: target === 'CANCELLED' ? (cancelReason || note || 'Đã hủy') : order.CancelReason,
      tCode: trackingCode ? v.cleanStr(trackingCode, 100) : order.TrackingCode,
      tCarrier: trackingCarrier ? v.cleanStr(trackingCarrier, 50) : (trackingCode ? (order.TrackingCarrier || 'SPX Express') : order.TrackingCarrier)
    });

    await q(`
      INSERT INTO OrderStatusHistory (OrderId, FromStatus, ToStatus, Note, ChangedBy)
      VALUES (@oid, @from, @to, @note, @by)
    `, {
      oid: order.OrderId,
      from: fromStatus,
      to: target,
      note: v.cleanStr(cancelReason || note || '', 500) || null,
      by: actorId
    });

    const isRedemptionOrder = Number(order.Total || 0) === 0
      && String(order.Note || '').includes('[ĐỔI QUÀ ĐIỂM TÍCH LŨY]');
    const orderUid = Number(order.UserId ?? order.userid ?? 0) || null;

    if (target === 'CANCELLED') {
      try {
        const couponService = require('./couponService');
        await couponService.restoreCouponUsage(order.OrderCode, q);
      } catch (cErr) {
        console.warn('[ORDER] restoreCouponUsage error:', cErr.message);
      }
      if (orderUid) {
        const loyaltyService = require('./loyaltyService');
        await loyaltyService.clawbackOrderPointsOnCancelInTx(q, {
          userId: orderUid,
          orderId: order.OrderId,
          orderCode: order.OrderCode
        });
      }
    }

    if (target === 'DELIVERED' || target === 'COMPLETED') {
      if (orderUid && !isRedemptionOrder) {
        const loyaltyService = require('./loyaltyService');
        await loyaltyService.awardOrderDeliveredPointsInTx(q, {
          userId: orderUid,
          orderId: order.OrderId,
          orderCode: order.OrderCode,
          isRedemptionOrder
        });
      }
    }

    if (fromStatus === 'DELIVERED' || target === 'DELIVERED') {
      await syncVipForOrder(order, q);
    }

    return {
      orderId: order.OrderId,
      orderCode: order.OrderCode,
      changed: true,
      fromStatus,
      isPreOrderArrived: Boolean(isPreOrder && target === 'PREPARING' && !isGoodsArrived)
    };
  });

  const finalOrder = await getOrderByCodeOrId(resOrder.orderId, { skipAutoCancel: true });

  if (resOrder.changed && finalOrder) {
    if (target === 'CANCELLED') {
      invalidatePayosCache(finalOrder.orderCode);
    }
    await notificationService.notifyOrderStatusChanged(finalOrder, {
      fromStatus: resOrder.fromStatus,
      toStatus: target,
      trackingCode,
      trackingCarrier,
      isAdminActor: Boolean(isAdmin),
      isPreOrderArrived: resOrder.isPreOrderArrived
    }).catch((err) => {
      console.warn('[Notification] notifyOrderStatusChanged warning:', err.message);
    });
  }

  if (target === 'DELIVERED' && finalOrder && (finalOrder.email || finalOrder.customer?.email)) {
    mailService.sendOrderDeliveredEmail(finalOrder).catch(err => {
      console.warn('[MailService] Failed to send order delivered email:', err.message);
    });
  }

  return finalOrder;
}

async function updatePaymentStatus(orderId, paymentStatus, { actorId = null, note = null } = {}) {
  const allowed = ['UNPAID', 'PARTIALLY_PAID', 'PAID', 'REFUND_PENDING', 'REFUNDED'];
  const target = String(paymentStatus || '').toUpperCase();
  if (!allowed.includes(target)) throw badRequest('Trạng thái thanh toán không hợp lệ');

  const txMeta = await db.withTransaction(async (q) => {
    const cur = await q(
      'SELECT OrderId, OrderCode, Status, PaymentStatus, StockReserved, CancelReason FROM Orders WHERE OrderId = @id FOR UPDATE',
      { id: Number(orderId) }
    );
    if (!cur.recordset.length) throw notFound('Không tìm thấy đơn hàng');

    const row = cur.recordset[0];
    const currentStatus = String(row.Status || row.status || 'PENDING').toUpperCase();
    const prevPayStatus = String(row.PaymentStatus || row.paymentstatus || 'UNPAID').toUpperCase();
    const isAlreadyReserved = Boolean(row.StockReserved ?? row.stockreserved);

    // NẾU ĐƠN ĐANG Ở PENDING HOẶC TỪNG BỊ CANCELLED MÀ TIỀN THỰC TẾ ĐÃ VÀO:
    // TỰ ĐỘNG CHUYỂN SANG CONFIRMED, ĐÁNH DẤU RESERVED VÀ KHÔI PHỤC TỒN KHO!
    const isPaidTarget = target === 'PAID' || target === 'PARTIALLY_PAID';
    const nextStatus = (['PENDING', 'CANCELLED'].includes(currentStatus) && isPaidTarget)
      ? 'CONFIRMED'
      : currentStatus;

    // Chỉ trừ lại tồn kho nếu đơn đang chưa giữ kho (!isAlreadyReserved) và được khôi phục sang trạng thái đã thanh toán
    if (!isAlreadyReserved && isPaidTarget && nextStatus !== 'CANCELLED') {
      const itemsRes = await q('SELECT ProductId, Quantity, PackagingOption FROM OrderItems WHERE OrderId = @oid', { oid: Number(orderId) });
      for (const it of (itemsRes.recordset || [])) {
        const itemPack = String(it.PackagingOption || it.packagingoption || 'box').toLowerCase() === 'card' ? 'card' : 'box';
        await q(`
          UPDATE Products 
          SET StockBox = CASE WHEN @pack = 'box' THEN GREATEST(0, COALESCE(StockBox, 0) - @qty) ELSE COALESCE(StockBox, 0) END,
              StockCard = CASE WHEN @pack = 'card' THEN GREATEST(0, COALESCE(StockCard, 0) - @qty) ELSE COALESCE(StockCard, 0) END,
              Stock = GREATEST(0, 
                (CASE WHEN @pack = 'box' THEN GREATEST(0, COALESCE(StockBox, 0) - @qty) ELSE COALESCE(StockBox, 0) END) +
                (CASE WHEN @pack = 'card' THEN GREATEST(0, COALESCE(StockCard, 0) - @qty) ELSE COALESCE(StockCard, 0) END)
              ),
              Status = CASE 
                WHEN (
                  (CASE WHEN @pack = 'box' THEN GREATEST(0, COALESCE(StockBox, 0) - @qty) ELSE COALESCE(StockBox, 0) END) +
                  (CASE WHEN @pack = 'card' THEN GREATEST(0, COALESCE(StockCard, 0) - @qty) ELSE COALESCE(StockCard, 0) END)
                ) <= 0 THEN 'sold_out' 
                ELSE Status 
              END,
              UpdatedAt = NOW()
          WHERE ProductId = @pid
        `, { pid: it.ProductId || it.productid, qty: it.Quantity || it.quantity, pack: itemPack });
      }
    }

    const cancelReasonVal = nextStatus === 'CONFIRMED' ? null : (row.CancelReason || row.cancelreason || null);
    const nextReserved = nextStatus === 'CANCELLED' ? false : true;

    await q(`
      UPDATE Orders
      SET PaymentStatus = @pst,
          Status = @st,
          StockReserved = @res,
          CancelReason = @cr,
          UpdatedAt = NOW()
      WHERE OrderId = @id
    `, { id: Number(orderId), pst: target, st: nextStatus, res: nextReserved, cr: cancelReasonVal });

    await q(`
      INSERT INTO OrderStatusHistory (OrderId, FromStatus, ToStatus, Note, ChangedBy)
      VALUES (@id, @st, @nextSt, @note, @by)
    `, {
      id: Number(orderId),
      st: currentStatus,
      nextSt: nextStatus,
      note: note || (currentStatus === 'CANCELLED' && isPaidTarget
        ? `Khôi phục đơn & xác nhận thanh toán → ${target}`
        : `Cập nhật thanh toán → ${target}`),
      by: actorId
    });

    return {
      orderCode: row.OrderCode || row.ordercode,
      changed: prevPayStatus !== target || currentStatus !== nextStatus
    };
  });

  const updatedOrder = await getOrderByCodeOrId(orderId, { skipAutoCancel: true });
  if (txMeta && txMeta.changed && updatedOrder) {
    const isAutoWebhook = !actorId && ['PAID', 'PARTIALLY_PAID'].includes(target);
    await notificationService.notifyPaymentUpdated(updatedOrder, {
      paymentStatus: target,
      isAutoWebhook
    }).catch((err) => {
      console.warn('[Notification] notifyPaymentUpdated warning:', err.message);
    });
  }
  return updatedOrder;
}

async function updateOrderItemQuantities(orderIdOrCode, rawItems, { actorId = null, isAdmin = false } = {}) {
  const inputList = Array.isArray(rawItems)
    ? rawItems
    : (rawItems && Array.isArray(rawItems.items)
        ? rawItems.items
        : (rawItems && (rawItems.orderItemId || rawItems.id) ? [rawItems] : []));

  if (!inputList.length) {
    throw badRequest('Vui lòng cung cấp danh sách sản phẩm cần cập nhật số lượng');
  }

  const normalizedMap = new Map();
  for (const raw of inputList) {
    const oiId = parseInt(raw?.orderItemId ?? raw?.OrderItemId ?? raw?.id, 10);
    const qtyNum = Number(raw?.quantity ?? raw?.Quantity);
    if (!Number.isInteger(oiId) || oiId <= 0) {
      throw badRequest('Mã dòng sản phẩm (orderItemId) không hợp lệ');
    }
    if (!Number.isInteger(qtyNum) || qtyNum < 1 || qtyNum > 99) {
      throw badRequest('Số lượng mỗi sản phẩm phải là số nguyên từ 1 đến 99');
    }
    normalizedMap.set(oiId, { orderItemId: oiId, quantity: qtyNum });
  }
  const normalizedUpdates = Array.from(normalizedMap.values());

  const cfg = await getSettings();
  const lineTotalIsGenerated = await isOrderItemLineTotalGenerated();

  const txResult = await db.withTransaction(async (q) => {
    const isNum = /^\d+$/.test(String(orderIdOrCode));
    const oRes = await q(`
      SELECT * FROM Orders
      WHERE ${isNum ? 'OrderId = @val' : "(OrderCode = @val OR REPLACE(OrderCode, '-', '') = REPLACE(@val, '-', ''))"}
      FOR UPDATE
    `, { val: isNum ? parseInt(orderIdOrCode, 10) : String(orderIdOrCode).trim().toUpperCase() });

    if (!oRes.recordset.length) throw notFound('Không tìm thấy đơn hàng');
    const order = oRes.recordset[0];
    const oid = Number(order.OrderId ?? order.orderid);
    const orderCode = String(order.OrderCode ?? order.ordercode);
    const orderUserId = Number(order.UserId ?? order.userid ?? 0);
    const status = String(order.Status ?? order.status ?? 'PENDING').toUpperCase();
    const paymentStatus = String(order.PaymentStatus ?? order.paymentstatus ?? 'UNPAID').toUpperCase();
    const payMethodUpper = String(order.PaymentMethod ?? order.paymentmethod ?? '').toUpperCase();
    const shipMethodUpper = String(order.ShippingMethod ?? order.shippingmethod ?? 'SPX').toUpperCase();
    const preOrderNotified = Boolean(order.PreOrderNotified ?? order.preordernotified);
    const stockReserved = Boolean(order.StockReserved ?? order.stockreserved);
    const oldTotal = Number(order.Total ?? order.total ?? 0);
    const oldSubtotal = Number(order.Subtotal ?? order.subtotal ?? 0);

    if (!isAdmin) {
      if (!actorId || orderUserId <= 0 || orderUserId !== Number(actorId)) {
        throw forbidden('Bạn không có quyền chỉnh sửa đơn hàng này');
      }
      if (status !== 'PENDING' || paymentStatus !== 'UNPAID' || preOrderNotified) {
        throw conflict('Chỉ có thể thay đổi số lượng khi đơn hàng đang Chờ xác nhận và Chưa thanh toán');
      }
    } else {
      if (!['PENDING', 'CONFIRMED'].includes(status) || paymentStatus !== 'UNPAID') {
        throw conflict('Admin chỉ có thể chỉnh sửa số lượng khi đơn đang Chờ xác nhận hoặc Đã xác nhận và Chưa thanh toán');
      }
    }

    const existingItemsRes = await q(`
      SELECT OrderItemId, OrderId, ProductId, ProductName, PackagingOption, UnitPrice, Quantity, LineTotal
      FROM OrderItems
      WHERE OrderId = @oid
      ORDER BY OrderItemId ASC
    `, { oid });
    const existingItems = existingItemsRes.recordset || [];
    const itemById = new Map(existingItems.map(it => [Number(it.OrderItemId ?? it.orderitemid), it]));

    const changeDescriptions = [];
    let anyChanged = false;

    for (const upd of normalizedUpdates) {
      const existing = itemById.get(upd.orderItemId);
      if (!existing) {
        throw badRequest(`Không tìm thấy sản phẩm #${upd.orderItemId} trong đơn hàng #${orderCode}`);
      }
      const oldQty = Number(existing.Quantity ?? existing.quantity ?? 1);
      const newQty = upd.quantity;
      const deltaQty = newQty - oldQty;

      const pid = Number(existing.ProductId ?? existing.productid);
      const pRes = await q(`
        SELECT ProductId, Name, Status, PackagingType, Stock, StockBox, StockCard,
               DepositPercent, DepositAmount, PreOrderDeadline, ReleaseDate, ExpectedDelivery
        FROM Products
        WHERE ProductId = @pid
        FOR UPDATE
      `, { pid });
      if (!pRes.recordset.length) {
        throw notFound(`Không tìm thấy sản phẩm #${pid}`);
      }
      const p = pRes.recordset[0];
      const pName = p.Name ?? p.name ?? existing.ProductName ?? `#${pid}`;
      const pStatus = String(p.Status ?? p.status ?? 'in_stock').toLowerCase();
      const isPreOrderProduct = pStatus === 'pre_order'
        || Number(p.DepositPercent ?? p.depositpercent ?? 0) > 0
        || Number(p.DepositAmount ?? p.depositamount ?? 0) > 0
        || Boolean(p.PreOrderDeadline ?? p.preorderdeadline);

      if ((pStatus === 'pre_order' || (Boolean(order.HasPreOrder ?? order.haspreorder) && isPreOrderProduct)) && newQty > 5) {
        throw badRequest(`Để đảm bảo quyền lợi sưu tầm công bằng, mỗi đơn hàng chỉ được đặt cọc tối đa 5 chiếc cho mẫu "${pName}"!`);
      }

      if (deltaQty === 0) continue;
      anyChanged = true;
      changeDescriptions.push(`${pName}: ${oldQty} → ${newQty}`);

      if (stockReserved) {
        const pack = String(existing.PackagingOption ?? existing.packagingoption ?? 'box').toLowerCase() === 'card' ? 'card' : 'box';
        const packType = String(p.PackagingType ?? p.packagingtype ?? 'both').toLowerCase();

        let sBox = (p.StockBox != null) ? Number(p.StockBox) : ((p.stockbox != null) ? Number(p.stockbox) : 0);
        let sCard = (p.StockCard != null) ? Number(p.StockCard) : ((p.stockcard != null) ? Number(p.stockcard) : 0);
        if (packType === 'box_only') sCard = 0;
        if (packType === 'card_only') sBox = 0;
        if (sBox === 0 && sCard === 0 && Number(p.Stock ?? p.stock ?? 0) > 0) {
          const rawSt = Number(p.Stock ?? p.stock ?? 0);
          if (packType === 'card_only') sCard = rawSt;
          else if (packType === 'box_only') sBox = rawSt;
          else {
            sBox = Math.ceil(rawSt * 0.5);
            sCard = Math.floor(rawSt * 0.5);
          }
        }

        if (deltaQty > 0) {
          const available = pack === 'card' ? sCard : sBox;
          if (available < deltaQty) {
            throw conflict(`Mẫu xe "${pName}" chỉ còn ${available} chiếc/suất`);
          }
          const nextBox = pack === 'box' ? Math.max(0, sBox - deltaQty) : sBox;
          const nextCard = pack === 'card' ? Math.max(0, sCard - deltaQty) : sCard;
          const nextTotal = Math.max(0, nextBox + nextCard);

          await q(`
            UPDATE Products
            SET StockBox = @nBox,
                StockCard = @nCard,
                Stock = @nTot,
                Status = CASE WHEN @nTot <= 0 THEN 'sold_out' ELSE Status END,
                UpdatedAt = NOW()
            WHERE ProductId = @pid
          `, { pid, nBox: nextBox, nCard: nextCard, nTot: nextTotal });
        } else {
          const restoreQty = Math.abs(deltaQty);
          const nextBox = pack === 'box' ? sBox + restoreQty : sBox;
          const nextCard = pack === 'card' ? sCard + restoreQty : sCard;
          const nextTotal = nextBox + nextCard;
          const shouldBePreOrder = Number(p.DepositPercent ?? p.depositpercent ?? 0) > 0
            || Number(p.DepositAmount ?? p.depositamount ?? 0) > 0
            || Boolean(p.PreOrderDeadline ?? p.preorderdeadline)
            || /pre-?order/i.test(pName)
            || (p.ReleaseDate != null && new Date(p.ReleaseDate) > new Date());
          const restoredStatus = shouldBePreOrder ? 'pre_order' : 'in_stock';

          await q(`
            UPDATE Products
            SET StockBox = @nBox,
                StockCard = @nCard,
                Stock = @nTot,
                Status = CASE WHEN Status = 'sold_out' AND @nTot > 0 THEN @restoredStatus ELSE Status END,
                UpdatedAt = NOW()
            WHERE ProductId = @pid
          `, { pid, nBox: nextBox, nCard: nextCard, nTot: nextTotal, restoredStatus });
        }
      }

      const unitPrice = Number(existing.UnitPrice ?? existing.unitprice ?? 0);
      const lineTotal = unitPrice * newQty;
      if (lineTotalIsGenerated) {
        await q(`
          UPDATE OrderItems
          SET Quantity = @newQty
          WHERE OrderItemId = @oiId
        `, { newQty, oiId: upd.orderItemId });
      } else {
        await q(`
          UPDATE OrderItems
          SET Quantity = @newQty, LineTotal = @lineTotal
          WHERE OrderItemId = @oiId
        `, { newQty, lineTotal, oiId: upd.orderItemId });
      }
    }

    if (!anyChanged) {
      return { oid, orderCode, oldTotal, newTotal: oldTotal, changed: false };
    }

    const refreshedItemsRes = await q(`
      SELECT oi.OrderItemId, oi.ProductId, oi.ProductName, oi.PackagingOption,
             oi.UnitPrice, oi.Quantity, oi.LineTotal,
             p.Status AS ProductStatus, p.DepositPercent
      FROM OrderItems oi
      LEFT JOIN Products p ON p.ProductId = oi.ProductId
      WHERE oi.OrderId = @oid
      ORDER BY oi.OrderItemId ASC
    `, { oid });

    const cfgDepositRate = Math.min(1, Math.max(0.1, Number(cfg.deposit_rate) || 0.3));
    const defaultDepPct = Math.round(cfgDepositRate * 100);
    let newSubtotal = 0;
    let rawDepositSum = 0;
    let hasPreOrderItem = Boolean(order.HasPreOrder ?? order.haspreorder);

    for (const it of (refreshedItemsRes.recordset || [])) {
      const uPrice = Number(it.UnitPrice ?? it.unitprice ?? 0);
      const qty = Number(it.Quantity ?? it.quantity ?? 1);
      const lTot = Number(it.LineTotal ?? it.linetotal ?? (uPrice * qty));
      newSubtotal += lTot;
      const isPre = String(it.ProductStatus ?? it.productstatus ?? '').toLowerCase() === 'pre_order';
      if (isPre) hasPreOrderItem = true;
      const depPct = Math.min(100, Math.max(10, Number(it.DepositPercent ?? it.depositpercent ?? defaultDepPct)));
      if (isPre) {
        rawDepositSum += Math.round(uPrice * (depPct / 100)) * qty;
      }
    }

    const rawCfgShip = Number(cfg.shipping_fee);
    const baseShipping = Number.isFinite(rawCfgShip) && rawCfgShip >= 0 ? rawCfgShip : 11000;
    const newShippingFee = shipMethodUpper === 'PICKUP' ? 0 : baseShipping;

    let updatedNote = String(order.Note ?? order.note ?? '');
    const protectorFee = /PROTECTOR PVC 15K/i.test(updatedNote) ? 15000 : 0;

    // Kiểm tra mã giảm giá (từ coupon_usages với self-exclusion theo order_code VÀ tag [VOUCHER: ...] cho VIP)
    let usageRow = null;
    try {
      const cuRes = await q(`
        SELECT usage_id, coupon_id, code
        FROM coupon_usages
        WHERE order_code = @ocode
        LIMIT 1
      `, { ocode: orderCode });
      if (cuRes.recordset && cuRes.recordset.length > 0) {
        usageRow = cuRes.recordset[0];
      }
    } catch (_) {}

    const voucherTagRegex = /\[VOUCHER:\s*([A-Z0-9_-]+)\s*-([\d.,]+)\s*[^\]]*\]/i;
    const noteMatch = updatedNote.match(voucherTagRegex);
    const appliedCode = String(
      (usageRow && usageRow.code) ||
      (noteMatch && noteMatch[1]) ||
      ''
    ).trim().toUpperCase();

    const prevShipping = Number(order.ShippingFee ?? order.shippingfee ?? 0);
    const prevProductPayable = Math.max(0, oldTotal - prevShipping);
    const prevDiscount = Math.max(0, oldSubtotal + protectorFee - prevProductPayable);
    let discountAmount = 0;

    if (appliedCode) {
      const couponService = require('./couponService');
      const vipCfg = couponService.VIP_TIER_COUPONS && couponService.VIP_TIER_COUPONS[appliedCode];
      if (vipCfg) {
        const pct = Number(vipCfg.discountPercent || 0);
        discountAmount = Math.round(newSubtotal * (pct / 100));
        if (vipCfg.maxDiscount && discountAmount > vipCfg.maxDiscount) {
          discountAmount = vipCfg.maxDiscount;
        }
        discountAmount = Math.min(newSubtotal, discountAmount);
      } else {
        // Kiểm tra bảng Coupons và tự loại trừ order_code hiện tại khỏi coupon_usages
        let cRow = null;
        try {
          const cRes = await q(`SELECT * FROM Coupons WHERE UPPER(Code) = @code LIMIT 1`, { code: appliedCode });
          if (cRes.recordset && cRes.recordset.length > 0) {
            cRow = cRes.recordset[0];
          }
        } catch (_) {}

        if (cRow) {
          const minOrd = Number(cRow.MinOrderAmount ?? cRow.minorderamount ?? 0);
          const dType = String(cRow.DiscountType ?? cRow.discounttype ?? 'amount').toLowerCase();
          const dVal = Number(cRow.DiscountValue ?? cRow.discountvalue ?? 0);
          const maxDisc = cRow.MaxDiscount ?? cRow.maxdiscount ?? null;

          if (minOrd > 0 && newSubtotal < minOrd) {
            discountAmount = 0;
            if (usageRow) {
              try {
                await q(`UPDATE Coupons SET UsedCount = GREATEST(0, COALESCE(UsedCount, 0) - 1) WHERE UPPER(Code) = @code`, { code: appliedCode });
                await q(`DELETE FROM coupon_usages WHERE order_code = @ocode`, { ocode: orderCode });
              } catch (_) {}
            }
            if (noteMatch) {
              updatedNote = updatedNote
                .replace(voucherTagRegex, '')
                .replace(/\s*\|\s*\|\s*/g, ' | ')
                .replace(/^\s*\|\s*|\s*\|\s*$/g, '')
                .trim();
            }
          } else {
            if (dType === 'percent') {
              const pct = Math.min(10, Math.max(1, dVal));
              discountAmount = Math.round(newSubtotal * (pct / 100));
              if (maxDisc != null && Number(maxDisc) > 0 && discountAmount > Number(maxDisc)) {
                discountAmount = Number(maxDisc);
              }
            } else {
              discountAmount = Math.min(newSubtotal, dVal);
            }
          }
        } else {
          discountAmount = Math.min(newSubtotal, prevDiscount);
        }
      }

      if (discountAmount > 0 && noteMatch) {
        const formattedDisc = new Intl.NumberFormat('vi-VN').format(Math.round(discountAmount)) + 'đ';
        updatedNote = updatedNote.replace(voucherTagRegex, `[VOUCHER: ${appliedCode} -${formattedDisc}]`);
      }
    }

    const productPayable = Math.max(0, newSubtotal + protectorFee - discountAmount);
    const newTotal = productPayable + newShippingFee;

    const isPartialDepositMode = payMethodUpper === 'DEPOSIT' || (hasPreOrderItem && ['VIETQR_PAYOS', 'PAYOS'].includes(payMethodUpper));
    let newDepositAmount = 0;
    if (isPartialDepositMode && productPayable > 0) {
      if (hasPreOrderItem && rawDepositSum > 0) {
        const grossGoods = Math.max(1, newSubtotal + protectorFee);
        const rawPreDeposit = rawDepositSum + Math.round(protectorFee * cfgDepositRate);
        newDepositAmount = Math.min(productPayable, Math.round(rawPreDeposit * (productPayable / grossGoods)));
      } else {
        newDepositAmount = Math.min(productPayable, Math.round(productPayable * cfgDepositRate));
      }
    }

    await q(`
      UPDATE Orders
      SET Subtotal = @sub,
          ShippingFee = @ship,
          Total = @tot,
          DepositAmount = @dep,
          Note = @note,
          UpdatedAt = NOW()
      WHERE OrderId = @oid
    `, {
      oid,
      sub: newSubtotal,
      ship: newShippingFee,
      tot: newTotal,
      dep: newDepositAmount,
      note: updatedNote || null
    });

    const fmtTotal = new Intl.NumberFormat('vi-VN').format(Math.round(newTotal)) + 'đ';
    const histNote = `${isAdmin ? 'Admin' : 'Khách'} cập nhật số lượng sản phẩm (${changeDescriptions.join(', ')}): Tổng đơn mới ${fmtTotal}`;
    await q(`
      INSERT INTO OrderStatusHistory (OrderId, FromStatus, ToStatus, Note, ChangedBy)
      VALUES (@oid, @st, @st, @note, @by)
    `, {
      oid,
      st: status,
      note: histNote.slice(0, 500),
      by: actorId
    });

    if (status === 'DELIVERED') {
      await syncVipForOrder(order, q);
    }

    return { oid, orderCode, oldTotal, newTotal, changed: true };
  });

  if (txResult.changed) {
    invalidatePayosCache(txResult.orderCode);
  }

  const updatedOrder = await getOrderByCodeOrId(txResult.oid, { skipAutoCancel: true });
  if (txResult.changed && updatedOrder) {
    await notificationService.notifyOrderItemsUpdated(updatedOrder, {
      oldTotal: txResult.oldTotal,
      newTotal: txResult.newTotal,
      editedByAdmin: Boolean(isAdmin)
    }).catch((err) => {
      console.warn('[Notification] notifyOrderItemsUpdated warning:', err.message);
    });
  }
  return updatedOrder;
}

// TỰ ĐỘNG HỦY ĐƠN HÀNG CHƯA THANH TOÁN SAU 5 PHÚT
// Hoàn lại tồn kho mô hình xe (Box/Card) và mã giảm giá để bảo toàn dữ liệu
let _lastAutoCancelAt = 0;
let _autoCancelInFlight = null;
const AUTO_CANCEL_COOLDOWN_MS = 30 * 1000;

async function autoCancelExpiredUnpaidOrders({ force = false } = {}) {
  if (_autoCancelInFlight) return _autoCancelInFlight;
  if (!force && Date.now() - _lastAutoCancelAt < AUTO_CANCEL_COOLDOWN_MS) {
    return 0;
  }

  _autoCancelInFlight = (async () => {
    try {
      _lastAutoCancelAt = Date.now();
      const expiredRes = await db.query(`
        SELECT o.OrderId AS "OrderId", o.OrderCode AS "OrderCode", o.CreatedAt AS "CreatedAt"
        FROM Orders o
        WHERE UPPER(COALESCE(o.Status, 'PENDING')) = 'PENDING'
          AND (UPPER(COALESCE(o.PaymentStatus, 'UNPAID')) = 'UNPAID' OR o.PaymentStatus IS NULL)
          AND UPPER(COALESCE(o.PaymentMethod, '')) IN ('VIETQR_PAYOS', 'PAYOS', 'BANK_TRANSFER', 'DEPOSIT')
          AND o.CreatedAt <= (NOW() - INTERVAL '5 minutes')
          AND NOT EXISTS (
            SELECT 1 FROM OrderStatusHistory osh
            WHERE osh.OrderId = o.OrderId
              AND (osh.Note ILIKE '%chuyển khoản%' OR osh.Note ILIKE '%báo đã chuyển%')
          )
        ORDER BY o.OrderId ASC
        LIMIT 50
      `);

      let count = 0;
      for (const ord of (expiredRes.recordset || [])) {
        const oid = ord.OrderId || ord.orderid;
        const code = ord.OrderCode || ord.ordercode;
        try {
          await transitionOrderStatus(oid, 'CANCELLED', {
            actorId: null,
            isAdmin: true,
            cancelReason: 'Hệ thống tự động hủy sau 5 phút do khách chưa thanh toán / chuyển cọc',
            note: 'Hệ thống tự động hủy đơn sau 5 phút do quá thời hạn thanh toán VietQR / MB Bank'
          });
          count++;
          console.log(`[AUTO-CANCEL] Đã tự động hủy đơn quá hạn 5p #${code}`);
        } catch (cancelErr) {
          console.warn(`[AUTO-CANCEL] Lỗi khi hủy đơn #${code}:`, cancelErr.message);
        }
      }

      // Tự động hủy & hoàn trả tồn kho các đơn Nhận tại Showroom Biên Hòa quá hạn giữ xe 7 ngày
      await ensurePickupColumns();
      const expiredPickupRes = await db.query(`
        SELECT o.OrderId AS "OrderId", o.OrderCode AS "OrderCode"
        FROM Orders o
        WHERE UPPER(COALESCE(o.ShippingMethod, '')) = 'PICKUP'
          AND UPPER(COALESCE(o.Status, 'PENDING')) NOT IN ('DELIVERED', 'COMPLETED', 'CANCELLED')
          AND COALESCE(o.pickup_expires_at, o.CreatedAt + INTERVAL '7 days') < NOW()
        ORDER BY o.OrderId ASC
        LIMIT 50
      `);

      for (const ord of (expiredPickupRes.recordset || [])) {
        const oid = ord.OrderId || ord.orderid;
        const code = ord.OrderCode || ord.ordercode;
        try {
          await transitionOrderStatus(oid, 'CANCELLED', {
            actorId: null,
            isAdmin: true,
            cancelReason: 'Quá hạn giữ xe 7 ngày tại Showroom Biên Hòa (tự động hủy & hoàn trả tồn kho). Vui lòng liên hệ Zalo 0981903400 nếu cần hỗ trợ hoàn tiền cọc / tiền full.',
            note: 'Hệ thống tự động hủy đơn PICKUP do quá hạn giữ xe 7 ngày tại Showroom Biên Hòa'
          });
          count++;
          console.log(`[AUTO-CANCEL-PICKUP] Đã tự động hủy đơn Showroom quá 7 ngày #${code}`);
        } catch (cancelErr) {
          console.warn(`[AUTO-CANCEL-PICKUP] Lỗi khi hủy đơn Showroom #${code}:`, cancelErr.message);
        }
      }
      return count;
    } catch (err) {
      console.warn('[AUTO-CANCEL] Lỗi quét đơn hết hạn 5 phút:', err.message);
      return 0;
    } finally {
      _autoCancelInFlight = null;
    }
  })();

  return _autoCancelInFlight;
}

function getCustomerVipInfo(totalSpent = 0) {
  const spent = Math.max(0, Number(totalSpent) || 0);
  if (spent <= 200000) {
    return { level: 1, label: 'Hạng Đồng', labelEn: 'Bronze Tier', tierName: '0 - 200K', rangeLabel: '0đ – 200K', color: '#9a3412', bg: '#fff7ed', border: '#fed7aa', icon: 'fa-shield' };
  } else if (spent <= 500000) {
    return { level: 2, label: 'Hạng Bạc', labelEn: 'Silver Tier', tierName: '201K - 500K', rangeLabel: '201K – 500K', color: '#334155', bg: '#f1f5f9', border: '#cbd5e1', icon: 'fa-medal' };
  } else if (spent <= 1000000) {
    return { level: 3, label: 'Hạng Vàng', labelEn: 'Gold Tier', tierName: '501K - 1TR', rangeLabel: '501K – 1TR', color: '#b45309', bg: '#fef3c7', border: '#fde68a', icon: 'fa-award' };
  } else if (spent <= 5000000) {
    return { level: 4, label: 'VIP Bạch Kim', labelEn: 'Platinum VIP', tierName: '1TR - 5TR', rangeLabel: '1TR – 5TR', color: '#6d28d9', bg: '#f3e8ff', border: '#ddd6fe', icon: 'fa-gem' };
  } else {
    return { level: 5, label: 'VIP Kim Cương', labelEn: 'Diamond VIP', tierName: 'Trên 5TR', rangeLabel: 'Từ 5TR', color: '#dc2626', bg: '#fee2e2', border: '#fca5a5', icon: 'fa-crown' };
  }
}

async function syncUserVipStats(userId, queryFn = null) {
  const uid = parseInt(userId, 10);
  if (!Number.isInteger(uid) || uid <= 0) return null;
  const runQ = typeof queryFn === 'function' ? queryFn : db.query;

  const uRes = await runQ('SELECT UserId, Email, Phone FROM Users WHERE UserId = @uid LIMIT 1', { uid });
  if (!uRes.recordset || uRes.recordset.length === 0) return null;
  const uRow = uRes.recordset[0];
  const uEmail = String(uRow.Email ?? uRow.email ?? '').trim().toLowerCase();
  const cleanPhone = String(uRow.Phone ?? uRow.phone ?? '').replace(/[\s.\-()]/g, '');

  const spendRes = await runQ(`
    SELECT COALESCE(SUM(
      CASE WHEN UPPER(o.Status) = 'DELIVERED'
           THEN GREATEST(0, COALESCE(o.Total, 0) - COALESCE(o.ShippingFee, 0))
           ELSE 0
      END
    ), 0) AS spent
    FROM Orders o
    WHERE UPPER(o.Status) = 'DELIVERED'
      AND (
        o.UserId = @uid
        OR (
          (o.UserId IS NULL OR o.UserId = 0)
          AND (
            (@uEmail <> '' AND o.Email IS NOT NULL AND LOWER(TRIM(o.Email)) = @uEmail)
            OR (@cleanPhone <> '' AND o.Phone IS NOT NULL AND REGEXP_REPLACE(o.Phone, '[\\s.\\-()]', '', 'g') = @cleanPhone)
          )
        )
      )
  `, { uid, uEmail, cleanPhone });

  const spent = Math.max(0, Number(spendRes.recordset[0]?.spent ?? 0));
  const vipInfo = getCustomerVipInfo(spent);

  await runQ(`
    UPDATE Users
    SET total_spent = @spent,
        vip_level = @vipLevel
    WHERE UserId = @uid
  `, { uid, spent, vipLevel: vipInfo.level });

  return { userId: uid, totalSpent: spent, vipLevel: vipInfo.level };
}

async function syncVipForOrder(orderRow, queryFn = null) {
  if (!orderRow) return;
  const runQ = typeof queryFn === 'function' ? queryFn : db.query;
  const ordUid = Number(orderRow.UserId ?? orderRow.userid ?? 0);
  if (ordUid > 0) {
    await syncUserVipStats(ordUid, runQ);
    return;
  }
  const ordEmail = String(orderRow.Email ?? orderRow.email ?? '').trim().toLowerCase();
  const ordPhone = String(orderRow.Phone ?? orderRow.phone ?? '').replace(/[\s.\-()]/g, '');
  if (!ordEmail && !ordPhone) return;

  const matchedUsers = await runQ(`
    SELECT UserId
    FROM Users
    WHERE (@ordEmail <> '' AND Email IS NOT NULL AND LOWER(TRIM(Email)) = @ordEmail)
       OR (@ordPhone <> '' AND Phone IS NOT NULL AND REGEXP_REPLACE(Phone, '[\\s.\\-()]', '', 'g') = @ordPhone)
  `, { ordEmail, ordPhone });

  for (const u of (matchedUsers.recordset || [])) {
    const uid = Number(u.UserId ?? u.userid ?? 0);
    if (uid > 0) {
      await syncUserVipStats(uid, runQ);
    }
  }
}

// =====================================================================
// HÀM ĐỐI SOÁT TÀI CHÍNH CHUẨN — TÁCH BẠCH DOANH THU SHOP & SHIP SPX 11K
// =====================================================================
function computeOrderFinancials(o = {}) {
  const subtotal = Math.max(0, Number(o.Subtotal ?? o.subtotal ?? 0));
  const shippingFee = Math.max(0, Number(o.ShippingFee ?? o.shippingFee ?? o.shippingfee ?? 0));
  const total = Math.max(0, Number(o.Total ?? o.total ?? o.totalAmount ?? (subtotal + shippingFee)));
  const productPayable = Math.max(0, total - shippingFee);
  const noteStr = String(o.Note ?? o.note ?? '');
  const protectorFee = /PROTECTOR PVC 15K/i.test(noteStr) ? 15000 : 0;
  const discountAmount = Math.max(0, subtotal + protectorFee - productPayable);

  const payMethodUpper = String(o.PaymentMethod ?? o.paymentMethod ?? o.paymentmethod ?? 'DEPOSIT').toUpperCase();
  const payStatusUpper = String(o.PaymentStatus ?? o.paymentStatus ?? o.paymentstatus ?? 'UNPAID').toUpperCase();
  const statusUpper = String(o.Status ?? o.status ?? 'PENDING').toUpperCase();
  const hasPreOrder = Boolean(o.HasPreOrder ?? o.hasPreOrder ?? o.haspreorder);

  const rawDeposit = Math.max(0, Number(o.DepositAmount ?? o.depositAmount ?? o.depositamount ?? 0));
  // Tương thích ngược: đơn BANK_TRANSFER cũ từng lưu DepositAmount = Total thì vẫn nhận diện đúng là Full Transfer
  const isPartialDeposit = payMethodUpper === 'DEPOSIT' ||
                           (hasPreOrder && (payMethodUpper === 'VIETQR_PAYOS' || payMethodUpper === 'PAYOS')) ||
                           (rawDeposit > 0 && rawDeposit < productPayable);
  const isCod = payMethodUpper === 'COD';
  const isFullTransfer = !isPartialDeposit && !isCod;

  const depositAmount = isPartialDeposit
    ? Math.min(productPayable, rawDeposit > 0 ? rawDeposit : Math.round(productPayable * 0.3))
    : 0;

  // Số tiền khách quét mã VietQR chuyển trực tiếp cho Shop (KHÔNG BAO GIỜ gộp cước 11k của SPX)
  const qrTransferAmount = isCod ? 0 : (isPartialDeposit ? depositAmount : productPayable);

  const isDelivered = statusUpper === 'DELIVERED' || statusUpper === 'COMPLETED';
  const isCancelled = statusUpper === 'CANCELLED';
  const isPaidFull = payStatusUpper === 'PAID' || isDelivered;
  const isPartiallyPaid = payStatusUpper === 'PARTIALLY_PAID';

  const paidToShopAmount = isCancelled
    ? 0
    : (isPaidFull ? productPayable : (isPartiallyPaid ? depositAmount : 0));

  // Tiền hàng của Shop còn lại thu hộ qua SPX khi giao kiện
  let remainingProductAmount = 0;
  if (!isCancelled && !isPaidFull) {
    if (isPartialDeposit) {
      remainingProductAmount = Math.max(0, productPayable - depositAmount);
    } else if (isCod) {
      remainingProductAmount = productPayable;
    } else {
      // Đơn chuyển khoản Full: chuyển đủ 100% tiền xe qua VietQR cho Shop trước khi gửi, nên COD tiền xe = 0đ
      remainingProductAmount = 0;
    }
  }

  // Phí ship đơn vị SPX Express thu riêng khi giao hàng (0đ nếu Freeship / Nhận tại shop / Box Saver / Đã giao xong)
  const shippingPayableOnDelivery = (isCancelled || isDelivered) ? 0 : shippingFee;

  // Tổng số tiền thực tế khách thanh toán cho bưu tá SPX khi nhận hàng
  const payableOnDelivery = remainingProductAmount + shippingPayableOnDelivery;

  return {
    subtotal,
    protectorFee,
    discountAmount,
    productPayable,
    shippingFee,
    total,
    depositAmount,
    qrTransferAmount,
    paidToShopAmount,
    remainingProductAmount,
    shippingPayableOnDelivery,
    payableOnDelivery,
    spxCodForShop: remainingProductAmount,
    isPartialDeposit,
    isFullTransfer,
    isCod
  };
}

function mapOrderItemRow(i) {
  const packOpt = String(i.PackagingOption || i.packagingoption || 'box').toLowerCase() === 'card' ? 'card' : 'box';
  const unitPrice = Number(i.UnitPrice || i.unitprice || 0);
  const quantity = Number(i.Quantity || i.quantity || 1);
  const lineTotal = Number(i.LineTotal || i.linetotal || (unitPrice * quantity));

  const pBase = Number(i.ProductBasePrice ?? i.productbaseprice ?? 0);
  const pBox = Number(i.ProductPriceBox ?? i.productpricebox ?? 0) || pBase;
  const pOld = Number(i.ProductOldPrice ?? i.productoldprice ?? 0);
  const pType = String(i.ProductPackagingType ?? i.productpackagingtype ?? 'both').toLowerCase();
  const pCard = Number(i.ProductPriceCard ?? i.productpricecard ?? 0) || (pType === 'box_only' ? pBox : (pBox > 0 ? pBox + 60000 : 0));

  const rawOriginal = packOpt === 'card'
    ? Math.max(pCard, 0)
    : Math.max(pBox, pOld, 0);
  const originalUnitPrice = rawOriginal > unitPrice ? rawOriginal : unitPrice;
  const discountPercent = originalUnitPrice > unitPrice
    ? Math.round(((originalUnitPrice - unitPrice) / originalUnitPrice) * 100)
    : 0;

  return {
    orderItemId: i.OrderItemId || i.orderitemid,
    productId: i.ProductId || i.productid,
    name: i.ProductName || i.productname,
    productName: i.ProductName || i.productname,
    packagingOption: packOpt,
    packagingLabel: packOpt === 'card' ? 'Bản Card (Vỉ Blister)' : 'Bản Box (Hộp giấy)',
    unitPrice,
    originalUnitPrice,
    discountPercent,
    quantity,
    lineTotal,
    originalLineTotal: originalUnitPrice * quantity,
    sku: i.Sku || i.sku,
    productSku: i.Sku || i.sku,
    imageUrl: i.ImageUrl || i.imageurl,
    productImage: i.ImageUrl || i.imageurl,
    orderType: (i.ProductStatus || i.productstatus) === 'pre_order' ? 'PRE_ORDER' : 'IN_STOCK'
  };
}

function mapOrder(o, items = [], history = [], extra = {}) {
  const mappedHistory = (history || []).map(h => {
    const toSt = h.ToStatus || h.to || h.tostatus || h.newStatus || 'PENDING';
    return {
      historyId: h.HistoryId || h.historyid,
      from: h.FromStatus || h.from || h.fromstatus || null,
      to: toSt,
      status: toSt,
      newStatus: toSt,
      note: h.Note || h.note || '',
      createdAt: h.CreatedAt || h.createdat,
      by: h.ChangedByName || h.by || null
    };
  });

  const userTotalSpent = Number(o.UserTotalSpent ?? o.usertotalspent ?? 0);
  const vipInfo = getCustomerVipInfo(userTotalSpent);
  const fin = computeOrderFinancials(o);

  const hasReportedTransfer = Boolean(
    extra.hasReportedTransfer ||
    Boolean(o.hasReportedTransfer || o.HasReportedTransfer) ||
    mappedHistory.some(h => (h.note || '').toLowerCase().includes('chuyển khoản') || (h.note || '').toLowerCase().includes('báo đã chuyển'))
  );

  const rawAddrType = o.address_type ?? o.AddressType ?? o.addresstype ?? (o.IsOldAddress || o.isoldaddress ? 'old' : 'new');
  const isOldAddress = String(rawAddrType || '').trim().toLowerCase() === 'old' || Boolean(o.IsOldAddress || o.isoldaddress);
  const addressType = isOldAddress ? 'old' : 'new';
  const provinceCode = o.province_code ?? o.ProvinceCode ?? o.provincecode ?? null;
  const provinceName = o.province_name ?? o.ProvinceName ?? o.provincename ?? null;
  const districtCode = isOldAddress ? (o.district_code ?? o.DistrictCode ?? o.districtcode ?? null) : null;
  const districtName = isOldAddress ? (o.district_name ?? o.DistrictName ?? o.districtname ?? null) : null;
  const wardCode = o.ward_code ?? o.WardCode ?? o.wardcode ?? null;
  const wardName = o.ward_name ?? o.WardName ?? o.wardname ?? null;
  const streetDetail = o.street_detail ?? o.StreetDetail ?? o.streetdetail ?? null;

  return {
    id: o.OrderId || o.orderid,
    orderId: o.OrderId || o.orderid,
    code: o.OrderCode || o.ordercode,
    orderCode: o.OrderCode || o.ordercode,
    userId: o.UserId || o.userid,
    fullName: o.FullName || o.fullname,
    phone: o.Phone || o.phone,
    email: o.Email || o.email,
    address: o.Address || o.address,
    addressType,
    isOldAddress,
    provinceCode,
    provinceName,
    districtCode,
    districtName,
    wardCode,
    wardName,
    streetDetail,
    oldAddressNote: o.OldAddressNote || o.oldaddressnote || '',
    newAddressEquivalent: o.NewAddressEquivalent || o.newaddressequivalent || '',
    userTotalSpent,
    vip: vipInfo,
    customer: {
      fullName: o.FullName || o.fullname,
      phone: o.Phone || o.phone,
      email: o.Email || o.email || '',
      address: o.Address || o.address,
      addressType,
      isOldAddress,
      provinceCode,
      provinceName,
      districtCode,
      districtName,
      wardCode,
      wardName,
      streetDetail,
      oldAddressNote: o.OldAddressNote || o.oldaddressnote || '',
      newAddressEquivalent: o.NewAddressEquivalent || o.newaddressequivalent || '',
      userTotalSpent,
      vip: vipInfo
    },
    note: o.Note || o.note,
    shippingMethod: o.ShippingMethod || o.shippingmethod || 'SPX',
    pickupDate: o.pickup_date || o.PickupDate || null,
    pickup_date: o.pickup_date || o.PickupDate || null,
    pickupExpiresAt: o.pickup_expires_at || o.PickupExpiresAt || null,
    pickup_expires_at: o.pickup_expires_at || o.PickupExpiresAt || null,
    paymentMethod: o.PaymentMethod || o.paymentmethod,
    paymentStatus: o.PaymentStatus || o.paymentstatus,
    status: o.Status || o.status,
    cancelReason: o.CancelReason || o.cancelreason,
    hasPreOrder: Boolean(o.HasPreOrder ?? o.haspreorder),
    preOrderExpected: o.PreOrderExpected || o.preorderexpected || null,
    preOrderNotified: Boolean(o.PreOrderNotified ?? o.preordernotified),
    hasReportedTransfer,
    receiptImage: o.ReceiptImage || o.receiptimage,
    trackingCode: o.TrackingCode || o.trackingcode || null,
    trackingCarrier: o.TrackingCarrier || o.trackingcarrier || null,
    subtotal: fin.subtotal,
    protectorFee: fin.protectorFee,
    discount: fin.discountAmount,
    discountAmount: fin.discountAmount,
    productPayable: fin.productPayable,
    shippingFee: fin.shippingFee,
    total: fin.total,
    totalAmount: fin.total,
    depositAmount: fin.depositAmount,
    qrTransferAmount: fin.qrTransferAmount,
    paidToShopAmount: fin.paidToShopAmount,
    remainingProductAmount: fin.remainingProductAmount,
    shippingPayableOnDelivery: fin.shippingPayableOnDelivery,
    payableOnDelivery: fin.payableOnDelivery,
    codAmount: fin.payableOnDelivery,
    spxCodForShop: fin.spxCodForShop,
    isPartialDeposit: fin.isPartialDeposit,
    isFullTransfer: fin.isFullTransfer,
    createdAt: o.CreatedAt || o.createdat,
    updatedAt: o.UpdatedAt || o.updatedat,
    items,
    history: mappedHistory,
    timeline: mappedHistory
  };
}

async function getOrderByCodeOrId(idOrCode, { skipAutoCancel = false } = {}) {
  const isNum = /^\d+$/.test(String(idOrCode));
  const oRes = await db.query(`
    SELECT o.*
    FROM Orders o
    WHERE ${isNum ? 'o.OrderId = @v' : '(o.OrderCode = @v OR REPLACE(o.OrderCode, \'-\', \'\') = REPLACE(@v, \'-\', \'\'))'}
  `, { v: isNum ? parseInt(idOrCode, 10) : String(idOrCode).trim().toUpperCase() });
  if (!oRes.recordset.length) return null;
  const o = oRes.recordset[0];
  const oid = o.OrderId || o.orderid;

  // Tự động kiểm tra và hủy nếu đơn chờ chuyển khoản/cọc đã quá hạn 5 phút
  // NGOẠI TRỪ các đơn khách đã báo chuyển khoản hoặc mở link thanh toán
  const curStatus = String(o.Status || o.status || 'PENDING').toUpperCase();
  const curPayStatus = String(o.PaymentStatus || o.paymentstatus || 'UNPAID').toUpperCase();
  const curPayMethod = String(o.PaymentMethod || o.paymentmethod || '').toUpperCase();
  const isTransferOrDeposit = ['VIETQR_PAYOS', 'PAYOS', 'BANK_TRANSFER', 'DEPOSIT'].includes(curPayMethod);
  const createdAtTime = new Date(o.CreatedAt || o.createdat || 0).getTime();
  const ageMs = Date.now() - createdAtTime;
  const FIVE_MINS = 5 * 60 * 1000;

  if (!skipAutoCancel && curStatus === 'PENDING' && (curPayStatus === 'UNPAID' || !curPayStatus) && isTransferOrDeposit && ageMs >= FIVE_MINS) {
    try {
      // Kiểm tra xem khách có báo chuyển khoản hoặc khởi tạo link PayOS chưa
      const checkOsh = await db.query(`
        SELECT 1 FROM OrderStatusHistory
        WHERE OrderId = @oid AND (Note ILIKE '%chuyển khoản%' OR Note ILIKE '%PayOS%')
        LIMIT 1
      `, { oid });
      const hasPendingTransferSignal = checkOsh.recordset && checkOsh.recordset.length > 0;

      if (!hasPendingTransferSignal) {
        await transitionOrderStatus(oid, 'CANCELLED', {
          actorId: null,
          isAdmin: true,
          cancelReason: 'Hệ thống tự động hủy sau 5 phút do khách chưa thanh toán / chuyển cọc',
          note: 'Hệ thống tự động hủy đơn sau 5 phút do quá thời hạn thanh toán VietQR / MB Bank'
        });
        return getOrderByCodeOrId(idOrCode, { skipAutoCancel: true });
      }
    } catch (e) {
      console.warn('[AUTO-CANCEL-ON-GET] Lỗi khi hủy đơn quá hạn:', e.message);
    }
  }

  const ordUserId = Number(o.UserId || o.userid || 0);
  const ordCleanPhone = String(o.Phone || o.phone || '').replace(/[\s.\-()]/g, '');
  const ordEmail = String(o.Email || o.email || '').trim().toLowerCase();
  const spentQuery = ordUserId > 0
    ? db.query(`
        SELECT COALESCE(SUM(GREATEST(0, COALESCE(ord.Total, 0) - COALESCE(ord.ShippingFee, 0))), 0) AS "TotalSpent"
        FROM Orders ord
        LEFT JOIN Users u ON u.UserId = @uid
        WHERE UPPER(ord.Status) = 'DELIVERED'
          AND (
            ord.UserId = @uid
            OR (
              (ord.UserId IS NULL OR ord.UserId = 0)
              AND u.UserId IS NOT NULL
              AND (
                (u.Email IS NOT NULL AND TRIM(u.Email) <> '' AND ord.Email IS NOT NULL AND LOWER(TRIM(ord.Email)) = LOWER(TRIM(u.Email)))
                OR (u.Phone IS NOT NULL AND REGEXP_REPLACE(u.Phone, '[\\s.\\-()]', '', 'g') <> '' AND ord.Phone IS NOT NULL AND REGEXP_REPLACE(ord.Phone, '[\\s.\\-()]', '', 'g') = REGEXP_REPLACE(u.Phone, '[\\s.\\-()]', '', 'g'))
              )
            )
          )
      `, { uid: ordUserId })
    : ((ordCleanPhone || ordEmail)
        ? db.query(`
            SELECT COALESCE(SUM(GREATEST(0, COALESCE(Total, 0) - COALESCE(ShippingFee, 0))), 0) AS "TotalSpent"
            FROM Orders
            WHERE UPPER(Status) = 'DELIVERED'
              AND (UserId IS NULL OR UserId = 0)
              AND (
                (@cleanPhone <> '' AND Phone IS NOT NULL AND REGEXP_REPLACE(Phone, '[\\s.\\-()]', '', 'g') = @cleanPhone)
                OR (@email <> '' AND Email IS NOT NULL AND LOWER(TRIM(Email)) = @email)
              )
          `, { cleanPhone: ordCleanPhone, email: ordEmail })
        : Promise.resolve({ recordset: [{ TotalSpent: 0 }] }));

  const [iRes, hRes, sRes] = await Promise.all([
    db.query(`
      SELECT oi.OrderItemId, oi.ProductId, oi.ProductName, oi.PackagingOption, oi.UnitPrice, oi.Quantity, oi.LineTotal,
             p.Sku, p.ImageUrl, p.Status AS ProductStatus,
             p.Price AS ProductBasePrice, p.OldPrice AS ProductOldPrice,
             p.PriceBox AS ProductPriceBox, p.PriceCard AS ProductPriceCard,
             p.DiscountPercent AS ProductDiscountPercent, p.PackagingType AS ProductPackagingType
      FROM OrderItems oi
      LEFT JOIN Products p ON oi.ProductId = p.ProductId
      WHERE oi.OrderId = @oid
    `, { oid }),
    db.query(`
      SELECT h.HistoryId, h.FromStatus, h.ToStatus, h.Note, h.CreatedAt, u.FullName AS ChangedByName
      FROM OrderStatusHistory h
      LEFT JOIN Users u ON h.ChangedBy = u.UserId
      WHERE h.OrderId = @oid
      ORDER BY h.CreatedAt ASC
    `, { oid }),
    spentQuery
  ]);

  o.UserTotalSpent = Number(sRes.recordset[0]?.TotalSpent ?? sRes.recordset[0]?.totalspent ?? 0);

  const items = iRes.recordset.map(mapOrderItemRow);

  return mapOrder(o, items, hRes.recordset);
}

async function getOrdersSlaSummary() {
  const res = await db.query(`
    SELECT
      COALESCE(SUM(CASE WHEN (CreatedAt AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date THEN 1 ELSE 0 END), 0) AS "todayTotal",
      COALESCE(SUM(CASE WHEN (CreatedAt AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AND Status = 'PENDING' THEN 1 ELSE 0 END), 0) AS "todayPending",
      COALESCE(SUM(CASE WHEN Status = 'PENDING' AND CreatedAt <= NOW() - INTERVAL '24 hours' THEN 1 ELSE 0 END), 0) AS "pendingOver24h",
      COALESCE(SUM(CASE WHEN Status = 'PENDING' AND CreatedAt <= NOW() - INTERVAL '48 hours' THEN 1 ELSE 0 END), 0) AS "pendingOver48h",
      COALESCE(SUM(CASE WHEN Status IN ('CONFIRMED', 'PREPARING') AND COALESCE(UPPER(ShippingMethod), '') <> 'PICKUP' AND NOT (HasPreOrder = TRUE AND COALESCE(PreOrderNotified, FALSE) = FALSE) AND (TrackingCode IS NULL OR TRIM(TrackingCode) = '') AND CreatedAt <= NOW() - INTERVAL '48 hours' THEN 1 ELSE 0 END), 0) AS "spxOver48h",
      COALESCE(SUM(CASE WHEN PaymentStatus = 'REFUND_PENDING' OR (Status NOT IN ('CANCELLED', 'DELIVERED', 'COMPLETED') AND (PaymentStatus = 'UNPAID' OR PaymentStatus IS NULL) AND UPPER(COALESCE(PaymentMethod, '')) IN ('VIETQR_PAYOS', 'PAYOS', 'BANK_TRANSFER', 'DEPOSIT')) THEN 1 ELSE 0 END), 0) AS "paymentReview"
    FROM Orders
  `);
  const r = (res.recordset && res.recordset[0]) || {};
  return {
    todayTotal: Number(r.todayTotal ?? r.todaytotal ?? 0),
    todayPending: Number(r.todayPending ?? r.todaypending ?? 0),
    pendingOver24h: Number(r.pendingOver24h ?? r.pendingover24h ?? 0),
    pendingOver48h: Number(r.pendingOver48h ?? r.pendingover48h ?? 0),
    spxOver48h: Number(r.spxOver48h ?? r.spxover48h ?? 0),
    paymentReview: Number(r.paymentReview ?? r.paymentreview ?? 0)
  };
}

async function listOrders({ status, paymentStatus, paymentMethod, addressType, q, userId, userEmail, userPhone, phone, codes, preStage, spxStatus, slaFilter, sortBy = 'newest', dateRange = 'ALL', page = 1, pageSize = 50, skipAutoCancel = false } = {}) {
  // Tự động quét và hủy các đơn chờ thanh toán / chuyển cọc quá 5 phút (đã có cooldown 30s)
  if (!skipAutoCancel) {
    try {
      await autoCancelExpiredUnpaidOrders();
    } catch (scanErr) {
      console.warn('[AUTO-CANCEL-SWEEP] Lỗi quét đơn quá hạn:', scanErr.message);
    }
  }

  const where = [];
  const params = {};

  // Lọc theo trạng thái và giai đoạn Pre-Order
  const normStatus = String(status || '').toUpperCase();
  const isPreOrder = normStatus === 'PRE_ORDER' || normStatus === 'PREORDER';
  if (isPreOrder) {
    where.push('o.HasPreOrder = TRUE');
    if (preStage && preStage !== 'ALL') {
      const stage = String(preStage).toUpperCase();
      if (stage === 'NEED_DEPOSIT') {
        where.push("(o.PaymentStatus = 'UNPAID' OR o.PaymentStatus IS NULL) AND o.Status <> 'CANCELLED'");
      } else if (stage === 'WAITING_GOODS') {
        where.push("o.PaymentStatus IN ('PARTIALLY_PAID', 'PAID') AND o.Status IN ('PENDING', 'CONFIRMED') AND (o.PreOrderNotified = FALSE OR o.PreOrderNotified IS NULL)");
      } else if (stage === 'GOODS_ARRIVED') {
        where.push("((o.PreOrderNotified = TRUE) OR (o.Status = 'PREPARING')) AND o.Status NOT IN ('SHIPPING', 'DELIVERED', 'CANCELLED')");
      } else if (stage === 'SHIPPED') {
        where.push("o.Status IN ('SHIPPING', 'DELIVERED', 'COMPLETED')");
      }
    }
  } else if (normStatus === 'TODAY') {
    where.push("(o.CreatedAt AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date");
  } else if (status && status !== 'all' && status !== 'ALL') {
    where.push('o.Status = @status');
    params.status = normStatus;
  }

  // Lọc nhanh theo cảnh báo SLA tồn đọng (UTC+7)
  if (slaFilter && slaFilter !== 'ALL' && slaFilter !== 'all') {
    const sf = String(slaFilter).toLowerCase();
    if (sf === 'today') {
      where.push("(o.CreatedAt AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date");
    } else if (sf === 'pending_24h') {
      where.push("o.Status = 'PENDING' AND o.CreatedAt <= NOW() - INTERVAL '24 hours'");
    } else if (sf === 'spx_48h') {
      where.push("o.Status IN ('CONFIRMED', 'PREPARING') AND COALESCE(UPPER(o.ShippingMethod), '') <> 'PICKUP' AND NOT (o.HasPreOrder = TRUE AND COALESCE(o.PreOrderNotified, FALSE) = FALSE) AND (o.TrackingCode IS NULL OR TRIM(o.TrackingCode) = '') AND o.CreatedAt <= NOW() - INTERVAL '48 hours'");
    } else if (sf === 'payment_review') {
      where.push("(o.PaymentStatus = 'REFUND_PENDING' OR (o.Status NOT IN ('CANCELLED', 'DELIVERED', 'COMPLETED') AND (o.PaymentStatus = 'UNPAID' OR o.PaymentStatus IS NULL) AND UPPER(COALESCE(o.PaymentMethod, '')) IN ('VIETQR_PAYOS', 'PAYOS', 'BANK_TRANSFER', 'DEPOSIT')))");
    }
  }

  if (paymentStatus && paymentStatus !== 'all' && paymentStatus !== 'ALL') {
    where.push('o.PaymentStatus = @payStatus');
    params.payStatus = String(paymentStatus).toUpperCase();
  }
  if (paymentMethod && paymentMethod !== 'all' && paymentMethod !== 'ALL') {
    if (paymentMethod === 'VIETQR_PAYOS' || paymentMethod === 'PAYOS') {
      where.push("(o.PaymentMethod IN ('VIETQR_PAYOS', 'PAYOS') OR o.PaymentMethod ILIKE '%PAYOS%')");
    } else {
      where.push('o.PaymentMethod = @payMethod');
      params.payMethod = String(paymentMethod).toUpperCase();
    }
  }
  if (spxStatus && spxStatus !== 'ALL') {
    if (spxStatus === 'UNASSIGNED') {
      where.push('(o.TrackingCode IS NULL OR o.TrackingCode = \'\')');
    } else if (spxStatus === 'ASSIGNED') {
      where.push('(o.TrackingCode IS NOT NULL AND o.TrackingCode <> \'\')');
    }
  }
  if (addressType && String(addressType).trim() !== '' && !['all', 'ALL'].includes(String(addressType).trim())) {
    const normAddrType = String(addressType).trim().toLowerCase() === 'old' ? 'old' : 'new';
    where.push("LOWER(COALESCE(o.address_type, 'new')) = @addressType");
    params.addressType = normAddrType;
  }

  // Khớp đơn hàng thống nhất & phân lập tuyệt đối theo tài khoản (không bao giờ lấy đơn của UserId khác)
  if (userId) {
    const uFilters = [];
    uFilters.push('(o.UserId = @uid AND @uid > 0)');
    params.uid = Number(userId);

    if (userEmail && String(userEmail).trim()) {
      uFilters.push('((o.UserId IS NULL OR o.UserId = 0) AND o.Email IS NOT NULL AND LOWER(TRIM(o.Email)) = @uEmail AND @uEmail <> \'\')');
      params.uEmail = String(userEmail).trim().toLowerCase();
    }
    if (userPhone && String(userPhone).replace(/[\s.\-()]/g, '')) {
      uFilters.push('((o.UserId IS NULL OR o.UserId = 0) AND o.Phone IS NOT NULL AND REGEXP_REPLACE(o.Phone, \'[\\s.\\-()]\', \'\', \'g\') = @uCleanPhone)');
      params.uCleanPhone = String(userPhone).replace(/[\s.\-()]/g, '');
    }
    if (Array.isArray(codes) && codes.length > 0) {
      const safeCodes = codes.map(c => String(c).replace(/[^A-Za-z0-9_-]/g, '')).filter(Boolean);
      if (safeCodes.length > 0) {
        uFilters.push(`((o.UserId IS NULL OR o.UserId = 0 OR o.UserId = @uid) AND o.OrderCode IN (${safeCodes.map(c => `'${c}'`).join(',')}))`);
      }
    }
    where.push('(o.UserId IS NULL OR o.UserId = 0 OR o.UserId = @uid)');
    where.push(`(${uFilters.join(' OR ')})`);
  } else {
    // Trường hợp tra cứu khách vãng lai: chỉ trả về đơn vãng lai hoặc mã đơn cụ thể
    const guestFilters = [];
    if (phone) {
      guestFilters.push('((o.UserId IS NULL OR o.UserId = 0) AND o.Phone = @phone)');
      params.phone = v.cleanPhone(phone);
    }
    if (Array.isArray(codes) && codes.length > 0) {
      const safeCodes = codes.map(c => String(c).replace(/[^A-Za-z0-9_-]/g, '')).filter(Boolean);
      if (safeCodes.length > 0) {
        guestFilters.push(`o.OrderCode IN (${safeCodes.map(c => `'${c}'`).join(',')})`);
      }
    }
    if (guestFilters.length > 0) {
      where.push(`(${guestFilters.join(' OR ')})`);
    }
  }

  if (dateRange && dateRange !== 'ALL' && dateRange !== 'all') {
    const dr = String(dateRange).toLowerCase();
    if (dr === 'today') {
      where.push("(o.CreatedAt AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date");
    } else if (dr === 'yesterday') {
      where.push("(o.CreatedAt AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = ((NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - 1)");
    } else if (dr === 'last_7_days' || dr === '7days') {
      where.push("(o.CreatedAt AT TIME ZONE 'Asia/Ho_Chi_Minh')::date >= ((NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - 6)");
    } else if (dr === 'last_30_days' || dr === '30days') {
      where.push("(o.CreatedAt AT TIME ZONE 'Asia/Ho_Chi_Minh')::date >= ((NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - 29)");
    }
  }

  if (q && String(q).trim()) {
    where.push('(o.OrderCode ILIKE @q OR o.FullName ILIKE @q OR o.Phone ILIKE @q OR o.TrackingCode ILIKE @q)');
    params.q = `%${String(q).trim()}%`;
  }
  const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';

  let orderByClause = 'o.CreatedAt DESC';
  const sb = String(sortBy || 'newest').toLowerCase();
  if (sb === 'oldest') {
    orderByClause = 'o.CreatedAt ASC';
  } else if (sb === 'pending_longest') {
    orderByClause = "CASE WHEN UPPER(o.Status) = 'PENDING' THEN 0 ELSE 1 END, o.CreatedAt ASC";
  } else if (sb === 'total_desc') {
    orderByClause = 'o.Total DESC, o.CreatedAt DESC';
  } else if (sb === 'total_asc') {
    orderByClause = 'o.Total ASC, o.CreatedAt DESC';
  }

  const p = Math.max(1, parseInt(page, 10) || 1);
  const ps = Math.min(100, Math.max(1, parseInt(pageSize, 10) || 50));
  params.offset = (p - 1) * ps;
  params.ps = ps;

  const [cRes, dRes] = await Promise.all([
    db.query(`SELECT COUNT(*) AS Total FROM Orders o ${whereClause}`, params),
    db.query(`
      SELECT o.*
      FROM Orders o
      ${whereClause}
      ORDER BY ${orderByClause}
      LIMIT @ps OFFSET @offset
    `, params)
  ]);

  const orders = dRes.recordset;
  if (!orders.length) {
    return { items: [], total: 0, page: p, pageSize: ps, totalPages: 1 };
  }

  // Tự động liên kết các đơn hàng cũ chưa gắn UserId vào tài khoản hội viên nếu phát hiện khớp
  if (userId && Number(userId) > 0) {
    const orphanOids = orders.filter(o => !o.UserId && !o.userid).map(o => o.OrderId || o.orderid);
    if (orphanOids.length > 0) {
      db.query(`UPDATE Orders SET UserId = @uid WHERE OrderId IN (${orphanOids.join(',')}) AND UserId IS NULL`, { uid: Number(userId) }).catch(() => {});
    }
  }

  const ids = orders.map(o => o.OrderId || o.orderid).join(',');
  const pageUserIds = [...new Set(orders.map(o => Number(o.UserId || o.userid || 0)).filter(id => Number.isInteger(id) && id > 0))];
  const pageCleanPhones = [...new Set(
    orders
      .filter(o => !Number(o.UserId || o.userid || 0))
      .map(o => String(o.Phone || o.phone || '').replace(/[\s.\-()]/g, ''))
      .filter(Boolean)
  )];

  const phoneParams = {};
  const phonePlaceholders = pageCleanPhones.map((ph, idx) => {
    const key = `ph_${idx}`;
    phoneParams[key] = ph;
    return `@${key}`;
  });

  const [itemsRes, transferSignalRes, uSpentRes, pSpentRes] = await Promise.all([
    db.query(`
      SELECT oi.OrderId, oi.OrderItemId, oi.ProductId, oi.ProductName, oi.PackagingOption, oi.UnitPrice, oi.Quantity, oi.LineTotal,
             p.Sku, p.ImageUrl, p.Status AS ProductStatus,
             p.Price AS ProductBasePrice, p.OldPrice AS ProductOldPrice,
             p.PriceBox AS ProductPriceBox, p.PriceCard AS ProductPriceCard,
             p.DiscountPercent AS ProductDiscountPercent, p.PackagingType AS ProductPackagingType
      FROM OrderItems oi
      LEFT JOIN Products p ON oi.ProductId = p.ProductId
      WHERE oi.OrderId IN (${ids})
    `),
    db.query(`
      SELECT DISTINCT OrderId FROM OrderStatusHistory
      WHERE OrderId IN (${ids}) AND (Note ILIKE '%chuyển khoản%' OR Note ILIKE '%báo đã chuyển%')
    `),
    pageUserIds.length > 0
      ? db.query(`
          SELECT u.UserId,
                 COALESCE(SUM(
                   CASE WHEN UPPER(o.Status) = 'DELIVERED'
                        THEN GREATEST(0, COALESCE(o.Total, 0) - COALESCE(o.ShippingFee, 0))
                        ELSE 0
                   END
                 ), 0) AS "TotalSpent"
          FROM Users u
          LEFT JOIN Orders o
            ON UPPER(o.Status) = 'DELIVERED'
           AND (
             o.UserId = u.UserId
             OR (
               (o.UserId IS NULL OR o.UserId = 0)
               AND (
                 (u.Email IS NOT NULL AND TRIM(u.Email) <> '' AND o.Email IS NOT NULL AND LOWER(TRIM(o.Email)) = LOWER(TRIM(u.Email)))
                 OR (u.Phone IS NOT NULL AND REGEXP_REPLACE(u.Phone, '[\\s.\\-()]', '', 'g') <> '' AND o.Phone IS NOT NULL AND REGEXP_REPLACE(o.Phone, '[\\s.\\-()]', '', 'g') = REGEXP_REPLACE(u.Phone, '[\\s.\\-()]', '', 'g'))
               )
             )
           )
          WHERE u.UserId IN (${pageUserIds.join(',')})
          GROUP BY u.UserId
        `)
      : Promise.resolve({ recordset: [] }),
    pageCleanPhones.length > 0
      ? db.query(`
          SELECT REGEXP_REPLACE(Phone, '[\\s.\\-()]', '', 'g') AS "CleanPhone",
                 COALESCE(SUM(GREATEST(0, COALESCE(Total, 0) - COALESCE(ShippingFee, 0))), 0) AS "TotalSpent"
          FROM Orders
          WHERE (UserId IS NULL OR UserId = 0)
            AND REGEXP_REPLACE(Phone, '[\\s.\\-()]', '', 'g') IN (${phonePlaceholders.join(',')})
            AND UPPER(Status) = 'DELIVERED'
          GROUP BY REGEXP_REPLACE(Phone, '[\\s.\\-()]', '', 'g')
        `, phoneParams)
      : Promise.resolve({ recordset: [] })
  ]);

  const userSpentMap = new Map();
  for (const r of (uSpentRes.recordset || [])) {
    userSpentMap.set(Number(r.UserId || r.userid), Number(r.TotalSpent ?? r.totalspent ?? 0));
  }
  const phoneSpentMap = new Map();
  for (const r of (pSpentRes.recordset || [])) {
    phoneSpentMap.set(String(r.CleanPhone || r.cleanphone || '').trim(), Number(r.TotalSpent ?? r.totalspent ?? 0));
  }
  for (const o of orders) {
    const uid = Number(o.UserId || o.userid || 0);
    const cleanPh = String(o.Phone || o.phone || '').replace(/[\s.\-()]/g, '');
    o.UserTotalSpent = (uid > 0 && userSpentMap.has(uid))
      ? userSpentMap.get(uid)
      : (cleanPh && phoneSpentMap.has(cleanPh) ? phoneSpentMap.get(cleanPh) : 0);
  }

  const reportedOids = new Set((transferSignalRes.recordset || []).map(r => Number(r.OrderId || r.orderid)));

  const byOrder = new Map();
  for (const row of itemsRes.recordset) {
    const key = String(row.OrderId || row.orderid);
    if (!byOrder.has(key)) byOrder.set(key, []);
    byOrder.get(key).push(mapOrderItemRow(row));
  }

  const total = Number(cRes.recordset[0]?.Total || cRes.recordset[0]?.total || 0);
  return {
    items: orders.map(o => mapOrder(o, byOrder.get(String(o.OrderId || o.orderid)) || [], [], { hasReportedTransfer: reportedOids.has(Number(o.OrderId || o.orderid)) })),
    total,
    page: p,
    pageSize: ps,
    totalPages: Math.max(1, Math.ceil(total / ps))
  };
}

module.exports = {
  ALLOWED_TRANSITIONS,
  registerPayosCacheInvalidator,
  registerPayosLinkBuilder,
  createPayosLinkForOrder,
  computeOrderFinancials,
  getCustomerVipInfo,
  syncUserVipStats,
  extractStructuredAddress,
  createOrder,
  transitionOrderStatus,
  updatePaymentStatus,
  updateOrderItemQuantities,
  autoCancelExpiredUnpaidOrders,
  getOrderByCodeOrId,
  getOrdersSlaSummary,
  listOrders
};