'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminApi, extractErrorMessage } from '@/lib/api';
import { formatVND, resolveImageUrl, type Order, type Product } from '@/lib/types';
import { useStore } from '@/components/StoreProvider';

type AdminTab = 'overview' | 'products' | 'orders' | 'insights';

interface StatsPayload {
  totalRevenue?: number;
  grossOrderRevenue?: number;
  totalOrders?: number;
  pendingOrders?: number;
  totalProducts?: number;
  totalUsers?: number;
  summary?: {
    totalRevenue?: number;
    totalOrders?: number;
    pendingOrders?: number;
    totalProducts?: number;
  };
}

interface InsightsPayload {
  summary?: {
    totalClicks?: number;
    trackedProducts?: number;
    activeCustomers?: number;
    hotLeadsCount?: number;
  };
  topProducts?: Array<{
    productId: number;
    sku: string;
    name: string;
    totalClicks: number;
    soldQty?: number;
    conversionRate?: number;
    stock?: number;
  }>;
  customers?: Array<{
    userId: number;
    fullName: string;
    email: string;
    totalClicks: number;
    orderCount?: number;
    segment?: string;
    top_clicked_models?: Array<{ sku: string; name: string; clicks: number }>;
  }>;
}

export default function AdminPortalPage() {
  const { adminUser, adminToken, adminPinVerified, setAdminSession, logoutAdmin, pushToast } = useStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [loadingTab, setLoadingTab] = useState(false);

  const [stats, setStats] = useState<StatsPayload | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [productSearch, setProductSearch] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderStatusFilter, setOrderStatusFilter] = useState('');
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, string>>({});
  const [insights, setInsights] = useState<InsightsPayload | null>(null);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    try {
      const res = await adminApi.login(email.trim(), password);
      if (String(res.user?.role || '').toLowerCase() !== 'admin') {
        pushToast('Tài khoản này không có quyền Quản trị (Admin)!', 'error');
        return;
      }
      setAdminSession(res.token, res.user, false);
      pushToast('Đăng nhập thành công! Vui lòng nhập mã PIN 6 số để mở khóa.', 'info');
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Đăng nhập Admin thất bại'), 'error');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleVerifyPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(pin.trim())) {
      pushToast('Mã PIN phải gồm đúng 6 chữ số', 'error');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await adminApi.verifyPin(pin.trim());
      setAdminSession(res.token, res.user, true);
      setPin('');
      pushToast('Xác thực PIN 6 số thành công!', 'success');
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Mã PIN không chính xác'), 'error');
    } finally {
      setAuthLoading(false);
    }
  };

  const loadTabData = useCallback(
    async (targetTab: AdminTab) => {
      if (!adminToken || !adminPinVerified) return;
      setLoadingTab(true);
      try {
        if (targetTab === 'overview') {
          const s = await adminApi.getStats();
          setStats(s || {});
        } else if (targetTab === 'products') {
          const r = await adminApi.getProducts({ search: productSearch.trim() || undefined, limit: 40 });
          setProducts(r.items || []);
        } else if (targetTab === 'orders') {
          const r = await adminApi.getOrders({
            status: orderStatusFilter || undefined,
            limit: 40,
          });
          setOrders(r.items || []);
        } else if (targetTab === 'insights') {
          const r = await adminApi.getUserInsights();
          setInsights(r || {});
        }
      } catch (err) {
        pushToast(extractErrorMessage(err, 'Không tải được dữ liệu quản trị'), 'error');
      } finally {
        setLoadingTab(false);
      }
    },
    [adminToken, adminPinVerified, productSearch, orderStatusFilter, pushToast]
  );

  useEffect(() => {
    loadTabData(tab);
  }, [tab, loadTabData]);

  const handleQuickStock = async (p: Product, patch: { deltaBox?: number; deltaCard?: number; isActive?: boolean }) => {
    const pid = Number(p.id || p.productId);
    try {
      const updated = await adminApi.quickStock(pid, patch);
      setProducts((prev) =>
        prev.map((item) =>
          Number(item.id || item.productId) === pid
            ? {
                ...item,
                stockBox: updated.stockBox,
                stockCard: updated.stockCard,
                stock: updated.stock,
                status: updated.status ?? item.status,
                isActive: updated.isActive ?? item.isActive,
              }
            : item
        )
      );
      pushToast(`Đã cập nhật tồn kho #${p.sku}`, 'success');
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Cập nhật tồn kho thất bại'), 'error');
    }
  };

  const handleUpdateOrder = async (o: Order, nextStatus: string) => {
    const oid = o.orderId || o.id || o.orderCode || o.code || '';
    const key = String(oid);
    const tracking = trackingDrafts[key]?.trim() || o.trackingCode || undefined;
    try {
      await adminApi.updateOrderStatus(oid, nextStatus, nextStatus === 'SHIPPING' ? tracking : undefined);
      pushToast(`Đã chuyển đơn #${o.orderCode || o.code} → ${nextStatus}`, 'success');
      loadTabData('orders');
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Cập nhật đơn hàng thất bại'), 'error');
    }
  };

  // GATE 1: Admin Login
  if (!adminToken || !adminUser) {
    return (
      <div className="container">
        <div className="panel" style={{ maxWidth: 460, margin: '0 auto' }}>
          <span className="badge badge-danger">RBAC + PIN 6 SỐ • ADMIN PORTAL</span>
          <h2 style={{ margin: '10px 0 6px' }}>Đăng nhập Quản trị (Next.js)</h2>
          <p style={{ marginTop: 0, fontSize: '0.88rem', color: 'var(--muted)' }}>
            Cổng quản trị sử dụng JWT 2 lớp (Email/Mật khẩu + PIN 6 số) kết nối Express API <code>/api/admin/*</code>.
          </p>
          <form onSubmit={handleAdminLogin}>
            <div className="field">
              <label>Email Quản trị *</label>
              <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="field">
              <label>Mật khẩu *</label>
              <input className="input" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={authLoading}>
              {authLoading ? 'Đang kiểm tra...' : 'Tiếp tục bước xác thực PIN →'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // GATE 2: 6-Digit PIN Verification
  if (!adminPinVerified) {
    return (
      <div className="container">
        <div className="panel" style={{ maxWidth: 440, margin: '0 auto' }}>
          <span className="badge badge-warn">BẢO MẬT LỚP 2 • XÁC THỰC PIN</span>
          <h2 style={{ margin: '10px 0 6px' }}>Nhập mã PIN 6 số</h2>
          <p style={{ marginTop: 0, fontSize: '0.88rem', color: 'var(--muted)' }}>
            Đang đăng nhập: <strong>{adminUser.fullName}</strong> ({adminUser.email}). Sai quá 5 lần sẽ tự khóa 15 phút.
          </p>
          <form onSubmit={handleVerifyPin}>
            <div className="field">
              <label>Mã PIN 6 chữ số *</label>
              <input
                className="input"
                type="password"
                inputMode="numeric"
                maxLength={6}
                pattern="\d{6}"
                placeholder="••••••"
                required
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                style={{ letterSpacing: '0.35em', fontSize: '1.25rem', textAlign: 'center' }}
              />
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={authLoading}>
                {authLoading ? 'Đang xác thực...' : 'Mở khóa Dashboard'}
              </button>
              <button type="button" className="btn btn-outline" onClick={logoutAdmin}>
                Thoát
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  const revValue = stats?.totalRevenue ?? stats?.summary?.totalRevenue ?? 0;
  const totalOrdValue = stats?.totalOrders ?? stats?.summary?.totalOrders ?? 0;
  const pendingOrdValue = stats?.pendingOrders ?? stats?.summary?.pendingOrders ?? 0;
  const totalProdValue = stats?.totalProducts ?? stats?.summary?.totalProducts ?? products.length;

  return (
    <div className="container">
      <div className="section-head">
        <div>
          <h2 style={{ margin: 0 }}>🛡️ Next.js Admin Portal — MINI GT Biên Hòa</h2>
          <small style={{ color: 'var(--muted)' }}>
            {adminUser.fullName} ({adminUser.email}) • PIN Verified ✓
          </small>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => loadTabData(tab)}>
            ↻ Làm mới
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={logoutAdmin}>
            Đăng xuất Admin
          </button>
        </div>
      </div>

      <div className="chip-row">
        {(
          [
            ['overview', '📊 Tổng quan'],
            ['products', '🚗 Kho & Quick-Stock'],
            ['orders', '📦 Đơn hàng & SPX'],
            ['insights', '📈 Phân tích quan tâm'],
          ] as Array<[AdminTab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`chip-btn ${tab === key ? 'active' : ''}`}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {loadingTab && (
        <div className="panel" style={{ marginBottom: 16, textAlign: 'center', color: 'var(--muted)' }}>
          Đang đồng bộ dữ liệu từ Express API...
        </div>
      )}

      {tab === 'overview' && (
        <>
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-label">Doanh thu ghi nhận</div>
              <div className="kpi-value" style={{ color: 'var(--accent)' }}>{formatVND(revValue)}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Tổng số đơn hàng</div>
              <div className="kpi-value">{totalOrdValue}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Đơn chờ xử lý</div>
              <div className="kpi-value" style={{ color: 'var(--warn)' }}>{pendingOrdValue}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Mẫu xe đang quản lý</div>
              <div className="kpi-value">{totalProdValue}</div>
            </div>
          </div>

          <div className="panel">
            <h3 style={{ marginTop: 0 }}>Liên kết nhanh cho Demo / Chấm thi Backend</h3>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <a href="/api-docs" target="_blank" rel="noreferrer" className="btn btn-primary btn-sm">
                📘 Mở Swagger OpenAPI Docs ↗
              </a>
              <a href="/api/health" target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">
                🩺 Kiểm tra /api/health ↗
              </a>
            </div>
          </div>
        </>
      )}

      {tab === 'products' && (
        <div className="panel">
          <div className="filter-bar">
            <input
              className="input filter-search"
              placeholder="Tìm theo mã SKU hoặc tên xe..."
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
            />
            <button type="button" className="btn btn-primary btn-sm" onClick={() => loadTabData('products')}>
              Tìm kiếm
            </button>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Xe</th>
                  <th>Giá Box / Card</th>
                  <th>Tồn Box</th>
                  <th>Tồn Card</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => {
                  const pid = Number(p.id || p.productId);
                  return (
                    <tr key={pid}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={resolveImageUrl(p.imageUrl)}
                            alt={p.name}
                            style={{ width: 46, height: 36, objectFit: 'contain', borderRadius: 6 }}
                          />
                          <div>
                            <strong style={{ color: 'var(--accent)', fontSize: '0.78rem' }}>#{p.sku}</strong>
                            <div style={{ fontWeight: 600 }}>{p.name}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div>Box: {formatVND(p.priceBox || p.price)}</div>
                        {Number(p.priceCard || 0) > 0 && (
                          <small style={{ color: 'var(--muted)' }}>Card: {formatVND(p.priceCard)}</small>
                        )}
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <button type="button" className="btn-icon" onClick={() => handleQuickStock(p, { deltaBox: -1 })}>
                            −
                          </button>
                          <strong>{p.stockBox ?? 0}</strong>
                          <button type="button" className="btn-icon" onClick={() => handleQuickStock(p, { deltaBox: 1 })}>
                            +
                          </button>
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <button type="button" className="btn-icon" onClick={() => handleQuickStock(p, { deltaCard: -1 })}>
                            −
                          </button>
                          <strong>{p.stockCard ?? 0}</strong>
                          <button type="button" className="btn-icon" onClick={() => handleQuickStock(p, { deltaCard: 1 })}>
                            +
                          </button>
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${p.status === 'pre_order' ? 'badge-warn' : Number(p.stock) > 0 ? 'badge-success' : 'badge-muted'}`}>
                          {p.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="panel">
          <div className="filter-bar">
            <select
              className="select"
              style={{ width: 'auto', minWidth: 200 }}
              value={orderStatusFilter}
              onChange={(e) => setOrderStatusFilter(e.target.value)}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="PENDING">PENDING</option>
              <option value="CONFIRMED">CONFIRMED</option>
              <option value="PREPARING">PREPARING</option>
              <option value="SHIPPING">SHIPPING</option>
              <option value="DELIVERED">DELIVERED</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Mã đơn</th>
                  <th>Khách hàng</th>
                  <th>Tổng tiền</th>
                  <th>Trạng thái</th>
                  <th>Mã SPX & Cập nhật</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => {
                  const oid = String(o.orderId || o.id || o.orderCode || o.code);
                  const code = o.orderCode || o.code || oid;
                  const done = o.status === 'DELIVERED' || o.status === 'CANCELLED';
                  return (
                    <tr key={oid}>
                      <td>
                        <strong>#{code}</strong>
                        <div style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>
                          {o.shippingMethod === 'PICKUP' ? '🏪 Showroom' : '🚚 SPX'}
                        </div>
                      </td>
                      <td>
                        <div>{o.fullName || o.customer?.fullName || '—'}</div>
                        <small style={{ color: 'var(--muted)' }}>{o.phone || o.customer?.phone || ''}</small>
                      </td>
                      <td>
                        <strong>{formatVND(o.total)}</strong>
                        <div style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>{o.paymentStatus}</div>
                      </td>
                      <td>
                        <span className="badge badge-info">{o.status}</span>
                      </td>
                      <td>
                        {done ? (
                          <span style={{ color: 'var(--muted)', fontSize: '0.82rem' }}>
                            {o.trackingCode || 'Đã đóng đơn'}
                          </span>
                        ) : (
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                            <input
                              className="input"
                              style={{ width: 140, padding: '6px 8px', fontSize: '0.8rem' }}
                              placeholder="Mã SPX..."
                              value={trackingDrafts[oid] ?? o.trackingCode ?? ''}
                              onChange={(e) => setTrackingDrafts((prev) => ({ ...prev, [oid]: e.target.value }))}
                            />
                            <button type="button" className="btn btn-outline btn-sm" onClick={() => handleUpdateOrder(o, 'CONFIRMED')}>
                              Duyệt
                            </button>
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => handleUpdateOrder(o, 'SHIPPING')}>
                              Giao SPX
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'insights' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-label">Tổng lượt click xe</div>
              <div className="kpi-value">{insights?.summary?.totalClicks ?? 0}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Mẫu được quan tâm</div>
              <div className="kpi-value">{insights?.summary?.trackedProducts ?? 0}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Khách tương tác</div>
              <div className="kpi-value">{insights?.summary?.activeCustomers ?? 0}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Hot Leads tiềm năng</div>
              <div className="kpi-value" style={{ color: 'var(--accent)' }}>
                {insights?.summary?.hotLeadsCount ?? 0}
              </div>
            </div>
          </div>

          <div className="panel">
            <h3 style={{ marginTop: 0 }}>Top mẫu xe được click nhiều nhất</h3>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Tên mẫu xe</th>
                    <th>Lượt click</th>
                    <th>Đã bán</th>
                    <th>CVR%</th>
                  </tr>
                </thead>
                <tbody>
                  {(insights?.topProducts || []).map((item) => (
                    <tr key={item.productId || item.sku}>
                      <td><strong>#{item.sku}</strong></td>
                      <td>{item.name}</td>
                      <td>{item.totalClicks}</td>
                      <td>{item.soldQty ?? 0}</td>
                      <td>{Number(item.conversionRate || 0).toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
