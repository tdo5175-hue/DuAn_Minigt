'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminApi, extractErrorMessage } from '@/lib/api';
import { formatVND, resolveImageUrl, type Order, type Product } from '@/lib/types';
import { useStore } from '@/components/StoreProvider';

type AdminTab = 'overview' | 'products' | 'orders' | 'users' | 'coupons' | 'audit' | 'insights';

interface StatsPayload {
  totalRevenue?: number;
  totalOrders?: number;
  pendingOrders?: number;
  totalProducts?: number;
  waiting_chats_count?: number;
  stats?: {
    totalRevenue?: number;
    grossOrderRevenue?: number;
    totalOrders?: number;
    pendingOrders?: number;
    totalProducts?: number;
    lowStockProducts?: number;
    totalCustomers?: number;
  };
  kpis?: {
    revenue?: { total?: number; rangeTotal?: number };
    orders?: { total?: number; pending?: number; delivered?: number };
    products?: { total?: number; lowStock?: number };
  };
  financial?: {
    total_collected_revenue?: number;
    gross_order_revenue?: number;
  };
}

interface AdminUserRow {
  userId: number;
  fullName: string;
  email: string;
  phone?: string;
  role: string;
  isSuperAdmin?: boolean;
  isActive?: boolean;
  totalOrders?: number;
  totalSpent?: number;
  loyaltyPoints?: number;
}

interface CouponRow {
  couponId?: number;
  id?: number;
  code: string;
  description?: string;
  discountType: string;
  discountValue: number;
  minOrderValue?: number;
  usedCount?: number;
  usageLimit?: number;
  isActive: boolean;
}

interface AuditLogRow {
  id: number;
  admin_email?: string;
  admin_name?: string;
  action: string;
  target_type?: string;
  target_id?: string;
  summary: string;
  created_at?: string;
}

interface InsightsPayload {
  summary?: {
    total_clicks?: number;
    viewed_products?: number;
    engaged_accounts?: number;
    hot_leads_count?: number;
    avg_conversion_pct?: number;
  };
  top_products?: Array<{
    product_id: number;
    sku: string;
    name: string;
    total_clicks: number;
    sold_count?: number;
    conversion_rate?: number;
    signal?: string;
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

  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [selectedUserOrders, setSelectedUserOrders] = useState<{ user: AdminUserRow; orders: Order[] } | null>(null);
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [vipCounts, setVipCounts] = useState<Record<string, number>>({});
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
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
          setStats((await adminApi.getStats()) || {});
        } else if (targetTab === 'products') {
          const r = await adminApi.getProducts({ search: productSearch.trim() || undefined, limit: 40 });
          setProducts(r.items || []);
        } else if (targetTab === 'orders') {
          const r = await adminApi.getOrders({ status: orderStatusFilter || undefined, limit: 40 });
          setOrders(r.items || []);
        } else if (targetTab === 'users') {
          setUsers(await adminApi.getUsers());
        } else if (targetTab === 'coupons') {
          const r = await adminApi.getCoupons();
          setCoupons(r.items || []);
          setVipCounts(r.vipTierCounts || {});
        } else if (targetTab === 'audit') {
          setAuditLogs(await adminApi.getAuditLogs({ limit: 35 }));
        } else if (targetTab === 'insights') {
          setInsights((await adminApi.getUserInsights()) || {});
        }
      } catch (err) {
        const status = (err as { response?: { status?: number } })?.response?.status;
        if (status !== 401) {
          pushToast(extractErrorMessage(err, 'Không tải được dữ liệu (hoặc cần quyền Super Admin)'), 'error');
        }
      } finally {
        setLoadingTab(false);
      }
    },
    [adminToken, adminPinVerified, productSearch, orderStatusFilter, pushToast]
  );

  useEffect(() => {
    loadTabData(tab);
  }, [tab, loadTabData]);

  const handleQuickStock = async (p: Product, patch: { deltaBox?: number; deltaCard?: number }) => {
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

  const handleInspectUser = async (u: AdminUserRow) => {
    try {
      const uOrders = await adminApi.getUserOrders(u.userId);
      setSelectedUserOrders({ user: u, orders: uOrders });
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Không tải được lịch sử đơn khách hàng'), 'error');
    }
  };

  const handleToggleCoupon = async (c: CouponRow) => {
    const cid = Number(c.couponId || c.id || 0);
    if (!cid) return;
    try {
      await adminApi.updateCouponActive(cid, {
        code: c.code,
        description: c.description,
        discountType: c.discountType,
        discountValue: c.discountValue,
        minOrderValue: c.minOrderValue,
        usageLimit: c.usageLimit,
        isActive: !c.isActive,
      });
      setCoupons((prev) =>
        prev.map((it) => (Number(it.couponId || it.id) === cid ? { ...it, isActive: !c.isActive } : it))
      );
      pushToast(`Đã ${!c.isActive ? 'bật' : 'tạm tắt'} mã ${c.code}`, 'success');
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Không đổi được trạng thái mã'), 'error');
    }
  };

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

  const revValue =
    stats?.stats?.totalRevenue ??
    stats?.kpis?.revenue?.total ??
    stats?.financial?.total_collected_revenue ??
    stats?.totalRevenue ??
    0;
  const totalOrdValue =
    stats?.stats?.totalOrders ?? stats?.kpis?.orders?.total ?? stats?.totalOrders ?? 0;
  const pendingOrdValue =
    stats?.stats?.pendingOrders ?? stats?.kpis?.orders?.pending ?? stats?.pendingOrders ?? 0;
  const totalProdValue =
    stats?.stats?.totalProducts ?? stats?.kpis?.products?.total ?? stats?.totalProducts ?? products.length;

  return (
    <div className="container">
      <div className="section-head">
        <div>
          <h2 style={{ margin: 0 }}>🛡️ Next.js Admin Portal — MINI GT Biên Hòa</h2>
          <small style={{ color: 'var(--muted)' }}>
            {adminUser.fullName} ({adminUser.email}) • PIN Verified ✓ {adminUser.isSuperAdmin ? '• Super Admin' : ''}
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
            ['users', '👥 Khách 360°'],
            ['coupons', '🎟️ Voucher VIP'],
            ['audit', '🛡️ Audit Log'],
            ['insights', '📈 Quan tâm'],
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
                  <th>Mã SPX &amp; Cập nhật</th>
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

      {tab === 'users' && (
        <div className="panel">
          <h3 style={{ marginTop: 0 }}>👥 Khách hàng &amp; Phân quyền (Super Admin • Cách ly UserId)</h3>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Hội viên</th>
                  <th>Vai trò</th>
                  <th>Đơn hàng</th>
                  <th>Tổng chi tiêu</th>
                  <th>Hồ sơ 360°</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.userId}>
                    <td>
                      <strong>{u.fullName}</strong>
                      <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                        {u.email} {u.phone ? `• ${u.phone}` : ''}
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${u.isSuperAdmin ? 'badge-danger' : u.role === 'admin' ? 'badge-warn' : 'badge-info'}`}>
                        {u.isSuperAdmin ? 'Super Admin' : u.role}
                      </span>
                    </td>
                    <td>{u.totalOrders ?? 0} đơn</td>
                    <td><strong>{formatVND(u.totalSpent ?? 0)}</strong></td>
                    <td>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => handleInspectUser(u)}>
                        Xem đơn
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {selectedUserOrders && (
            <div style={{ marginTop: 18, padding: 14, borderRadius: 12, background: 'var(--surface-alt)', border: '1px solid var(--border)' }}>
              <div className="section-head" style={{ marginBottom: 8 }}>
                <strong>Lịch sử đơn của {selectedUserOrders.user.fullName} ({selectedUserOrders.orders.length} đơn)</strong>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSelectedUserOrders(null)}>
                  Đóng ✕
                </button>
              </div>
              {selectedUserOrders.orders.length === 0 ? (
                <div style={{ color: 'var(--muted)', fontSize: '0.86rem' }}>Tài khoản này chưa có đơn hàng nào.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {selectedUserOrders.orders.map((o) => (
                    <div key={o.orderCode || o.code || o.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem' }}>
                      <span><strong>#{o.orderCode || o.code}</strong> • {o.status} ({o.paymentStatus})</span>
                      <strong>{formatVND(o.total)}</strong>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'coupons' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="kpi-grid">
            {[1, 2, 3, 4, 5].map((tier) => (
              <div key={tier} className="kpi-card">
                <div className="kpi-label">Hội viên VIP {tier}</div>
                <div className="kpi-value">{vipCounts[String(tier)] ?? 0}</div>
              </div>
            ))}
          </div>
          <div className="panel">
            <h3 style={{ marginTop: 0 }}>🎟️ Danh sách Mã giảm giá &amp; Voucher</h3>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Mã</th>
                    <th>Nội dung</th>
                    <th>Mức giảm</th>
                    <th>Lượt dùng</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {coupons.map((c) => (
                    <tr key={c.couponId || c.id || c.code}>
                      <td><strong style={{ color: 'var(--accent)' }}>{c.code}</strong></td>
                      <td>{c.description || '—'}</td>
                      <td>{c.discountType === 'percent' ? `-${c.discountValue}%` : `-${formatVND(c.discountValue)}`}</td>
                      <td>{c.usedCount ?? 0} / {c.usageLimit || '∞'}</td>
                      <td>
                        <button
                          type="button"
                          className={`btn btn-sm ${c.isActive ? 'btn-primary' : 'btn-outline'}`}
                          onClick={() => handleToggleCoupon(c)}
                        >
                          {c.isActive ? 'Đang bật' : 'Đang tắt'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="panel">
          <h3 style={{ marginTop: 0 }}>🛡️ Hộp Đen Nhật Ký Hoạt Động Quản Trị (Bất biến • Chỉ Super Admin)</h3>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Thời gian</th>
                  <th>Quản trị viên</th>
                  <th>Hành động</th>
                  <th>Chi tiết</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.8rem', color: 'var(--muted)' }}>
                      {log.created_at ? new Date(log.created_at).toLocaleString('vi-VN') : '—'}
                    </td>
                    <td>
                      <strong>{log.admin_name || 'Admin'}</strong>
                      <div style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>{log.admin_email}</div>
                    </td>
                    <td><span className="badge badge-info">{log.action}</span></td>
                    <td>{log.summary}</td>
                  </tr>
                ))}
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
              <div className="kpi-value">{insights?.summary?.total_clicks ?? 0}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Mẫu được quan tâm</div>
              <div className="kpi-value">{insights?.summary?.viewed_products ?? 0}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Tài khoản tương tác</div>
              <div className="kpi-value">{insights?.summary?.engaged_accounts ?? 0}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Hot Leads tiềm năng</div>
              <div className="kpi-value" style={{ color: 'var(--accent)' }}>
                {insights?.summary?.hot_leads_count ?? 0}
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
                  {(insights?.top_products || []).map((item) => (
                    <tr key={item.product_id || item.sku}>
                      <td><strong>#{item.sku}</strong></td>
                      <td>{item.name}</td>
                      <td>{item.total_clicks}</td>
                      <td>{item.sold_count ?? 0}</td>
                      <td>{Number(item.conversion_rate || 0).toFixed(1)}%</td>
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
