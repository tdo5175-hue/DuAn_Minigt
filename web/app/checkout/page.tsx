'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { couponsApi, extractErrorMessage, ordersApi } from '@/lib/api';
import {
  createIdempotencyKey,
  formatVND,
  getVnPickupDates,
  type CouponValidation,
  type Order,
  type PayosLinkData,
} from '@/lib/types';
import { useStore } from '@/components/StoreProvider';
import VnAddressPicker, { type StructuredAddressValue } from '@/components/VnAddressPicker';

export default function CheckoutPage() {
  const { cart, cartSubtotal, updateCartQty, removeFromCart, clearCart, user, pushToast } = useStore();
  const pickupDates = useMemo(() => getVnPickupDates(7), []);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [structuredAddr, setStructuredAddr] = useState<StructuredAddressValue | null>(null);
  const [note, setNote] = useState('');
  const [shippingMethod, setShippingMethod] = useState<'SPX' | 'PICKUP'>('SPX');
  const [pickupDate, setPickupDate] = useState(pickupDates[0]?.value || '');
  const [paymentMethod, setPaymentMethod] = useState<'VIETQR_PAYOS' | 'DEPOSIT'>('VIETQR_PAYOS');

  const [voucherCode, setVoucherCode] = useState('');
  const [publicCoupons, setPublicCoupons] = useState<
    Array<{ code: string; description?: string; discountType: string; discountValue: number }>
  >([]);
  const [appliedCoupon, setAppliedCoupon] = useState<CouponValidation | null>(null);
  const [checkingVoucher, setCheckingVoucher] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);
  const [payosData, setPayosData] = useState<PayosLinkData | null>(null);
  const [paidStatus, setPaidStatus] = useState<'PENDING' | 'PAID' | 'CANCELLED'>('PENDING');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [checkingManual, setCheckingManual] = useState(false);

  const idemKeyRef = useRef<string>(createIdempotencyKey('next-ord'));

  useEffect(() => {
    couponsApi
      .listPublic()
      .then((list) => setPublicCoupons(Array.isArray(list) ? list.slice(0, 6) : []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;
    setFullName((prev) => prev || user.fullName || '');
    setPhone((prev) => prev || user.phone || '');
    setEmail((prev) => prev || user.email || '');
    setAddress((prev) => prev || user.address || '');
  }, [user]);

  const discountAmount = Math.min(cartSubtotal, Number(appliedCoupon?.discountAmount || 0));
  const productPayable = Math.max(0, cartSubtotal - discountAmount);
  const shippingFee = shippingMethod === 'PICKUP' ? 0 : productPayable >= 1000000 ? 0 : 30000;
  const totalAmount = productPayable + shippingFee;
  const depositAmount = Math.round((productPayable * 0.3) / 1000) * 1000;
  const qrTransferNow = paymentMethod === 'DEPOSIT' ? depositAmount : productPayable;
  const remainingLater =
    paymentMethod === 'DEPOSIT'
      ? Math.max(0, productPayable - depositAmount) + shippingFee
      : shippingFee;

  // Poll payment status every 5s when QR is active (pauses when tab hidden)
  useEffect(() => {
    const orderCode = createdOrder?.orderCode || createdOrder?.code;
    if (!orderCode || paidStatus !== 'PENDING') return;

    let active = true;
    const poll = async () => {
      if (!active || document.hidden) return;
      try {
        const res = await ordersApi.checkStatus(orderCode);
        const pStatus = String(res?.paymentStatus || res?.order?.paymentStatus || '').toUpperCase();
        const oStatus = String(res?.status || res?.order?.status || '').toUpperCase();
        if (pStatus === 'PAID' || pStatus === 'PARTIALLY_PAID') {
          setPaidStatus('PAID');
          pushToast(`Đơn #${orderCode} đã xác nhận thanh toán tự động!`, 'success');
        } else if (oStatus === 'CANCELLED') {
          setPaidStatus('CANCELLED');
          pushToast(`Đơn #${orderCode} đã hết hạn thanh toán 5 phút và tự hủy.`, 'error');
        }
      } catch {
        // Ignore transient network errors during poll
      }
    };

    const timer = setInterval(poll, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [createdOrder, paidStatus, pushToast]);

  const handleApplyVoucher = async (overrideCode?: string) => {
    const codeToUse = (overrideCode ?? voucherCode).trim().toUpperCase();
    if (!codeToUse) return;
    if (overrideCode) setVoucherCode(codeToUse);
    setCheckingVoucher(true);
    try {
      const res = await couponsApi.validate(codeToUse, cartSubtotal, phone, email);
      setAppliedCoupon(res);
      pushToast(`Áp dụng mã ${res.code} (-${formatVND(res.discountAmount)}) thành công!`, 'success');
    } catch (err) {
      setAppliedCoupon(null);
      pushToast(extractErrorMessage(err, 'Mã giảm giá không hợp lệ'), 'error');
    } finally {
      setCheckingVoucher(false);
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      pushToast('Giỏ hàng đang trống!', 'error');
      return;
    }
    if (!fullName.trim() || !phone.trim()) {
      pushToast('Vui lòng nhập họ tên và số điện thoại nhận hàng', 'error');
      return;
    }
    const resolvedAddress = structuredAddr?.fullAddress?.trim() || address.trim();
    if (shippingMethod === 'SPX' && (!resolvedAddress || !structuredAddr?.provinceCode || !structuredAddr?.wardCode)) {
      pushToast('Vui lòng chọn đầy đủ Tỉnh/TP, Phường/Xã và nhập số nhà giao hàng SPX', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const order = await ordersApi.create(
        {
          fullName: fullName.trim(),
          phone: phone.trim(),
          email: email.trim() || undefined,
          address:
            shippingMethod === 'PICKUP'
              ? 'Nhận trực tiếp tại Showroom 38/2 Võ Thị Sáu, P. Quyết Thắng, TP. Biên Hòa, Đồng Nai'
              : resolvedAddress,
          ...(shippingMethod === 'SPX' && structuredAddr
            ? {
                addressType: structuredAddr.addressType,
                provinceCode: structuredAddr.provinceCode,
                provinceName: structuredAddr.provinceName,
                districtCode: structuredAddr.districtCode || undefined,
                districtName: structuredAddr.districtName || undefined,
                wardCode: structuredAddr.wardCode,
                wardName: structuredAddr.wardName,
                streetDetail: structuredAddr.streetDetail,
              }
            : {}),
          note: note.trim() || undefined,
          shippingMethod,
          pickupDate: shippingMethod === 'PICKUP' ? pickupDate : undefined,
          paymentMethod,
          voucherCode: appliedCoupon?.code || undefined,
          items: cart.map((c) => ({
            productId: c.productId,
            packType: c.packType,
            quantity: c.quantity,
          })),
        },
        idemKeyRef.current
      );

      setCreatedOrder(order);
      clearCart();
      idemKeyRef.current = createIdempotencyKey('next-ord');

      const code = String(order.orderCode || order.code || '');
      if (code) {
        try {
          const payos = await ordersApi.createPayosLink(code);
          setPayosData(payos);
        } catch (payosErr) {
          pushToast(extractErrorMessage(payosErr, 'Tạo đơn thành công nhưng chưa lấy được QR PayOS'), 'info');
        }
      }
      pushToast(`Đã tạo đơn #${code} thành công!`, 'success');
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Không thể tạo đơn hàng'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Đếm ngược 5 phút cho màn hình PayOS QR
  useEffect(() => {
    if (!createdOrder || paidStatus !== 'PENDING') return;
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [createdOrder, paidStatus]);

  const handleCopyText = async (val: string, label: string) => {
    try {
      await navigator.clipboard.writeText(val);
      pushToast(`Đã sao chép ${label}: ${val}`, 'success');
    } catch {
      pushToast(`Không thể sao chép tự động: ${val}`, 'info');
    }
  };

  const handleCheckPayosNow = async () => {
    const orderCode = createdOrder?.orderCode || createdOrder?.code;
    if (!orderCode) return;
    setCheckingManual(true);
    try {
      const res = await ordersApi.checkStatus(orderCode);
      const pStatus = String(res?.paymentStatus || res?.order?.paymentStatus || '').toUpperCase();
      const oStatus = String(res?.status || res?.order?.status || '').toUpperCase();
      if (pStatus === 'PAID' || pStatus === 'PARTIALLY_PAID') {
        setPaidStatus('PAID');
        pushToast(`🎉 PayOS đã xác nhận thanh toán đơn #${orderCode}!`, 'success');
      } else if (oStatus === 'CANCELLED') {
        setPaidStatus('CANCELLED');
        pushToast(`Đơn #${orderCode} đã hết hạn 5 phút và tự hủy.`, 'error');
      } else {
        pushToast('Hệ thống chưa thấy giao dịch. Chờ 10–15s sau khi chuyển rồi thử lại.', 'info');
      }
    } catch {
      pushToast('Chưa thể kiểm tra trạng thái lúc này.', 'error');
    } finally {
      setCheckingManual(false);
    }
  };

  if (createdOrder) {
    const code = String(createdOrder.orderCode || createdOrder.code || '');
    const expiresAt = Number(payosData?.expiresAt || 0);
    const remainSec = expiresAt > 0 ? Math.max(0, Math.floor((expiresAt - nowMs) / 1000)) : 0;
    const mm = String(Math.floor(remainSec / 60)).padStart(2, '0');
    const ss = String(remainSec % 60).padStart(2, '0');

    return (
      <div className="container">
        <div className="checkout-stepper" aria-label="Tiến trình đặt hàng">
          <div className="step-item done"><span>1</span> Kiểm tra đơn</div>
          <div className="step-item done"><span>2</span> Giao nhận</div>
          <div className="step-item done"><span>3</span> Thanh toán</div>
          <div className={`step-item ${paidStatus === 'PAID' ? 'done' : 'active'}`}><span>4</span> Hoàn tất</div>
        </div>

        <div className="panel payos-card" style={{ maxWidth: 580, margin: '0 auto' }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            <span className={`badge ${paidStatus === 'PAID' ? 'badge-success' : paidStatus === 'CANCELLED' ? 'badge-danger' : 'badge-warn'}`}>
              {paidStatus === 'PAID'
                ? '✅ ĐÃ NHẬN THANH TOÁN TỰ ĐỘNG'
                : paidStatus === 'CANCELLED'
                ? '❌ ĐƠN ĐÃ HẾT HẠN 5 PHÚT'
                : '⏳ CHỜ QUÉT MÃ VIETQR PAYOS'}
            </span>
            {paidStatus === 'PENDING' && expiresAt > 0 && (
              <span className={`badge ${remainSec <= 60 ? 'badge-danger' : 'badge-warn'}`}>
                <i className="fa-regular fa-clock" style={{ marginRight: 4 }} />
                Còn {mm}:{ss}
              </span>
            )}
          </div>

          <h2 style={{ margin: 0 }}>Đơn hàng #{code}</h2>
          <p style={{ margin: 0, color: 'var(--muted)' }}>
            {shippingMethod === 'PICKUP'
              ? `Nhận trực tiếp tại Showroom Biên Hòa (Hẹn ngày ${pickupDate})`
              : 'Giao hàng SPX Express toàn quốc'}
          </p>

          {payosData && paidStatus === 'PENDING' && (
            <>
              <div style={{ fontSize: '1.4rem', fontWeight: 900, color: 'var(--accent)' }}>
                Cần chuyển khoản ngay: {formatVND(payosData.amount)}
              </div>
              {payosData.qrCode && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={
                    payosData.qrCode.startsWith('http')
                      ? payosData.qrCode
                      : `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(
                          payosData.qrCode
                        )}`
                  }
                  alt="Mã VietQR PayOS"
                  className="payos-qr"
                />
              )}

              <div className="payos-copy-box">
                <div>
                  <span>Chủ tài khoản</span>
                  <strong>{payosData.accountName || 'DO QUOC THINH'}</strong>
                </div>
                {payosData.accountNumber && (
                  <div className="payos-copy-row">
                    <div>
                      <span>Số tài khoản</span>
                      <strong>{payosData.accountNumber}</strong>
                    </div>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => handleCopyText(payosData.accountNumber!, 'STK')}
                    >
                      <i className="fa-regular fa-copy" /> Copy STK
                    </button>
                  </div>
                )}
                <div className="payos-copy-row">
                  <div>
                    <span>Nội dung chuyển khoản</span>
                    <strong>{code}</strong>
                  </div>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => handleCopyText(code, 'Mã đơn')}>
                    <i className="fa-regular fa-copy" /> Copy Mã
                  </button>
                </div>
              </div>

              <div style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
                Hệ thống tự động đối soát trạng thái mỗi 5 giây (hết 5 phút tự hủy &amp; hoàn kho).
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                {payosData.checkoutUrl && (
                  <a href={payosData.checkoutUrl} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm">
                    Mở trang PayOS ↗
                  </a>
                )}
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={checkingManual}
                  onClick={handleCheckPayosNow}
                >
                  <i className="fa-solid fa-rotate" /> {checkingManual ? 'Đang kiểm tra...' : 'Kiểm tra đã duyệt'}
                </button>
              </div>
            </>
          )}

          <div style={{ display: 'flex', gap: 10, marginTop: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            <Link href={`/orders?code=${encodeURIComponent(code)}`} className="btn btn-outline">
              Xem tiến độ đơn
            </Link>
            <Link href="/" className="btn btn-primary">
              Tiếp tục mua sắm
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="checkout-stepper" aria-label="Tiến trình đặt hàng">
        <div className="step-item done"><span>1</span> Kiểm tra đơn</div>
        <div className="step-item done"><span>2</span> Giao nhận</div>
        <div className="step-item active"><span>3</span> Thanh toán</div>
        <div className="step-item"><span>4</span> Hoàn tất</div>
      </div>

      <div className="section-head">
        <h2>🛒 Giỏ hàng &amp; Thanh toán PayOS / Showroom</h2>
        <Link href="/" className="btn btn-outline btn-sm">
          + Thêm mô hình khác
        </Link>
      </div>

      {cart.length === 0 ? (
        <div className="panel" style={{ textAlign: 'center', padding: 36 }}>
          <p style={{ color: 'var(--muted)', marginBottom: 16 }}>Giỏ hàng của bạn đang trống.</p>
          <Link href="/" className="btn btn-primary">
            Khám phá kho mô hình 1:64 →
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmitOrder} className="two-col">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {/* Thanh tiến trình Free Ship SPX 1.000.000đ */}
            {shippingMethod === 'SPX' && (
              <div className="freeship-progress-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.84rem', marginBottom: 6 }}>
                  {productPayable >= 1000000 ? (
                    <strong style={{ color: 'var(--success)' }}>
                      <i className="fa-solid fa-circle-check" /> Chúc mừng! Đơn hàng đã đạt Miễn Phí Vận Chuyển SPX (0đ)
                    </strong>
                  ) : (
                    <span>
                      <i className="fa-solid fa-truck-fast" style={{ color: 'var(--accent)' }} /> Mua thêm{' '}
                      <strong style={{ color: 'var(--accent)' }}>{formatVND(1000000 - productPayable)}</strong> để được{' '}
                      <strong>Free Ship SPX</strong> (hoặc chọn GDTT Showroom 0đ)
                    </span>
                  )}
                  <span style={{ fontWeight: 800, fontSize: '0.78rem' }}>
                    {Math.min(100, Math.round((productPayable / 1000000) * 100))}%
                  </span>
                </div>
                <div className="freeship-bar-track">
                  <div
                    className="freeship-bar-fill"
                    style={{ width: `${Math.min(100, Math.round((productPayable / 1000000) * 100))}%` }}
                  />
                </div>
              </div>
            )}

            <div className="panel">
              <h3 style={{ marginTop: 0 }}>1. Danh sách mô hình ({cart.length})</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {cart.map((item) => (
                  <div
                    key={`${item.productId}_${item.packType}`}
                    style={{
                      display: 'flex',
                      gap: 12,
                      alignItems: 'center',
                      borderBottom: '1px solid var(--border)',
                      paddingBottom: 12,
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      style={{ width: 68, height: 54, objectFit: 'contain', borderRadius: 8, background: 'var(--surface-alt)' }}
                    />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--accent)' }}>
                        #{item.sku} • {item.packType === 'card' ? 'VỈ CARD' : 'HỘP BOX'}
                      </div>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{item.name}</div>
                      <div style={{ fontSize: '0.86rem', color: 'var(--muted)' }}>
                        {formatVND(item.unitPrice)} / chiếc
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <button
                        type="button"
                        className="btn-icon"
                        onClick={() => updateCartQty(item.productId, item.packType, item.quantity - 1)}
                      >
                        −
                      </button>
                      <strong style={{ minWidth: 22, textAlign: 'center' }}>{item.quantity}</strong>
                      <button
                        type="button"
                        className="btn-icon"
                        onClick={() => updateCartQty(item.productId, item.packType, item.quantity + 1)}
                      >
                        +
                      </button>
                      <button
                        type="button"
                        className="btn-icon"
                        onClick={() => removeFromCart(item.productId, item.packType)}
                        title="Xóa"
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="panel">
              <h3 style={{ marginTop: 0 }}>2. Thông tin & Giao nhận</h3>
              <div className="field-grid">
                <div className="field">
                  <label>Họ và tên người nhận *</label>
                  <input className="input" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
                </div>
                <div className="field">
                  <label>Số điện thoại *</label>
                  <input className="input" required value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
              </div>
              <div className="field">
                <label>Email (nhận biên lai & trạng thái đơn)</label>
                <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>

              <div className="field">
                <label>Hình thức giao nhận *</label>
                <select
                  className="select"
                  value={shippingMethod}
                  onChange={(e) => setShippingMethod(e.target.value as 'SPX' | 'PICKUP')}
                >
                  <option value="SPX">🚚 Giao tận nơi SPX Express (30.000đ • Free từ 1TR)</option>
                  <option value="PICKUP">🏪 GDTT Nhận trực tiếp tại Showroom Biên Hòa (0đ • Giữ 7 ngày)</option>
                </select>
              </div>

              {shippingMethod === 'PICKUP' ? (
                <div className="field">
                  <label>Hẹn ngày đến nhận xe tại Showroom Biên Hòa *</label>
                  <select className="select" value={pickupDate} onChange={(e) => setPickupDate(e.target.value)}>
                    {pickupDates.map((d) => (
                      <option key={d.value} value={d.value}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                  <small style={{ color: 'var(--muted)' }}>
                    Địa chỉ: 38/2 Võ Thị Sáu, P. Quyết Thắng, TP. Biên Hòa, Đồng Nai.
                  </small>
                </div>
              ) : (
                <div className="field">
                  <label>Địa chỉ nhận hàng SPX (Chuẩn 34 tỉnh mới &amp; 63 tỉnh cũ) *</label>
                  <VnAddressPicker
                    initialStreet={address}
                    onChange={(val) => {
                      setStructuredAddr(val);
                      if (val.fullAddress) setAddress(val.fullAddress);
                    }}
                  />
                </div>
              )}

              <div className="field">
                <label>Ghi chú đơn hàng</label>
                <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="VD: Bọc chống sốc kỹ giúp mình..." />
              </div>
            </div>
          </div>

          <div className="panel" style={{ position: 'sticky', top: 84 }}>
            <h3 style={{ marginTop: 0 }}>3. Voucher & Thanh toán</h3>

            <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
              <input
                className="input"
                placeholder="Nhập mã Voucher / VIP..."
                value={voucherCode}
                onChange={(e) => setVoucherCode(e.target.value.toUpperCase())}
              />
              <button
                type="button"
                className="btn btn-outline"
                disabled={checkingVoucher}
                onClick={() => handleApplyVoucher()}
              >
                Áp dụng
              </button>
            </div>

            {publicCoupons.length > 0 && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
                {publicCoupons.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    className={`chip-btn ${appliedCoupon?.code === c.code ? 'active' : ''}`}
                    style={{ fontSize: '0.74rem', padding: '4px 10px' }}
                    onClick={() => handleApplyVoucher(c.code)}
                    title={c.description || c.code}
                  >
                    🎟️ {c.code} ({c.discountType === 'percent' ? `-${c.discountValue}%` : `-${formatVND(c.discountValue)}`})
                  </button>
                ))}
              </div>
            )}

            <label className={`option-card ${paymentMethod === 'VIETQR_PAYOS' ? 'selected' : ''}`}>
              <input
                type="radio"
                name="payMethod"
                checked={paymentMethod === 'VIETQR_PAYOS'}
                onChange={() => setPaymentMethod('VIETQR_PAYOS')}
              />
              <div>
                <strong>⚡ Chuyển khoản Full 100% (VietQR PayOS 24/7)</strong>
                <div style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
                  Tự động duyệt đơn trong 30 giây, giữ tồn kho ngay lập tức.
                </div>
              </div>
            </label>

            <label className={`option-card ${paymentMethod === 'DEPOSIT' ? 'selected' : ''}`}>
              <input
                type="radio"
                name="payMethod"
                checked={paymentMethod === 'DEPOSIT'}
                onChange={() => setPaymentMethod('DEPOSIT')}
              />
              <div>
                <strong>
                  {shippingMethod === 'PICKUP'
                    ? '🏪 Đặt cọc 30% giữ xe + trả phần còn lại tại Showroom'
                    : '🚚 Đặt cọc 30% + COD phần còn lại cho bưu tá SPX'}
                </strong>
                <div style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
                  {shippingMethod === 'PICKUP'
                    ? 'Chuyển cọc 30% qua VietQR để giữ xe tối đa 7 ngày, thanh toán phần còn lại khi đến lấy.'
                    : 'Chuyển cọc 30% tiền hàng qua VietQR, phần còn lại + phí ship trả bưu tá SPX.'}
                </div>
              </div>
            </label>

            <div style={{ marginTop: 14 }}>
              <div className="summary-row">
                <span>Tạm tính mô hình</span>
                <strong>{formatVND(cartSubtotal)}</strong>
              </div>
              {discountAmount > 0 && (
                <div className="summary-row" style={{ color: 'var(--success)' }}>
                  <span>Ưu đãi ({appliedCoupon?.code})</span>
                  <strong>-{formatVND(discountAmount)}</strong>
                </div>
              )}
              <div className="summary-row">
                <span>{shippingMethod === 'PICKUP' ? 'Nhận tại Showroom Biên Hòa' : 'Phí vận chuyển SPX'}</span>
                <strong>{shippingFee === 0 ? '0đ (Miễn phí)' : formatVND(shippingFee)}</strong>
              </div>
              <div className="summary-row summary-total">
                <span>Tổng giá trị đơn</span>
                <span>{formatVND(totalAmount)}</span>
              </div>
              <div className="summary-row" style={{ color: 'var(--accent)', fontWeight: 700 }}>
                <span>{paymentMethod === 'DEPOSIT' ? 'Cọc 30% qua VietQR ngay' : 'Chuyển khoản VietQR ngay'}</span>
                <span>{formatVND(qrTransferNow)}</span>
              </div>
              {remainingLater > 0 && (
                <div className="summary-row" style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
                  <span>
                    {shippingMethod === 'PICKUP'
                      ? 'Thanh toán tại Showroom khi nhận xe'
                      : 'Thanh toán cho bưu tá SPX khi nhận'}
                  </span>
                  <strong>{formatVND(remainingLater)}</strong>
                </div>
              )}
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', marginTop: 14 }}
              disabled={submitting}
            >
              {submitting ? 'Đang tạo đơn & mã PayOS...' : 'Xác Nhận & Tạo Mã VietQR →'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
