'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { adminApi, extractErrorMessage } from '@/lib/api';
import { formatVND, resolveImageUrl, type HeroBannersConfig, type Order, type Product, type StoreSettings } from '@/lib/types';
import { useStore } from '@/components/StoreProvider';
import AdminChatPanel from '@/components/AdminChatPanel';

type AdminTab =
  | 'overview'
  | 'orders'
  | 'products'
  | 'users'
  | 'coupons'
  | 'chat'
  | 'newsletter'
  | 'ads'
  | 'settings'
  | 'audit'
  | 'insights'
  | 'about';

const TAB_TITLES: Record<AdminTab, string> = {
  overview: 'Tổng Quan Hệ Thống & Chỉ Số Vận Hành',
  orders: 'Quản Lý Đơn Hàng & Vận Đơn SPX',
  products: 'Quản Lý Sản Phẩm & Kho Hàng',
  users: 'Quản Lý Tài Khoản & Phân Quyền',
  coupons: 'Quản Lý Mã Giảm Giá & Voucher VIP',
  chat: 'Hỗ Trợ Khách Hàng & AI Chatbot',
  newsletter: 'Bản Tin & Khách Hàng Tiềm Năng',
  ads: 'Quản Lý Quảng Cáo Popup Storefront',
  settings: 'Cài Đặt Cửa Hàng & Hero Banner CMS',
  audit: 'Nhật Ký Hoạt Động Quản Trị (Hộp Đen)',
  insights: 'Phân Tích Quan Tâm & Hành Vi Khách Hàng',
  about: 'Giới Thiệu Đề Tài & Nhóm Tác Giả',
};

const ORDER_STATUS_META: Record<string, { label: string; cls: string }> = {
  PENDING: { label: 'Chờ duyệt', cls: 'st-pending' },
  CONFIRMED: { label: 'Đã xác nhận', cls: 'st-confirmed' },
  PREPARING: { label: 'Đang đóng gói', cls: 'st-preparing' },
  SHIPPING: { label: 'Đang giao SPX', cls: 'st-shipping' },
  DELIVERED: { label: 'Hoàn tất', cls: 'st-delivered' },
  CANCELLED: { label: 'Đã hủy', cls: 'st-cancelled' },
};

const PAY_STATUS_META: Record<string, { label: string; cls: string }> = {
  PAID: { label: 'PAID • Đủ 100%', cls: 'pay-paid' },
  PARTIALLY_PAID: { label: 'ĐÃ CỌC 30%', cls: 'pay-partial' },
  UNPAID: { label: 'CHƯA TT', cls: 'pay-unpaid' },
  REFUND_PENDING: { label: 'CHỜ HOÀN', cls: 'pay-partial' },
  REFUNDED: { label: 'ĐÃ HOÀN', cls: 'pay-unpaid' },
};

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
  summary: string;
  created_at?: string;
}

interface InsightsPayload {
  summary?: {
    total_clicks?: number;
    viewed_products?: number;
    engaged_accounts?: number;
    hot_leads_count?: number;
  };
  top_products?: Array<{
    product_id: number;
    sku: string;
    name: string;
    total_clicks: number;
    sold_count?: number;
    conversion_rate?: number;
  }>;
}

interface SubscriberRow {
  SubscriberId?: number;
  Email: string;
  Topics?: string[];
  LastWave?: string;
  MailStatus?: string;
  CreatedAt?: string;
}

interface AdRow {
  id?: number;
  adId?: number;
  title?: string;
  subtitle?: string;
  imageUrl?: string;
  image_url?: string;
  linkUrl?: string;
  link_url?: string;
  isActive?: boolean;
  is_active?: boolean;
}

export default function AdminPortalPage() {
  const { adminUser, adminToken, adminPinVerified, setAdminSession, logoutAdmin, theme, toggleTheme, pushToast } = useStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loadingTab, setLoadingTab] = useState(false);

  const [notifOpen, setNotifOpen] = useState(false);
  const [adminNotifs, setAdminNotifs] = useState<Array<{ id: number; title: string; message: string; isRead: boolean }>>([]);
  const [adminUnread, setAdminUnread] = useState(0);

  const [stats, setStats] = useState<StatsPayload | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [productSearch, setProductSearch] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderCounts, setOrderCounts] = useState<Record<string, number>>({});
  const [orderStatusFilter, setOrderStatusFilter] = useState('');
  const [orderSearch, setOrderSearch] = useState('');
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, string>>({});

  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [selectedUserOrders, setSelectedUserOrders] = useState<{ user: AdminUserRow; orders: Order[] } | null>(null);
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [vipCounts, setVipCounts] = useState<Record<string, number>>({});
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [insights, setInsights] = useState<InsightsPayload | null>(null);
  const [subscribers, setSubscribers] = useState<SubscriberRow[]>([]);
  const [ads, setAds] = useState<AdRow[]>([]);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>({});
  const [heroCfg, setHeroCfg] = useState<HeroBannersConfig>({ autoplay_seconds: 6, slides: [] });
  const [savingSettings, setSavingSettings] = useState(false);

  // Form tạo Voucher nhanh ngay trong tab coupons
  const [newCouponOpen, setNewCouponOpen] = useState(false);
  const [newCode, setNewCode] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newType, setNewType] = useState<'fixed' | 'percent'>('fixed');
  const [newVal, setNewVal] = useState('30000');
  const [newMin, setNewMin] = useState('200000');
  const [newLimit, setNewLimit] = useState('100');
  const [creatingCoupon, setCreatingCoupon] = useState(false);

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

  const loadNotifications = useCallback(async () => {
    if (!adminToken || !adminPinVerified) return;
    try {
      const r = await adminApi.getNotifications(25);
      setAdminUnread(r.unreadCount);
      setAdminNotifs(
        r.items.map((n) => ({
          id: n.id,
          title: n.title,
          message: n.message,
          isRead: Boolean(n.isRead ?? n.is_read),
        }))
      );
    } catch {
      // Handled by 401 interceptor if expired
    }
  }, [adminToken, adminPinVerified]);

  const loadTabData = useCallback(
    async (targetTab: AdminTab) => {
      if (!adminToken || !adminPinVerified) return;
      if (targetTab === 'chat' || targetTab === 'about') return;
      setLoadingTab(true);
      try {
        if (targetTab === 'overview') {
          setStats((await adminApi.getStats()) || {});
        } else if (targetTab === 'products') {
          const r = await adminApi.getProducts({ search: productSearch.trim() || undefined, limit: 50 });
          setProducts(r.items || []);
        } else if (targetTab === 'orders') {
          const r = await adminApi.getOrders({
            status: orderStatusFilter || undefined,
            search: orderSearch.trim() || undefined,
            limit: 50,
          });
          setOrders(r.items || []);
          if (r.counts) setOrderCounts(r.counts);
        } else if (targetTab === 'users') {
          setUsers(await adminApi.getUsers());
        } else if (targetTab === 'coupons') {
          const r = await adminApi.getCoupons();
          setCoupons(r.items || []);
          setVipCounts(r.vipTierCounts || {});
        } else if (targetTab === 'audit') {
          setAuditLogs(await adminApi.getAuditLogs({ limit: 40 }));
        } else if (targetTab === 'insights') {
          setInsights((await adminApi.getUserInsights()) || {});
        } else if (targetTab === 'newsletter') {
          const r = await adminApi.getSubscribers();
          setSubscribers(r.items || []);
        } else if (targetTab === 'ads') {
          setAds(await adminApi.getAds());
        } else if (targetTab === 'settings') {
          const [sRes, aRes] = await Promise.allSettled([adminApi.getSettings(), adminApi.getAppearance()]);
          if (sRes.status === 'fulfilled' && sRes.value) setStoreSettings(sRes.value);
          if (aRes.status === 'fulfilled' && aRes.value?.hero_banners_config) {
            setHeroCfg(aRes.value.hero_banners_config);
          }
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
    [adminToken, adminPinVerified, productSearch, orderStatusFilter, orderSearch, pushToast]
  );

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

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

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCode.trim()) return;
    setCreatingCoupon(true);
    try {
      await adminApi.createCoupon({
        code: newCode.trim().toUpperCase(),
        description: newDesc.trim() || undefined,
        discountType: newType,
        discountValue: Number(newVal || 0),
        minOrderValue: Number(newMin || 0),
        usageLimit: Number(newLimit || 100),
        isActive: true,
      });
      pushToast(`Đã tạo mã giảm giá ${newCode.trim().toUpperCase()}!`, 'success');
      setNewCode('');
      setNewDesc('');
      setNewCouponOpen(false);
      loadTabData('coupons');
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Tạo voucher thất bại'), 'error');
    } finally {
      setCreatingCoupon(false);
    }
  };

  const handleToggleAd = async (a: AdRow) => {
    const id = Number(a.id || a.adId || 0);
    if (!id) return;
    const nextActive = !Boolean(a.isActive ?? a.is_active);
    try {
      await adminApi.updateAd(id, { is_active: nextActive, isActive: nextActive });
      setAds((prev) =>
        prev.map((it) =>
          Number(it.id || it.adId) === id ? { ...it, isActive: nextActive, is_active: nextActive } : it
        )
      );
      pushToast(`Đã ${nextActive ? 'bật' : 'tạm tắt'} quảng cáo "${a.title || `#${id}`}"`, 'success');
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Không cập nhật được quảng cáo'), 'error');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await adminApi.updateSettings({
        store_name: storeSettings.store_name,
        store_hotline: storeSettings.store_hotline,
        store_email: storeSettings.store_email,
        store_address: storeSettings.store_address,
        announcement: storeSettings.announcement,
        shipping_fee: Number(storeSettings.shipping_fee ?? 30000),
        free_shipping_threshold: Number(storeSettings.free_shipping_threshold ?? 1000000),
      });
      pushToast('Đã lưu cài đặt cửa hàng lên Supabase PostgreSQL!', 'success');
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Cập nhật cài đặt thất bại (cần quyền Super Admin)'), 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveHeroCms = async () => {
    setSavingSettings(true);
    try {
      await adminApi.updateAppearance({ hero_banners_config: heroCfg });
      pushToast('Đã cập nhật cấu hình Hero Banner CMS!', 'success');
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Không lưu được cấu hình Hero Banner'), 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  // AUTH GATE 1: Login
  if (!adminToken || !adminUser) {
    return (
      <div className="admin-auth-screen">
        <div className="panel admin-auth-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/image/logo-minigt.webp" alt="MINI GT" style={{ height: 34 }} />
            <span className="admin-logo-pill">ADMIN</span>
          </div>
          <h2 style={{ margin: '0 0 6px' }}>Cổng Quản Trị MINI GT Biên Hòa</h2>
          <p style={{ marginTop: 0, fontSize: '0.86rem', color: 'var(--muted)' }}>
            Đăng nhập JWT 2 lớp (Email/Mật khẩu + Mã PIN 6 số) kết nối Express API <code>/api/admin/*</code>.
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
          <div style={{ marginTop: 14, textAlign: 'center' }}>
            <Link href="/" style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
              ← Quay lại Cửa hàng Storefront
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // AUTH GATE 2: 6-Digit PIN
  if (!adminPinVerified) {
    return (
      <div className="admin-auth-screen">
        <div className="panel admin-auth-card">
          <span className="badge badge-warn">BẢO MẬT LỚP 2 • XÁC THỰC PIN 6 SỐ</span>
          <h2 style={{ margin: '10px 0 6px' }}>Nhập mã PIN quản trị</h2>
          <p style={{ marginTop: 0, fontSize: '0.86rem', color: 'var(--muted)' }}>
            Tài khoản: <strong>{adminUser.fullName}</strong> ({adminUser.email}). Nhập sai quá 5 lần sẽ tự khóa 15 phút.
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
                style={{ letterSpacing: '0.38em', fontSize: '1.35rem', textAlign: 'center', fontWeight: 800 }}
              />
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={authLoading}>
                {authLoading ? 'Đang xác thực...' : 'Mở khóa Admin Portal'}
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

  const navGroups: Array<{
    group: string;
    items: Array<{ id: AdminTab; label: string; icon: string; badge?: string }>;
  }> = [
    {
      group: 'VẬN HÀNH',
      items: [
        { id: 'overview', label: 'Tổng quan hệ thống', icon: 'fa-chart-pie' },
        { id: 'orders', label: 'Đơn hàng & SPX', icon: 'fa-box-open' },
        { id: 'products', label: 'Sản phẩm & Kho hàng', icon: 'fa-car-side' },
      ],
    },
    {
      group: 'KHÁCH HÀNG & ƯU ĐÃI',
      items: [
        { id: 'users', label: 'Tài khoản & Phân quyền', icon: 'fa-users-gear' },
        { id: 'coupons', label: 'Mã giảm giá & Voucher', icon: 'fa-ticket', badge: 'VIP' },
        { id: 'chat', label: 'Hỗ trợ & AI Chat', icon: 'fa-headset' },
        { id: 'newsletter', label: 'Đăng ký Bản tin', icon: 'fa-envelope-open-text' },
      ],
    },
    {
      group: 'CỬA HÀNG',
      items: [
        { id: 'ads', label: 'Quảng cáo Popup', icon: 'fa-rectangle-ad' },
        { id: 'settings', label: 'Cài đặt cửa hàng', icon: 'fa-sliders' },
      ],
    },
    {
      group: 'QUẢN TRỊ',
      items: [
        { id: 'audit', label: 'Nhật ký hoạt động', icon: 'fa-shield-halved' },
        { id: 'insights', label: 'Phân tích quan tâm', icon: 'fa-chart-column' },
        { id: 'about', label: 'Giới thiệu Đề tài & Tác giả', icon: 'fa-graduation-cap' },
      ],
    },
  ];

  const selectTab = (next: AdminTab) => {
    setTab(next);
    setSidebarOpen(false);
  };

  return (
    <div className="admin-shell">
      {/* Dark Navy SaaS Sidebar (Matches HTML Admin) */}
      <aside className={`admin-sidebar ${sidebarOpen ? 'is-open' : ''}`}>
        <div className="admin-sb-brand">
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/image/logo-minigt.webp" alt="MINI GT" style={{ height: 28 }} />
            <span className="admin-logo-pill">ADMIN</span>
          </div>
          <button type="button" className="admin-sb-close" onClick={() => setSidebarOpen(false)} aria-label="Đóng menu">
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <nav className="admin-sb-nav" aria-label="Menu quản trị">
          {navGroups.map((g) => (
            <div key={g.group} className="admin-sb-group">
              <div className="admin-sb-group-title">{g.group}</div>
              {g.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`admin-sb-item ${tab === item.id ? 'active' : ''}`}
                  onClick={() => selectTab(item.id)}
                >
                  <i className={`fa-solid ${item.icon}`} />
                  <span>{item.label}</span>
                  {item.badge && <span className="admin-sb-badge">{item.badge}</span>}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="admin-sb-footer">
          <div className="admin-sb-user">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/image/DoQuocThinh_anhthe.jpg" alt={adminUser.fullName} />
            <div style={{ minWidth: 0 }}>
              <div className="admin-sb-uname">{adminUser.fullName}</div>
              <div className="admin-sb-uemail">{adminUser.email}</div>
            </div>
          </div>
          <div className="admin-sb-foot-btns">
            <Link href="/" className="admin-foot-btn">
              <i className="fa-solid fa-store" /> Xem Store
            </Link>
            <button type="button" className="admin-foot-btn danger" onClick={logoutAdmin}>
              <i className="fa-solid fa-right-from-bracket" /> Đăng xuất
            </button>
          </div>
        </div>
      </aside>

      {sidebarOpen && <div className="admin-sb-backdrop" onClick={() => setSidebarOpen(false)} />}

      {/* Main Content Area */}
      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <button type="button" className="btn-icon admin-menu-btn" onClick={() => setSidebarOpen(true)} aria-label="Mở menu">
              <i className="fa-solid fa-bars" />
            </button>
            <h1>{TAB_TITLES[tab]}</h1>
          </div>

          <div className="admin-topbar-right">
            <button type="button" className="btn-icon" onClick={toggleTheme} title="Đổi giao diện Sáng/Tối">
              <i className={`fa-solid ${theme === 'dark' ? 'fa-sun' : 'fa-moon'}`} />
            </button>

            <span className="admin-cloud-pill">
              <span className="cloud-dot" /> Supabase Cloud (Online)
            </span>

            <div style={{ position: 'relative' }}>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setNotifOpen((v) => !v)}
                title="Thông báo quản trị"
                style={{ position: 'relative' }}
              >
                <i className="fa-regular fa-bell" />
                {adminUnread > 0 && <span className="bell-dot">{adminUnread > 99 ? '99+' : adminUnread}</span>}
              </button>
              {notifOpen && (
                <div className="notif-dropdown">
                  <div className="notif-head">
                    <strong>Thông báo Admin ({adminUnread})</strong>
                    {adminUnread > 0 && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={async () => {
                          await adminApi.markAllNotificationsRead().catch(() => {});
                          setAdminUnread(0);
                          setAdminNotifs((prev) => prev.map((x) => ({ ...x, isRead: true })));
                        }}
                      >
                        Đọc hết
                      </button>
                    )}
                  </div>
                  <div className="notif-list">
                    {adminNotifs.length === 0 ? (
                      <div className="notif-empty">Không có thông báo mới.</div>
                    ) : (
                      adminNotifs.map((n) => (
                        <div key={n.id} className={`notif-item ${n.isRead ? '' : 'unread'}`}>
                          <strong>{n.title}</strong>
                          <div>{n.message}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <span className="admin-topbar-name">{adminUser.fullName}</span>
          </div>
        </header>

        <div className="admin-content">
          {loadingTab && (
            <div className="panel" style={{ marginBottom: 16, textAlign: 'center', color: 'var(--muted)' }}>
              <i className="fa-solid fa-spinner fa-spin" /> Đang đồng bộ dữ liệu từ Supabase PostgreSQL...
            </div>
          )}

          {/* TAB 1: OVERVIEW */}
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
                <div className="section-head">
                  <h3 style={{ margin: 0 }}>Lối tắt vận hành &amp; Demo Chấm Thi Backend</h3>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => loadTabData('overview')}>
                    <i className="fa-solid fa-rotate" /> Làm mới
                  </button>
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => selectTab('chat')}>
                    <i className="fa-solid fa-headset" /> Mở Bộ máy Bé Bot AI &amp; Hộp thư
                  </button>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => selectTab('orders')}>
                    <i className="fa-solid fa-box-open" /> Duyệt đơn &amp; gắn mã SPX
                  </button>
                  <a href="/api-docs" target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">
                    <i className="fa-solid fa-book" /> Swagger OpenAPI 3.0 ↗
                  </a>
                  <a href="/api/health" target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">
                    <i className="fa-solid fa-heart-pulse" /> /api/health ↗
                  </a>
                </div>
              </div>
            </>
          )}

          {/* TAB 2: ORDERS & SPX */}
          {tab === 'orders' && (
            <div className="panel">
              <div className="chip-row" style={{ marginBottom: 14 }}>
                {(
                  [
                    ['', `Tất cả (${orderCounts.all ?? orders.length})`],
                    ['PENDING', `Chờ duyệt (${orderCounts.pending ?? 0})`],
                    ['CONFIRMED', `Đã xác nhận (${orderCounts.confirmed ?? 0})`],
                    ['PREPARING', `Đóng gói (${orderCounts.preparing ?? 0})`],
                    ['SHIPPING', `Đang giao (${orderCounts.shipping ?? 0})`],
                    ['DELIVERED', `Hoàn tất (${orderCounts.delivered ?? 0})`],
                    ['CANCELLED', `Đã hủy (${orderCounts.cancelled ?? 0})`],
                  ] as const
                ).map(([st, lbl]) => (
                  <button
                    key={st || 'all'}
                    type="button"
                    className={`chip-btn ${orderStatusFilter === st ? 'active' : ''}`}
                    onClick={() => setOrderStatusFilter(st)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <div className="filter-bar">
                <input
                  className="input filter-search"
                  placeholder="Tìm mã đơn MGT-..., tên khách hoặc SĐT..."
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                />
                <button type="button" className="btn btn-primary btn-sm" onClick={() => loadTabData('orders')}>
                  <i className="fa-solid fa-magnifying-glass" /> Lọc đơn
                </button>
              </div>

              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Mã đơn</th>
                      <th>Khách hàng</th>
                      <th>Tổng tiền &amp; Thanh toán</th>
                      <th>Trạng thái</th>
                      <th>Mã SPX &amp; Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((o) => {
                      const oid = String(o.orderId || o.id || o.orderCode || o.code);
                      const code = o.orderCode || o.code || oid;
                      const stKey = String(o.status || '').toUpperCase();
                      const payKey = String(o.paymentStatus || 'UNPAID').toUpperCase();
                      const stMeta = ORDER_STATUS_META[stKey] || { label: stKey, cls: 'st-pending' };
                      const payMeta = PAY_STATUS_META[payKey] || { label: payKey, cls: 'pay-unpaid' };
                      const done = stKey === 'DELIVERED' || stKey === 'CANCELLED';

                      return (
                        <tr key={oid}>
                          <td>
                            <strong>#{code}</strong>
                            <div style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>
                              {o.shippingMethod === 'PICKUP'
                                ? `🏪 Showroom${o.pickupDate ? ` (${o.pickupDate})` : ''}`
                                : '🚚 SPX Express'}
                            </div>
                          </td>
                          <td>
                            <div style={{ fontWeight: 600 }}>{o.fullName || o.customer?.fullName || '—'}</div>
                            <small style={{ color: 'var(--muted)' }}>{o.phone || o.customer?.phone || ''}</small>
                          </td>
                          <td>
                            <strong>{formatVND(o.total)}</strong>
                            <div><span className={`pay-pill ${payMeta.cls}`}>{payMeta.label}</span></div>
                          </td>
                          <td>
                            <span className={`order-st-pill ${stMeta.cls}`}>{stMeta.label}</span>
                          </td>
                          <td>
                            {done ? (
                              <span style={{ color: 'var(--muted)', fontSize: '0.82rem', fontWeight: 600 }}>
                                {o.trackingCode ? `📦 ${o.trackingCode}` : 'Đã đóng đơn'}
                              </span>
                            ) : (
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                                <input
                                  className="input"
                                  style={{ width: 145, padding: '6px 8px', fontSize: '0.8rem' }}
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
                                <button type="button" className="btn btn-outline btn-sm" onClick={() => handleUpdateOrder(o, 'DELIVERED')}>
                                  Hoàn tất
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

          {/* TAB 3: PRODUCTS & QUICK-STOCK */}
          {tab === 'products' && (
            <div className="panel">
              <div className="filter-bar">
                <input
                  className="input filter-search"
                  placeholder="Tìm theo mã SKU hoặc tên mô hình..."
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                />
                <button type="button" className="btn btn-primary btn-sm" onClick={() => loadTabData('products')}>
                  <i className="fa-solid fa-magnifying-glass" /> Tìm kiếm
                </button>
              </div>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Mô hình</th>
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
                                style={{ width: 48, height: 38, objectFit: 'contain', borderRadius: 6, background: 'var(--surface-alt)', padding: 2 }}
                              />
                              <div>
                                <strong style={{ color: 'var(--accent)', fontSize: '0.78rem' }}>#{p.sku}</strong>
                                <div style={{ fontWeight: 600 }}>{p.name}</div>
                              </div>
                            </div>
                          </td>
                          <td>
                            <div>Box: <strong>{formatVND(p.priceBox || p.price)}</strong></div>
                            {Number(p.priceCard || 0) > 0 && (
                              <small style={{ color: 'var(--muted)' }}>Card: {formatVND(p.priceCard)}</small>
                            )}
                          </td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <button type="button" className="btn-icon" onClick={() => handleQuickStock(p, { deltaBox: -1 })}>−</button>
                              <strong>{p.stockBox ?? 0}</strong>
                              <button type="button" className="btn-icon" onClick={() => handleQuickStock(p, { deltaBox: 1 })}>+</button>
                            </div>
                          </td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <button type="button" className="btn-icon" onClick={() => handleQuickStock(p, { deltaCard: -1 })}>−</button>
                              <strong>{p.stockCard ?? 0}</strong>
                              <button type="button" className="btn-icon" onClick={() => handleQuickStock(p, { deltaCard: 1 })}>+</button>
                            </div>
                          </td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              <span className={`badge ${p.status === 'pre_order' ? 'badge-warn' : Number(p.stock) > 0 ? 'badge-success' : 'badge-muted'}`}>
                                {p.status === 'pre_order' ? 'Pre-Order' : Number(p.stock) > 0 ? 'Có sẵn' : 'Hết hàng'}
                              </span>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                style={{ padding: '2px 7px', fontSize: '0.74rem' }}
                                title={p.isActive === false ? 'Đang ẩn — bấm để hiện' : 'Đang hiện — bấm để ẩn'}
                                onClick={async () => {
                                  const nextActive = p.isActive === false;
                                  await adminApi.quickStock(pid, { isActive: nextActive }).catch(() => {});
                                  setProducts((prev) =>
                                    prev.map((it) => (Number(it.id || it.productId) === pid ? { ...it, isActive: nextActive } : it))
                                  );
                                  pushToast(`Đã ${nextActive ? 'hiển thị' : 'ẩn'} mẫu #${p.sku}`, 'info');
                                }}
                              >
                                <i className={`fa-regular ${p.isActive === false ? 'fa-eye-slash' : 'fa-eye'}`} />
                              </button>
                              <Link
                                href={`/products/${pid}`}
                                target="_blank"
                                className="btn btn-ghost btn-sm"
                                style={{ padding: '2px 6px', fontSize: '0.74rem' }}
                                title="Mở trên Store"
                              >
                                ↗
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: USERS 360 */}
          {tab === 'users' && (
            <div className="panel">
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
                            <i className="fa-regular fa-eye" /> Xem đơn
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

          {/* TAB 5: COUPONS VIP */}
          {tab === 'coupons' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="kpi-grid">
                {[
                  [1, 'Hạng Đồng (VIP1)'],
                  [2, 'Hạng Bạc (VIP2)'],
                  [3, 'Hạng Vàng (VIP3)'],
                  [4, 'Bạch Kim (VIP4)'],
                  [5, 'Kim Cương (VIP5)'],
                ].map(([tier, label]) => (
                  <div key={tier} className="kpi-card">
                    <div className="kpi-label">{label}</div>
                    <div className="kpi-value">{vipCounts[String(tier)] ?? 0}</div>
                  </div>
                ))}
              </div>
              <div className="panel">
                <div className="section-head">
                  <h3 style={{ margin: 0 }}>Danh sách Mã giảm giá ({coupons.length})</h3>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => setNewCouponOpen((v) => !v)}>
                    <i className={`fa-solid ${newCouponOpen ? 'fa-xmark' : 'fa-plus'}`} />{' '}
                    {newCouponOpen ? 'Đóng form' : 'Tạo Voucher mới'}
                  </button>
                </div>

                {newCouponOpen && (
                  <form onSubmit={handleCreateCoupon} className="admin-inline-form">
                    <div className="field-grid">
                      <div className="field">
                        <label>Mã Code *</label>
                        <input
                          className="input"
                          required
                          placeholder="VD: MINIGT50K"
                          value={newCode}
                          onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                        />
                      </div>
                      <div className="field">
                        <label>Loại ưu đãi</label>
                        <select className="select" value={newType} onChange={(e) => setNewType(e.target.value as 'fixed' | 'percent')}>
                          <option value="fixed">Giảm tiền cố định (VNĐ)</option>
                          <option value="percent">Giảm theo phần trăm (%)</option>
                        </select>
                      </div>
                    </div>
                    <div className="field-grid">
                      <div className="field">
                        <label>Giá trị giảm *</label>
                        <input className="input" type="number" required min={1} value={newVal} onChange={(e) => setNewVal(e.target.value)} />
                      </div>
                      <div className="field">
                        <label>Đơn tối thiểu (VNĐ)</label>
                        <input className="input" type="number" min={0} value={newMin} onChange={(e) => setNewMin(e.target.value)} />
                      </div>
                    </div>
                    <div className="field-grid">
                      <div className="field">
                        <label>Mô tả ngắn</label>
                        <input className="input" placeholder="VD: Ưu đãi thành viên 1:64" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} />
                      </div>
                      <div className="field">
                        <label>Giới hạn lượt dùng</label>
                        <input className="input" type="number" min={1} value={newLimit} onChange={(e) => setNewLimit(e.target.value)} />
                      </div>
                    </div>
                    <button type="submit" className="btn btn-primary btn-sm" disabled={creatingCoupon}>
                      {creatingCoupon ? 'Đang tạo...' : 'Lưu Voucher mới'}
                    </button>
                  </form>
                )}

                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Mã giảm giá</th>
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

          {/* TAB 6: AI CHAT & 4-TIER QUOTA */}
          {tab === 'chat' && <AdminChatPanel onToast={pushToast} />}

          {/* TAB 7: NEWSLETTER SUBSCRIBERS */}
          {tab === 'newsletter' && (
            <div className="panel">
              <div className="section-head">
                <h3 style={{ margin: 0 }}>Danh sách Email đăng ký mở cọc ({subscribers.length})</h3>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => loadTabData('newsletter')}>
                  <i className="fa-solid fa-rotate" /> Làm mới
                </button>
              </div>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Email</th>
                      <th>Chủ đề quan tâm</th>
                      <th>Đợt gần nhất</th>
                      <th>Trạng thái mail</th>
                    </tr>
                  </thead>
                  <tbody>
                    {subscribers.map((s) => (
                      <tr key={s.SubscriberId || s.Email}>
                        <td><strong>{s.Email}</strong></td>
                        <td>
                          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                            {(s.Topics || ['preorder']).map((t) => (
                              <span key={t} className="badge badge-info">{t}</span>
                            ))}
                          </div>
                        </td>
                        <td style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>{s.LastWave || '—'}</td>
                        <td>
                          <span className={`badge ${s.MailStatus === 'sent' ? 'badge-success' : 'badge-warn'}`}>
                            {s.MailStatus || 'pending'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 8: POPUP ADS */}
          {tab === 'ads' && (
            <div className="panel">
              <div className="section-head">
                <h3 style={{ margin: 0 }}>Quảng cáo Popup đang đồng bộ Storefront ({ads.length})</h3>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => loadTabData('ads')}>
                  <i className="fa-solid fa-rotate" /> Làm mới
                </button>
              </div>
              <div className="product-grid">
                {ads.map((a) => {
                  const active = Boolean(a.isActive ?? a.is_active);
                  return (
                    <div key={a.id || a.adId || a.title} className="panel" style={{ padding: 14 }}>
                      {(a.imageUrl || a.image_url) && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={resolveImageUrl(a.imageUrl || a.image_url)}
                          alt={a.title || 'Popup Ad'}
                          style={{ width: '100%', height: 150, objectFit: 'cover', borderRadius: 10, marginBottom: 10 }}
                        />
                      )}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <strong>{a.title || 'Quảng cáo Popup'}</strong>
                        <button
                          type="button"
                          className={`btn btn-sm ${active ? 'btn-primary' : 'btn-outline'}`}
                          onClick={() => handleToggleAd(a)}
                        >
                          {active ? 'Đang bật' : 'Tạm tắt'}
                        </button>
                      </div>
                      {a.subtitle && <p style={{ fontSize: '0.82rem', color: 'var(--muted)', margin: '6px 0 0' }}>{a.subtitle}</p>}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 8B: STORE SETTINGS & HERO BANNER CMS */}
          {tab === 'settings' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <form onSubmit={handleSaveSettings} className="panel">
                <div className="section-head">
                  <h3 style={{ margin: 0 }}>Thông tin cửa hàng &amp; Vận chuyển</h3>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={savingSettings}>
                    <i className="fa-solid fa-floppy-disk" /> {savingSettings ? 'Đang lưu...' : 'Lưu cài đặt'}
                  </button>
                </div>
                <div className="field-grid">
                  <div className="field">
                    <label>Tên thương hiệu</label>
                    <input
                      className="input"
                      value={storeSettings.store_name || ''}
                      onChange={(e) => setStoreSettings((s) => ({ ...s, store_name: e.target.value }))}
                    />
                  </div>
                  <div className="field">
                    <label>Hotline / Zalo</label>
                    <input
                      className="input"
                      value={storeSettings.store_hotline || ''}
                      onChange={(e) => setStoreSettings((s) => ({ ...s, store_hotline: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="field-grid">
                  <div className="field">
                    <label>Email liên hệ</label>
                    <input
                      className="input"
                      value={storeSettings.store_email || ''}
                      onChange={(e) => setStoreSettings((s) => ({ ...s, store_email: e.target.value }))}
                    />
                  </div>
                  <div className="field">
                    <label>Địa chỉ Showroom Biên Hòa</label>
                    <input
                      className="input"
                      value={storeSettings.store_address || ''}
                      onChange={(e) => setStoreSettings((s) => ({ ...s, store_address: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="field">
                  <label>Dòng thông báo đầu trang (Announcement Bar)</label>
                  <input
                    className="input"
                    value={storeSettings.announcement || ''}
                    onChange={(e) => setStoreSettings((s) => ({ ...s, announcement: e.target.value }))}
                  />
                </div>
                <div className="field-grid">
                  <div className="field">
                    <label>Phí ship SPX mặc định (VNĐ)</label>
                    <input
                      className="input"
                      type="number"
                      value={storeSettings.shipping_fee ?? 30000}
                      onChange={(e) => setStoreSettings((s) => ({ ...s, shipping_fee: Number(e.target.value) }))}
                    />
                  </div>
                  <div className="field">
                    <label>Ngưỡng Free Ship SPX (VNĐ)</label>
                    <input
                      className="input"
                      type="number"
                      value={storeSettings.free_shipping_threshold ?? 1000000}
                      onChange={(e) => setStoreSettings((s) => ({ ...s, free_shipping_threshold: Number(e.target.value) }))}
                    />
                  </div>
                </div>
              </form>

              <div className="panel">
                <div className="section-head">
                  <div>
                    <h3 style={{ margin: 0 }}>Hero Banner Slider CMS ({heroCfg.slides?.length || 0} slides)</h3>
                    <small style={{ color: 'var(--muted)' }}>
                      Đồng bộ trực tiếp với cả 2 mặt tiền HTML (`projectnhom2.vercel.app`) và Next.js (`localhost:3000`)
                    </small>
                  </div>
                  <button type="button" className="btn btn-primary btn-sm" disabled={savingSettings} onClick={handleSaveHeroCms}>
                    <i className="fa-solid fa-floppy-disk" /> Lưu Hero CMS
                  </button>
                </div>

                <div className="field" style={{ maxWidth: 280 }}>
                  <label>Tự động chuyển slide sau (giây)</label>
                  <input
                    className="input"
                    type="number"
                    min={3}
                    max={20}
                    value={heroCfg.autoplay_seconds ?? 6}
                    onChange={(e) =>
                      setHeroCfg((prev) => ({
                        ...prev,
                        autoplay_seconds: Math.max(3, Math.min(20, Number(e.target.value || 6))),
                      }))
                    }
                  />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {(heroCfg.slides || []).map((sl, idx) => (
                    <div
                      key={sl.id || idx}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 12,
                        padding: 12,
                        borderRadius: 12,
                        background: 'var(--surface-alt)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <strong>
                          Slide #{idx + 1}: {sl.title || sl.name || sl.id}
                        </strong>
                        <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                          Loại: <code>{sl.type}</code> {sl.sku ? `• SKU: #${sl.sku}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        className={`btn btn-sm ${sl.enabled !== false ? 'btn-primary' : 'btn-outline'}`}
                        onClick={() =>
                          setHeroCfg((prev) => ({
                            ...prev,
                            slides: (prev.slides || []).map((item, i) =>
                              i === idx ? { ...item, enabled: item.enabled === false } : item
                            ),
                          }))
                        }
                      >
                        {sl.enabled !== false ? 'Đang bật' : 'Đã ẩn'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 9: AUDIT LOG */}
          {tab === 'audit' && (
            <div className="panel">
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

          {/* TAB 10: USER INSIGHTS */}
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

          {/* TAB 11: ABOUT PROJECT & AUTHORS */}
          {tab === 'about' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div className="panel" style={{ background: 'linear-gradient(135deg, #0b132b 0%, #1e293b 60%, #450a0a 100%)', color: '#fff' }}>
                <span className="hero-kicker">ĐỒ ÁN MÔN HỌC • TRƯỜNG ĐẠI HỌC LẠC HỒNG (LHU)</span>
                <h2 style={{ margin: '10px 0 8px' }}>XÂY DỰNG HỆ THỐNG THƯƠNG MẠI ĐIỆN TỬ &amp; ĐẶT CỌC MÔ HÌNH 1:64 — MINI GT STORE BIÊN HÒA</h2>
                <p style={{ margin: 0, color: '#cbd5e1', fontSize: '0.9rem' }}>
                  Kiến trúc Headless Full-Stack: Next.js 15 App Router + Express REST API phân tách domain + Supabase PostgreSQL + PayOS VietQR 24/7 + Bé Bot AI 4 tầng + JWT/PIN 6 số + 20/20 bài test tích hợp.
                </p>
              </div>
              <div className="field-grid">
                <div className="panel" style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/image/DoQuocThinh_anhthe.jpg"
                    alt="Đỗ Quốc Thịnh"
                    style={{ width: 84, height: 102, objectFit: 'cover', borderRadius: 12, border: '2px solid var(--accent)' }}
                  />
                  <div>
                    <span className="badge badge-danger">MSSV: 526000409</span>
                    <h3 style={{ margin: '6px 0 2px' }}>Đỗ Quốc Thịnh</h3>
                    <div style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
                      Trưởng nhóm • Full-Stack Developer &amp; System Architect (Node.js/PostgreSQL, PayOS, AI 4 tầng, Next.js)
                    </div>
                  </div>
                </div>
                <div className="panel" style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/image/anh_the_manh_chien.jpg"
                    alt="Ngô Hoàng Mạnh Chiến"
                    style={{ width: 84, height: 102, objectFit: 'cover', borderRadius: 12, border: '2px solid #7c3aed' }}
                  />
                  <div>
                    <span className="badge badge-info">MSSV: 526000364</span>
                    <h3 style={{ margin: '6px 0 2px' }}>Ngô Hoàng Mạnh Chiến</h3>
                    <div style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
                      Thành viên • Cố vấn Nghiệp vụ Đơn hàng, Chính sách VIP &amp; Kiểm thử UAT
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
