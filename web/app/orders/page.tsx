'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { extractErrorMessage, ordersApi } from '@/lib/api';
import { formatVND, resolveImageUrl, type Order } from '@/lib/types';
import { useStore } from '@/components/StoreProvider';

const STATUS_BADGE: Record<string, { label: string; cls: string; step: number }> = {
  PENDING: { label: 'Chờ xác nhận', cls: 'badge-warn', step: 1 },
  CONFIRMED: { label: 'Đã xác nhận', cls: 'badge-info', step: 2 },
  PREPARING: { label: 'Đang đóng gói', cls: 'badge-info', step: 3 },
  SHIPPING: { label: 'Đang giao SPX', cls: 'badge-info', step: 3 },
  DELIVERED: { label: 'Hoàn tất', cls: 'badge-success', step: 4 },
  CANCELLED: { label: 'Đã hủy', cls: 'badge-danger', step: 0 },
};

const PAY_BADGE: Record<string, { label: string; cls: string }> = {
  PAID: { label: 'Đã thanh toán 100%', cls: 'badge-success' },
  PARTIALLY_PAID: { label: 'Đã cọc 30%', cls: 'badge-info' },
  UNPAID: { label: 'Chưa thanh toán', cls: 'badge-warn' },
  REFUNDED: { label: 'Đã hoàn tiền', cls: 'badge-muted' },
};

export default function OrdersPage() {
  const { user, pushToast, openAiChat } = useStore();
  const [query, setQuery] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<'ALL' | 'ACTIVE' | 'SHIPPING' | 'DELIVERED' | 'CANCELLED'>('ALL');
  const [payingCode, setPayingCode] = useState<string | null>(null);

  useEffect(() => {
    const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const codeParam = params?.get('code')?.trim().toUpperCase();
    if (codeParam) {
      setQuery(codeParam);
      let active = true;
      (async () => {
        try {
          setLoading(true);
          const list = await ordersApi.lookup({ code: codeParam });
          if (active) setOrders(list);
        } catch {
          // Ignore lookup error
        } finally {
          if (active) setLoading(false);
        }
      })();
      return () => {
        active = false;
      };
    }
    if (!user) return;
    let active = true;
    (async () => {
      try {
        setLoading(true);
        const list = await ordersApi.myOrders();
        if (active) setOrders(Array.isArray(list) ? list : []);
      } catch {
        // Ignore if token expired
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [user]);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setLoading(true);
    try {
      const isPhone = /^0\d{8,10}$/.test(q.replace(/\s+/g, ''));
      const list = await ordersApi.lookup(isPhone ? { phone: q.replace(/\s+/g, '') } : { code: q.toUpperCase() });
      setOrders(list);
      setTab('ALL');
      if (list.length === 0) pushToast('Không tìm thấy đơn hàng nào khớp mã/SĐT này', 'info');
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Tra cứu đơn thất bại'), 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (val: string, label: string) => {
    try {
      await navigator.clipboard.writeText(val);
      pushToast(`Đã sao chép ${label}: ${val}`, 'success');
    } catch {
      pushToast(`${label}: ${val}`, 'info');
    }
  };

  const handleResumePayos = async (orderCode: string) => {
    setPayingCode(orderCode);
    try {
      const payos = await ordersApi.createPayosLink(orderCode);
      if (payos?.checkoutUrl) {
        window.open(payos.checkoutUrl, '_blank', 'noopener,noreferrer');
      } else {
        pushToast('Chưa lấy được link PayOS cho đơn này', 'info');
      }
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Không tạo lại được link thanh toán'), 'error');
    } finally {
      setPayingCode(null);
    }
  };

  const filteredOrders = useMemo(() => {
    if (tab === 'ALL') return orders;
    return orders.filter((o) => {
      const st = String(o.status || '').toUpperCase();
      if (tab === 'ACTIVE') return st === 'PENDING' || st === 'CONFIRMED' || st === 'PREPARING';
      return st === tab;
    });
  }, [orders, tab]);

  return (
    <div className="container">
      <div className="panel order-lookup-hero" style={{ marginBottom: 20 }}>
        <div>
          <span className="section-kicker">TRA CỨU NHANH KHÔNG CẦN ĐĂNG NHẬP</span>
          <h1 style={{ margin: '4px 0 6px', fontSize: '1.45rem' }}>
            <i className="fa-solid fa-truck-fast" style={{ color: 'var(--accent)' }} /> Tra Cứu Đơn Cọc &amp; Mã Vận Đơn SPX
          </h1>
          <p style={{ marginTop: 0, color: 'var(--muted)', fontSize: '0.9rem' }}>
            Nhập mã đơn shop (VD: <code>MGT-2026...</code>) hoặc số điện thoại đặt hàng để xem tiến độ cọc 30%, hẹn GDTT Showroom hoặc mã SPX.
          </p>
        </div>
        <form onSubmit={handleLookup} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input
            className="input"
            style={{ flex: '1 1 300px' }}
            placeholder="Nhập mã đơn MGT-... hoặc SĐT 09..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="submit" className="btn btn-primary" disabled={loading}>
            <i className="fa-solid fa-magnifying-glass" /> {loading ? 'Đang tra cứu...' : 'Tra cứu ngay'}
          </button>
          <button type="button" className="btn btn-outline" onClick={openAiChat}>
            <i className="fa-solid fa-robot" /> Hỏi Bé Bot AI
          </button>
        </form>
      </div>

      {orders.length > 0 && (
        <div className="chip-row">
          {(
            [
              { key: 'ALL', label: `Tất cả (${orders.length})` },
              { key: 'ACTIVE', label: 'Đang xử lý' },
              { key: 'SHIPPING', label: 'Đang giao SPX' },
              { key: 'DELIVERED', label: 'Hoàn tất' },
              { key: 'CANCELLED', label: 'Đã hủy' },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              className={`chip-btn ${tab === t.key ? 'active' : ''}`}
              onClick={() => setTab(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      {filteredOrders.length === 0 ? (
        <div className="panel" style={{ textAlign: 'center', color: 'var(--muted)', padding: 36 }}>
          <i className="fa-solid fa-box-open" style={{ fontSize: '2rem', opacity: 0.4, marginBottom: 10 }} />
          <div>
            {orders.length > 0
              ? 'Không có đơn hàng nào ở trạng thái này.'
              : user
              ? 'Tài khoản của bạn chưa có đơn hàng nào hoặc hãy nhập mã đơn khác để tra cứu.'
              : 'Nhập mã đơn hàng / SĐT ở trên hoặc đăng nhập hội viên để xem toàn bộ lịch sử đặt cọc.'}
          </div>
          {!user && orders.length === 0 && (
            <Link href="/login" className="btn btn-outline btn-sm" style={{ marginTop: 14 }}>
              Đăng nhập xem đơn của tôi →
            </Link>
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {filteredOrders.map((o) => {
            const code = String(o.orderCode || o.code || `#${o.id || o.orderId}`);
            const stKey = String(o.status || '').toUpperCase();
            const payKey = String(o.paymentStatus || 'UNPAID').toUpperCase();
            const st = STATUS_BADGE[stKey] || { label: o.status, cls: 'badge-muted', step: 1 };
            const pay = PAY_BADGE[payKey] || { label: payKey, cls: 'badge-muted' };
            const isPickup = String(o.shippingMethod || '').toUpperCase() === 'PICKUP';
            const canRetryPayos = stKey === 'PENDING' && payKey === 'UNPAID';
            const timelineSteps = [
              { n: 1, label: 'Đã tạo đơn' },
              { n: 2, label: 'Xác nhận cọc' },
              { n: 3, label: isPickup ? 'Chờ lấy Showroom' : 'Đóng gói / SPX' },
              { n: 4, label: 'Hoàn tất' },
            ];

            return (
              <article key={code} className="panel order-rich-card">
                <div className="section-head" style={{ marginBottom: 12 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '1.08rem', color: 'var(--accent)' }}>#{code}</strong>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ padding: '2px 7px', fontSize: '0.74rem' }}
                        onClick={() => handleCopy(code, 'Mã đơn')}
                      >
                        <i className="fa-regular fa-copy" /> Copy
                      </button>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                      {o.createdAt ? new Date(o.createdAt).toLocaleString('vi-VN') : ''}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <span className={`badge ${st.cls}`}>{st.label}</span>
                    <span className={`badge ${pay.cls}`}>{pay.label}</span>
                  </div>
                </div>

                {/* Timeline tiến độ 4 bước */}
                {stKey !== 'CANCELLED' ? (
                  <div className="order-timeline">
                    {timelineSteps.map((ts) => (
                      <div
                        key={ts.n}
                        className={`ot-step ${st.step >= ts.n ? 'done' : ''} ${st.step === ts.n ? 'current' : ''}`}
                      >
                        <span className="ot-dot">{st.step > ts.n ? '✓' : ts.n}</span>
                        <span className="ot-label">{ts.label}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="order-cancel-banner">
                    <i className="fa-solid fa-circle-xmark" /> Đơn hàng đã bị hủy và tự động hoàn kho về hệ thống.
                  </div>
                )}

                {/* Thông tin giao nhận & SPX */}
                <div className="order-meta-grid">
                  <div>
                    <span className="om-label">Khách hàng</span>
                    <strong>{o.fullName || o.customer?.fullName || '—'}</strong> • {o.phone || o.customer?.phone || '—'}
                  </div>
                  <div>
                    <span className="om-label">Hình thức nhận hàng</span>
                    <strong>
                      {isPickup
                        ? `🏪 GDTT Showroom Biên Hòa${o.pickupDate ? ` (Hẹn: ${o.pickupDate})` : ''}`
                        : `🚚 SPX Express — ${o.address || o.customer?.address || '—'}`}
                    </strong>
                  </div>
                  {o.trackingCode && (
                    <div className="order-spx-box">
                      <div>
                        <span className="om-label">Mã vận đơn SPX Express</span>
                        <strong style={{ color: '#ea580c', fontSize: '0.96rem' }}>{o.trackingCode}</strong>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => handleCopy(o.trackingCode!, 'Mã SPX')}
                        >
                          <i className="fa-regular fa-copy" /> Copy
                        </button>
                        <a
                          href={`https://spx.vn/track?${encodeURIComponent(o.trackingCode)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-primary btn-sm"
                        >
                          Tra SPX ↗
                        </a>
                      </div>
                    </div>
                  )}
                </div>

                {/* Danh sách sản phẩm trong đơn */}
                {Array.isArray(o.items) && o.items.length > 0 && (
                  <div className="order-items-list">
                    {o.items.map((it, idx) => (
                      <div key={idx} className="order-item-row">
                        {it.imageUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={resolveImageUrl(it.imageUrl)} alt={it.productName || it.name || 'Xe'} />
                        )}
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>
                            {it.productName || it.name || `Sản phẩm #${it.productId}`}
                          </div>
                          <div style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>
                            {it.sku ? `#${it.sku} • ` : ''}
                            {(it.packType || it.packagingOption || 'box').toUpperCase()} × {it.quantity}
                          </div>
                        </div>
                        <strong style={{ fontSize: '0.86rem' }}>
                          {formatVND(Number(it.unitPrice ?? it.price ?? 0) * Number(it.quantity || 1))}
                        </strong>
                      </div>
                    ))}
                  </div>
                )}

                {/* Tổng tiền & Action thanh toán lại nếu chưa trả */}
                <div className="order-card-foot">
                  <div>
                    <span>Tổng đơn: </span>
                    <strong style={{ fontSize: '1.08rem', color: 'var(--accent)' }}>{formatVND(o.total)}</strong>
                    {Number(o.depositAmount || 0) > 0 && (
                      <span style={{ marginLeft: 10, fontSize: '0.82rem', color: 'var(--muted)' }}>
                        (Cọc: <strong>{formatVND(o.depositAmount)}</strong>)
                      </span>
                    )}
                  </div>
                  {canRetryPayos && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={payingCode === code}
                      onClick={() => handleResumePayos(code)}
                    >
                      <i className="fa-solid fa-qrcode" />{' '}
                      {payingCode === code ? 'Đang tạo mã...' : 'Thanh toán PayOS ngay'}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
