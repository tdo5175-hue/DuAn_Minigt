'use client';

import { useEffect, useState } from 'react';
import { extractErrorMessage, ordersApi } from '@/lib/api';
import { formatVND, type Order } from '@/lib/types';
import { useStore } from '@/components/StoreProvider';

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  PENDING: { label: 'Chờ xác nhận', cls: 'badge-warn' },
  CONFIRMED: { label: 'Đã xác nhận', cls: 'badge-info' },
  PREPARING: { label: 'Đang đóng gói', cls: 'badge-info' },
  SHIPPING: { label: 'Đang giao SPX', cls: 'badge-info' },
  DELIVERED: { label: 'Hoàn tất', cls: 'badge-success' },
  CANCELLED: { label: 'Đã hủy', cls: 'badge-danger' },
};

export default function OrdersPage() {
  const { user, pushToast } = useStore();
  const [query, setQuery] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);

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
      if (list.length === 0) pushToast('Không tìm thấy đơn hàng nào khớp mã/SĐT này', 'info');
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Tra cứu đơn thất bại'), 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container">
      <div className="panel" style={{ marginBottom: 20 }}>
        <h2 style={{ marginTop: 0 }}>📦 Tra cứu đơn hàng & Mã vận đơn SPX</h2>
        <p style={{ marginTop: 0, color: 'var(--muted)', fontSize: '0.9rem' }}>
          Nhập mã đơn (VD: <code>MGT-2026...</code>) hoặc số điện thoại đặt hàng để kiểm tra tiến độ cọc & giao hàng.
        </p>
        <form onSubmit={handleLookup} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input
            className="input"
            style={{ flex: '1 1 280px' }}
            placeholder="Nhập mã đơn MGT-... hoặc SĐT 09..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Đang tra cứu...' : 'Tra cứu ngay'}
          </button>
        </form>
      </div>

      {orders.length === 0 ? (
        <div className="panel" style={{ textAlign: 'center', color: 'var(--muted)' }}>
          {user
            ? 'Tài khoản của bạn chưa có đơn hàng nào hoặc hãy nhập mã đơn khác để tra cứu.'
            : 'Nhập mã đơn hàng hoặc đăng nhập tài khoản để xem toàn bộ lịch sử mua hàng.'}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {orders.map((o) => {
            const code = o.orderCode || o.code || `#${o.id || o.orderId}`;
            const st = STATUS_BADGE[String(o.status || '').toUpperCase()] || {
              label: o.status,
              cls: 'badge-muted',
            };
            return (
              <article key={code} className="panel">
                <div className="section-head" style={{ marginBottom: 10 }}>
                  <div>
                    <strong style={{ fontSize: '1.05rem', color: 'var(--accent)' }}>#{code}</strong>
                    <div style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
                      {o.createdAt ? new Date(o.createdAt).toLocaleString('vi-VN') : ''}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <span className={`badge ${st.cls}`}>{st.label}</span>
                    <span className="badge badge-muted">Thanh toán: {o.paymentStatus || 'UNPAID'}</span>
                  </div>
                </div>

                <div style={{ fontSize: '0.9rem', display: 'grid', gap: 4 }}>
                  <div>
                    Khách hàng: <strong>{o.fullName || o.customer?.fullName || '—'}</strong> •{' '}
                    {o.phone || o.customer?.phone || '—'}
                  </div>
                  <div>
                    Giao nhận:{' '}
                    <strong>
                      {String(o.shippingMethod || '').toUpperCase() === 'PICKUP'
                        ? `🏪 Nhận tại Showroom Biên Hòa${o.pickupDate ? ` (Hẹn: ${o.pickupDate})` : ''}`
                        : `🚚 SPX Express — ${o.address || o.customer?.address || ''}`}
                    </strong>
                  </div>
                  {o.trackingCode && (
                    <div>
                      Mã vận đơn SPX: <strong style={{ color: '#ea580c' }}>{o.trackingCode}</strong>
                    </div>
                  )}
                  <div>
                    Tổng đơn: <strong>{formatVND(o.total)}</strong>
                    {Number(o.depositAmount || 0) > 0 && ` • Đã cọc: ${formatVND(o.depositAmount)}`}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
