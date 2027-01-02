'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { notificationsApi, productsApi } from '@/lib/api';
import { formatVND, getEffectivePrices, resolveImageUrl, type Product } from '@/lib/types';
import { useStore } from './StoreProvider';

function BeBotMiniIcon() {
  return (
    <svg viewBox="0 0 72 72" width="30" height="30" fill="none" aria-hidden="true">
      <line x1="36" y1="15" x2="36" y2="7" stroke="#e10600" strokeWidth="3" strokeLinecap="round" />
      <path d="M36 9.5C36 9.5 31 6 31 3.5C31 1.8 32.5 1 34 1C35.1 1 36 1.8 36 2.5C36 1.8 36.9 1 38 1C39.5 1 41 1.8 41 3.5C41 6 36 9.5 36 9.5Z" fill="#ff2a5f" />
      <rect x="6" y="25" width="7" height="16" rx="3.5" fill="#e10600" />
      <rect x="59" y="25" width="7" height="16" rx="3.5" fill="#e10600" />
      <rect x="11" y="14" width="50" height="38" rx="18" fill="#ffffff" stroke="#fecdd3" strokeWidth="2.5" />
      <rect x="16" y="22" width="40" height="25" rx="12" fill="#0f172a" />
      <ellipse cx="27" cy="33" rx="5" ry="5.8" fill="#38bdf8" />
      <circle cx="29" cy="31" r="2" fill="#ffffff" />
      <ellipse cx="45" cy="33" rx="5" ry="5.8" fill="#38bdf8" />
      <circle cx="47" cy="31" r="2" fill="#ffffff" />
      <path d="M32.5 37.5C33.8 40 38.2 40 39.5 37.5" stroke="#38bdf8" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    cartCount,
    openCartDrawer,
    wishlist,
    wishlistCount,
    wishlistOpen,
    openWishlist,
    closeWishlist,
    toggleWishlist,
    openQuickView,
    addToCart,
    openAiChat,
    user,
    theme,
    toggleTheme,
  } = useStore();

  const [notifOpen, setNotifOpen] = useState(false);
  const [notifs, setNotifs] = useState<Array<{ id: number; title: string; message: string; isRead: boolean }>>([]);
  const [unread, setUnread] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [catalog, setCatalog] = useState<Product[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement>(null);

  // Tải 1 lần danh sách xe nhẹ cho Mega Menu, Header Live Search và Wishlist Drawer
  useEffect(() => {
    let active = true;
    productsApi
      .list({ pageSize: 100 })
      .then((res) => {
        if (active && Array.isArray(res?.items)) setCatalog(res.items.filter((p) => p.isActive !== false));
      })
      .catch(() => {
        // Ignore transient errors
      });
    return () => {
      active = false;
    };
  }, []);

  // Đóng dropdown search khi bấm ra ngoài
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchFocused(false);
        setNotifOpen(false);
        setMobileMenuOpen(false);
        closeWishlist();
      }
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [closeWishlist]);

  useEffect(() => {
    if (!user) {
      setNotifs([]);
      setUnread(0);
      return;
    }
    let active = true;
    const loadNotifs = async () => {
      if (!active || document.hidden) return;
      try {
        const res = await notificationsApi.listCustomer(15);
        if (!active) return;
        const list = (res?.items || []).map((n) => ({
          id: n.id,
          title: n.title,
          message: n.message,
          isRead: Boolean(n.isRead ?? n.is_read),
        }));
        setNotifs(list);
        setUnread(Number(res?.unreadCount ?? list.filter((x) => !x.isRead).length));
      } catch {
        // Ignore transient errors
      }
    };
    loadNotifs();
    const t = setInterval(loadNotifs, 25000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, [user]);

  const handleMarkAllRead = async () => {
    try {
      await notificationsApi.markCustomerAllRead();
      setNotifs((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnread(0);
    } catch {
      // Ignore
    }
  };

  // Nhóm sản phẩm thực cho Mega Menu (tự đồng bộ giá & tồn kho từ Supabase)
  const megaPreOrder = useMemo(
    () => catalog.filter((p) => String(p.status).toLowerCase() === 'pre_order').slice(0, 3),
    [catalog]
  );

  const megaLbwk = useMemo(
    () =>
      catalog
        .filter((p) => `${p.name} ${p.categorySlug || ''} ${p.brand || ''}`.toLowerCase().match(/lbwk|lb★|liberty|silhouette/))
        .slice(0, 3),
    [catalog]
  );

  const megaGt3F1 = useMemo(
    () =>
      catalog
        .filter((p) => `${p.name} ${p.categorySlug || ''}`.toLowerCase().match(/rexy|roxy|skeleton|red bull|rb18|rb19|f1|formula|gt3/))
        .slice(0, 4),
    [catalog]
  );

  const megaSecret = useMemo(
    () =>
      catalog
        .filter((p) => `${p.name} ${p.brand || ''} ${p.categorySlug || ''}`.toLowerCase().match(/pop race|poprace|secret|chase|supra|sto/))
        .slice(0, 2),
    [catalog]
  );

  const liveSearchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return catalog
      .filter((p) => `${p.sku} ${p.name} ${p.brand || ''} ${p.categoryName || ''}`.toLowerCase().includes(q))
      .slice(0, 6);
  }, [catalog, searchQuery]);

  const wishlistProducts = useMemo(() => {
    const map = new Map<number, Product>();
    catalog.forEach((p) => map.set(Number(p.id || p.productId || 0), p));
    return wishlist.map((id) => map.get(id)).filter((x): x is Product => Boolean(x));
  }, [catalog, wishlist]);

  const goCatalogFilter = (opts: { status?: 'all' | 'in_stock' | 'pre_order'; search?: string; section?: string }) => {
    setMobileMenuOpen(false);
    setSearchFocused(false);
    if (pathname !== '/') {
      const targetHash = opts.section ? `#${opts.section}` : '#catalog';
      router.push(`/${targetHash}`);
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent('minigt:catalog-filter', { detail: opts }));
      }, 350);
      return;
    }
    window.dispatchEvent(new CustomEvent('minigt:catalog-filter', { detail: opts }));
    const el = document.getElementById(opts.section || 'catalog');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleHeaderSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    goCatalogFilter({ search: searchQuery.trim(), status: 'all' });
  };

  return (
    <>
      {/* 1. Top Announcement Bar (Khớp HTML gốc với đủ 3 liên kết nhanh) */}
      <div className="announcement-bar">
        <div className="container announcement-inner">
          <div className="announcement-ticker">
            <span className="ticker-live-dot" />
            <span>
              CHÀO MỪNG ĐẾN VỚI <strong>SĂN XE BIÊN HÒA</strong> — ĐẠI LÝ CHÍNH HÃNG MINI GT 1:64 • ĐẶT CỌC PRE-ORDER 30% • GDTT SHOWROOM 0Đ
            </span>
          </div>
          <div className="announcement-links">
            <Link href="/orders"><i className="fa-solid fa-truck-fast" /> Tra cứu đơn cọc</Link>
            <a href="#preorder-workflow" onClick={(e) => { e.preventDefault(); goCatalogFilter({ section: 'preorder-workflow' }); }}>
              <i className="fa-solid fa-shield-halved" /> Cẩm nang 1:64
            </a>
            <a href="tel:0981903400" className="hotline-link">
              <i className="fa-solid fa-phone" /> Hotline: <strong>0981.903.400</strong>
            </a>
          </div>
        </div>
      </div>

      {/* 2. Unified Single-Row Main Header + Mega Menu + Header Search */}
      <header className="site-header">
        <div className="container site-header-inner">
          <div className="header-left-group">
            <button
              type="button"
              className="nav-mobile-toggle"
              aria-label="Mở menu điều hướng"
              onClick={() => setMobileMenuOpen(true)}
            >
              <i className="fa-solid fa-bars" />
            </button>

            <Link href="/" className="brand-link" aria-label="Trang chủ MINI GT Store Biên Hòa">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/image/logo-minigt.webp" alt="MINI GT Store Biên Hòa" className="brand-logo-img" />
            </Link>
          </div>

          <nav className="desktop-nav" aria-label="Điều hướng chính">
            <ul className="header-nav-list">
              <li>
                <Link href="/" className={`header-nav-link ${pathname === '/' ? 'active' : ''}`}>
                  Trang chủ
                </Link>
              </li>

              {/* Pre-Order 2026 HOT Mega Dropdown */}
              <li className="header-nav-item has-mega">
                <button
                  type="button"
                  className="header-nav-link"
                  onClick={() => goCatalogFilter({ status: 'pre_order' })}
                >
                  <span>Pre-Order 2026</span>
                  <span className="badge-hot-tag">HOT</span>
                  <i className="fa-solid fa-chevron-down nav-caret" />
                </button>
                <div className="nav-mega-dropdown mega-wide">
                  <div className="nav-mega-header">
                    <span className="nav-mega-badge"><i className="fa-solid fa-fire" /> ĐỢT MỞ ĐẶT CỌC 2026</span>
                    <h4>MÔ HÌNH PRE-ORDER CHÍNH HÃNG</h4>
                    <p>Cọc trước 30% giữ suất xe giới hạn • SPX vận chuyển chống sốc 4 lớp</p>
                  </div>
                  <div className="nav-mega-grid three-cols">
                    {megaPreOrder.map((item) => {
                      const pr = getEffectivePrices(item);
                      const dep = Math.round((pr.boxPrice * 0.3) / 1000);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className="nav-mega-card"
                          onClick={() => openQuickView(item)}
                        >
                          <span className="nav-card-badge" style={{ background: '#ea580c' }}>PRE-ORDER</span>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={resolveImageUrl(item.imageUrl)} alt={item.name} loading="lazy" />
                          <div className="nav-card-info">
                            <strong>#{item.sku}</strong>
                            <span>{item.name}</span>
                            <div className="nav-card-price">
                              <span>Cọc 30%: {dep}k</span>
                              <strong>{formatVND(pr.boxPrice)}</strong>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="nav-mega-footer">
                    <button type="button" className="btn-mega-action" onClick={() => goCatalogFilter({ status: 'pre_order' })}>
                      <i className="fa-solid fa-calendar-check" /> Xem Tất Cả Xe Pre-Order ➔
                    </button>
                  </div>
                </div>
              </li>

              {/* Liberty Walk LBWK Mega Dropdown */}
              <li className="header-nav-item has-mega">
                <button
                  type="button"
                  className="header-nav-link"
                  onClick={() => goCatalogFilter({ section: 'lbwk-zone' })}
                >
                  <span>Liberty Walk</span>
                  <i className="fa-solid fa-chevron-down nav-caret" />
                </button>
                <div className="nav-mega-dropdown mega-wide">
                  <div className="nav-mega-header">
                    <span className="nav-mega-badge"><i className="fa-solid fa-bolt" /> NAGOYA JAPAN LICENSED</span>
                    <h4>BẢN ĐỘ THÂN RỘNG LB★WORKS 1:64</h4>
                    <p>Vòm bánh tán đinh cơ bắp, cánh gió GT khí động học huyền thoại Wataru Kato</p>
                  </div>
                  <div className="nav-mega-grid three-cols">
                    {megaLbwk.map((item) => {
                      const pr = getEffectivePrices(item);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className="nav-mega-card"
                          onClick={() => openQuickView(item)}
                        >
                          <span className="nav-card-badge">LB★WORKS</span>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={resolveImageUrl(item.imageUrl)} alt={item.name} loading="lazy" />
                          <div className="nav-card-info">
                            <strong>#{item.sku}</strong>
                            <span>{item.name}</span>
                            <div className="nav-card-price">
                              <span>{pr.discountPercent > 0 ? `Giảm -${pr.discountPercent}%` : 'Sẵn hàng'}</span>
                              <strong>{formatVND(pr.boxPrice || pr.cardPrice)}</strong>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="nav-mega-footer">
                    <button type="button" className="btn-mega-action" onClick={() => goCatalogFilter({ section: 'lbwk-zone' })}>
                      <i className="fa-solid fa-flag-checkered" /> Vào Khu Showroom LB★WORKS ➔
                    </button>
                  </div>
                </div>
              </li>

              {/* IMSA GT3 & F1 Mega Dropdown */}
              <li className="header-nav-item has-mega">
                <button
                  type="button"
                  className="header-nav-link"
                  onClick={() => goCatalogFilter({ section: 'gt3-paddock' })}
                >
                  <span>GT3 &amp; F1</span>
                  <i className="fa-solid fa-chevron-down nav-caret" />
                </button>
                <div className="nav-mega-dropdown mega-med">
                  <div className="nav-mega-header">
                    <span className="nav-mega-badge"><i className="fa-solid fa-trophy" /> MOTORSPORT PADDOCK</span>
                    <h4>KHỦNG LONG AO RACING &amp; FORMULA 1</h4>
                    <p>Bộ ba khủng long Rexy, Roxy, Skeleton cùng siêu xe F1 chính hãng 1:64</p>
                  </div>
                  <div className="nav-mega-grid two-cols">
                    {megaGt3F1.map((item) => {
                      const pr = getEffectivePrices(item);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className="nav-mega-card"
                          onClick={() => openQuickView(item)}
                        >
                          <span className="nav-card-badge" style={{ background: '#0f172a' }}>{item.brand || 'MOTORSPORT'}</span>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={resolveImageUrl(item.imageUrl)} alt={item.name} loading="lazy" />
                          <div className="nav-card-info">
                            <strong>#{item.sku}</strong>
                            <span>{item.name}</span>
                            <div className="nav-card-price">
                              <span>{item.stock > 0 ? `Sẵn (${item.stock})` : 'Pre-Order'}</span>
                              <strong>{formatVND(pr.boxPrice || pr.cardPrice)}</strong>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="nav-mega-footer">
                    <button type="button" className="btn-mega-action" onClick={() => goCatalogFilter({ section: 'gt3-paddock' })}>
                      <i className="fa-solid fa-flag-checkered" /> Xem Trọn Bộ Paddock GT3 &amp; F1 ➔
                    </button>
                  </div>
                </div>
              </li>

              {/* Secret Chase Mega Dropdown */}
              <li className="header-nav-item has-mega">
                <button
                  type="button"
                  className="header-nav-link"
                  onClick={() => goCatalogFilter({ section: 'secret-chase' })}
                >
                  <i className="fa-solid fa-gem" style={{ color: '#f59e0b', fontSize: 12 }} />
                  <span>Secret Chase</span>
                  <i className="fa-solid fa-chevron-down nav-caret" />
                </button>
                <div className="nav-mega-dropdown mega-sm">
                  <div className="nav-mega-header">
                    <span className="nav-mega-badge" style={{ background: 'rgba(245,158,11,0.14)', color: '#d97706' }}>
                      <i className="fa-solid fa-gem" /> RARITY 1/24
                    </span>
                    <h4>SĂN XE HIẾM SECRET CHASE</h4>
                    <p>Tỉ lệ 1/24 unbox ra bản sơn phôi mạ Chrome đặc biệt (Raw Chase Edition)</p>
                  </div>
                  <div className="nav-mega-grid two-cols">
                    {megaSecret.map((item) => {
                      const pr = getEffectivePrices(item);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className="nav-mega-card"
                          onClick={() => openQuickView(item)}
                        >
                          <span className="nav-card-badge" style={{ background: '#b45309' }}>CHASE 1/24</span>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={resolveImageUrl(item.imageUrl)} alt={item.name} loading="lazy" />
                          <div className="nav-card-info">
                            <strong>#{item.sku}</strong>
                            <span>{item.name}</span>
                            <div className="nav-card-price">
                              <span>Sưu tầm</span>
                              <strong>{formatVND(pr.boxPrice || pr.cardPrice)}</strong>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="nav-mega-footer">
                    <button type="button" className="btn-mega-action" onClick={() => goCatalogFilter({ section: 'secret-chase' })}>
                      <i className="fa-solid fa-gem" /> Khám Phá Rarity Chase 1/24 ➔
                    </button>
                  </div>
                </div>
              </li>

              {/* Tiện ích 1:64 Mega Dropdown */}
              <li className="header-nav-item has-mega">
                <button
                  type="button"
                  className={`header-nav-link ${pathname.startsWith('/orders') || pathname.startsWith('/about') ? 'active' : ''}`}
                  onClick={() => goCatalogFilter({ section: 'preorder-workflow' })}
                >
                  <span>Tiện ích 1:64</span>
                  <i className="fa-solid fa-chevron-down nav-caret" />
                </button>
                <div className="nav-mega-dropdown mega-sm mega-right">
                  <div className="nav-mega-header">
                    <span className="nav-mega-badge"><i className="fa-solid fa-toolbox" /> COLLECTOR TOOLS</span>
                    <h4>CẨM NANG &amp; TIỆN ÍCH SƯU TẦM</h4>
                    <p>Tra cứu đơn cọc, tương tác Bé Bot AI 24/7 và hệ thống quản trị</p>
                  </div>
                  <div className="nav-mega-grid two-cols">
                    <Link href="/orders" className="nav-mega-tool-card">
                      <i className="fa-solid fa-truck-fast" style={{ color: '#f97316' }} />
                      <div>
                        <strong>Tra Cứu Đơn Cọc</strong>
                        <span>Nhập mã đơn shop hoặc SĐT</span>
                      </div>
                    </Link>
                    <button type="button" className="nav-mega-tool-card" onClick={openAiChat}>
                      <BeBotMiniIcon />
                      <div>
                        <strong>Trợ Lý Bé Bot AI</strong>
                        <span>Check kho, lên đơn 24/7</span>
                      </div>
                    </button>
                    <button type="button" className="nav-mega-tool-card" onClick={openWishlist}>
                      <i className="fa-solid fa-heart" style={{ color: '#dc2626' }} />
                      <div>
                        <strong>Xe Mơ Ước ({wishlistCount})</strong>
                        <span>Danh sách xe bạn đã thả tim</span>
                      </div>
                    </button>
                    <button type="button" className="nav-mega-tool-card" onClick={() => goCatalogFilter({ section: 'preorder-workflow' })}>
                      <i className="fa-solid fa-shield-halved" style={{ color: '#2563eb' }} />
                      <div>
                        <strong>Cẩm Nang 1:64</strong>
                        <span>Chuẩn Box, Card &amp; Chống sốc</span>
                      </div>
                    </button>
                    <Link href="/about" className="nav-mega-tool-card">
                      <i className="fa-solid fa-diagram-project" style={{ color: '#7c3aed' }} />
                      <div>
                        <strong>Kiến Trúc Hệ Thống</strong>
                        <span>Next.js + Express + Supabase</span>
                      </div>
                    </Link>
                    <Link href="/admin" className="nav-mega-tool-card">
                      <i className="fa-solid fa-user-shield" style={{ color: '#059669' }} />
                      <div>
                        <strong>Admin Portal</strong>
                        <span>Quản trị kho, SPX &amp; AI</span>
                      </div>
                    </Link>
                  </div>
                </div>
              </li>
            </ul>
          </nav>

          {/* Header Live Search */}
          <div className="header-search-wrap" ref={searchWrapRef}>
            <form className="header-search-box" onSubmit={handleHeaderSearchSubmit}>
              <i className="fa-solid fa-magnifying-glass header-search-icon" />
              <input
                type="search"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder="Tìm mã MGT, tên xe, LBWK..."
                aria-label="Tìm kiếm mô hình"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="header-search-clear"
                  onClick={() => setSearchQuery('')}
                  aria-label="Xóa từ khóa"
                >
                  <i className="fa-solid fa-xmark" />
                </button>
              )}
            </form>

            {searchFocused && searchQuery.trim().length > 0 && (
              <div className="header-search-dropdown">
                {liveSearchResults.length === 0 ? (
                  <div className="header-search-empty">Không tìm thấy mẫu xe khớp &ldquo;{searchQuery}&rdquo;</div>
                ) : (
                  <>
                    {liveSearchResults.map((item) => {
                      const pr = getEffectivePrices(item);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className="header-search-item"
                          onClick={() => {
                            setSearchFocused(false);
                            openQuickView(item);
                          }}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={resolveImageUrl(item.imageUrl)} alt={item.name} />
                          <div className="header-search-meta">
                            <strong>#{item.sku} • {item.brand || 'MINI GT'}</strong>
                            <span>{item.name}</span>
                          </div>
                          <b className="header-search-price">{formatVND(pr.boxPrice || pr.cardPrice)}</b>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      className="header-search-all"
                      onClick={() => goCatalogFilter({ search: searchQuery.trim(), status: 'all' })}
                    >
                      Lọc tất cả kết quả cho &ldquo;{searchQuery}&rdquo; →
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Right Utility Actions */}
          <div className="nav-actions">
            {user && (
              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  className="btn-icon"
                  onClick={() => setNotifOpen((v) => !v)}
                  title="Thông báo đơn hàng"
                  style={{ position: 'relative' }}
                >
                  <i className="fa-regular fa-bell" />
                  {unread > 0 && <span className="bell-dot">{unread > 9 ? '9+' : unread}</span>}
                </button>
                {notifOpen && (
                  <div className="notif-dropdown">
                    <div className="notif-head">
                      <strong>Thông báo ({unread})</strong>
                      {unread > 0 && (
                        <button type="button" className="btn btn-ghost btn-sm" onClick={handleMarkAllRead}>
                          Đọc hết
                        </button>
                      )}
                    </div>
                    <div className="notif-list">
                      {notifs.length === 0 ? (
                        <div className="notif-empty">Chưa có thông báo mới.</div>
                      ) : (
                        notifs.map((n) => (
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
            )}

            <button
              type="button"
              className="btn-icon nav-badge-icon"
              onClick={openWishlist}
              title="Danh sách xe yêu thích"
              aria-label="Danh sách xe yêu thích"
            >
              <i className={`${wishlistCount > 0 ? 'fa-solid' : 'fa-regular'} fa-heart`} style={wishlistCount > 0 ? { color: '#e10600' } : undefined} />
              <span className={`icon-count-badge ${wishlistCount > 0 ? 'has-val' : ''}`}>{wishlistCount}</span>
            </button>

            <button
              type="button"
              className="btn btn-outline btn-sm nav-cart-btn"
              onClick={openCartDrawer}
              aria-label="Mở giỏ hàng"
            >
              <i className="fa-solid fa-cart-shopping" />
              <span className="cart-btn-label">Giỏ</span>
              <span className={`cart-pill ${cartCount === 0 ? 'is-zero' : ''}`}>{cartCount}</span>
            </button>

            <button
              type="button"
              className="btn-icon"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Chuyển sang nền sáng' : 'Chuyển sang nền tối'}
            >
              <i className={`fa-solid ${theme === 'dark' ? 'fa-sun' : 'fa-moon'}`} />
            </button>

            <Link href="/login" className="btn btn-primary btn-sm nav-login-btn">
              <i className="fa-solid fa-user" />
              <span>{user ? user.fullName.split(' ').slice(-1)[0] : 'Đăng nhập'}</span>
            </Link>
          </div>
        </div>
      </header>

      {/* 3. Mobile Hamburger Drawer */}
      {mobileMenuOpen && (
        <div className="overlay-backdrop" onClick={() => setMobileMenuOpen(false)}>
          <aside className="mobile-nav-drawer" onClick={(e) => e.stopPropagation()} aria-label="Menu di động">
            <div className="drawer-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/image/logo-minigt.webp" alt="MINI GT" style={{ height: 28 }} />
                <strong>SĂN XE BIÊN HÒA</strong>
              </div>
              <button type="button" className="btn-icon" onClick={() => setMobileMenuOpen(false)} aria-label="Đóng menu">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>

            <div className="mobile-nav-body">
              <Link href="/" className="mobile-nav-item" onClick={() => setMobileMenuOpen(false)}>
                <i className="fa-solid fa-house" /> Trang chủ
              </Link>
              <button type="button" className="mobile-nav-item" onClick={() => goCatalogFilter({ status: 'pre_order' })}>
                <i className="fa-solid fa-fire" style={{ color: '#e10600' }} /> Pre-Order 2026 <span className="badge-hot-tag">HOT</span>
              </button>
              <button type="button" className="mobile-nav-item" onClick={() => goCatalogFilter({ section: 'lbwk-zone' })}>
                <i className="fa-solid fa-bolt" style={{ color: '#f59e0b' }} /> Liberty Walk LBWK
              </button>
              <button type="button" className="mobile-nav-item" onClick={() => goCatalogFilter({ section: 'gt3-paddock' })}>
                <i className="fa-solid fa-trophy" style={{ color: '#16a34a' }} /> IMSA GT3 &amp; Formula 1
              </button>
              <button type="button" className="mobile-nav-item" onClick={() => goCatalogFilter({ section: 'secret-chase' })}>
                <i className="fa-solid fa-gem" style={{ color: '#d97706' }} /> Secret Chase 1/24
              </button>
              <Link href="/orders" className="mobile-nav-item" onClick={() => setMobileMenuOpen(false)}>
                <i className="fa-solid fa-truck-fast" style={{ color: '#0284c7' }} /> Tra cứu đơn cọc &amp; SPX
              </Link>
              <button
                type="button"
                className="mobile-nav-item"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openWishlist();
                }}
              >
                <i className="fa-solid fa-heart" style={{ color: '#e10600' }} /> Xe yêu thích ({wishlistCount})
              </button>
              <button
                type="button"
                className="mobile-nav-item"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openAiChat();
                }}
              >
                <i className="fa-solid fa-robot" style={{ color: '#0284c7' }} /> Trợ Lý Bé Bot AI 1:64
              </button>
              <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '8px 0' }} />
              <Link href="/about" className="mobile-nav-item" onClick={() => setMobileMenuOpen(false)}>
                <i className="fa-solid fa-diagram-project" /> Kiến trúc hệ thống
              </Link>
              <Link href="/admin" className="mobile-nav-item" onClick={() => setMobileMenuOpen(false)}>
                <i className="fa-solid fa-shield-halved" /> Admin Portal
              </Link>
            </div>
          </aside>
        </div>
      )}

      {/* 4. Wishlist Drawer */}
      {wishlistOpen && (
        <div className="overlay-backdrop" onClick={closeWishlist}>
          <aside className="cart-drawer" onClick={(e) => e.stopPropagation()} aria-label="Danh sách xe yêu thích">
            <div className="drawer-head">
              <div>
                <strong><i className="fa-solid fa-heart" style={{ color: '#e10600' }} /> Xe Mơ Ước ({wishlistCount})</strong>
                <div style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>Lưu lại các mẫu 1:64 để chốt cọc nhanh</div>
              </div>
              <button type="button" className="btn-icon" onClick={closeWishlist} aria-label="Đóng">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>

            <div className="drawer-body">
              {wishlistProducts.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '42px 16px', color: 'var(--muted)' }}>
                  <i className="fa-regular fa-heart" style={{ fontSize: '2.2rem', marginBottom: 10, opacity: 0.45 }} />
                  <p>Bạn chưa thả tim mẫu xe nào. Bấm biểu tượng ♥ trên từng xe để lưu vào bộ sưu tập mơ ước!</p>
                </div>
              ) : (
                wishlistProducts.map((item) => {
                  const pr = getEffectivePrices(item);
                  const isPre = String(item.status || '').toLowerCase() === 'pre_order';
                  const soldOut = !isPre && Number(item.stock || 0) <= 0;
                  return (
                    <div key={item.id} className="drawer-item">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={resolveImageUrl(item.imageUrl)} alt={item.name} className="drawer-item-img" />
                      <div className="drawer-item-meta">
                        <div className="sku-chip">#{item.sku}</div>
                        <div className="drawer-item-title">{item.name}</div>
                        <strong style={{ color: 'var(--accent)', fontSize: '0.92rem' }}>
                          {formatVND(pr.boxPrice || pr.cardPrice)}
                        </strong>
                        <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={soldOut}
                            onClick={() => {
                              addToCart(item);
                              closeWishlist();
                              openCartDrawer();
                            }}
                          >
                            {soldOut ? 'Hết hàng' : '+ Giỏ'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => {
                              closeWishlist();
                              openQuickView(item);
                            }}
                          >
                            Xem nhanh
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => toggleWishlist(item)}
                            title="Bỏ yêu thích"
                          >
                            <i className="fa-solid fa-trash-can" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        </div>
      )}

      {/* 5. Mobile Bottom Navigation Bar (Khớp HTML gốc) */}
      <nav className="mobile-bottom-nav" aria-label="Điều hướng nhanh di động">
        <Link href="/" className={`mbn-item ${pathname === '/' ? 'active' : ''}`}>
          <i className="fa-solid fa-house" />
          <span>Trang chủ</span>
        </Link>
        <button type="button" className="mbn-item" onClick={() => goCatalogFilter({ section: 'catalog' })}>
          <i className="fa-solid fa-car-side" />
          <span>Kho Xe</span>
        </button>
        <Link href="/orders" className={`mbn-item ${pathname.startsWith('/orders') ? 'active' : ''}`}>
          <i className="fa-solid fa-truck-fast" />
          <span>Đơn cọc</span>
        </Link>
        <button type="button" className="mbn-item" onClick={openCartDrawer}>
          <span className="mbn-icon-wrap">
            <i className="fa-solid fa-cart-shopping" />
            {cartCount > 0 && <b className="mbn-badge">{cartCount}</b>}
          </span>
          <span>Giỏ hàng</span>
        </button>
        <Link href="/login" className={`mbn-item ${pathname.startsWith('/login') ? 'active' : ''}`}>
          <i className="fa-solid fa-user" />
          <span>{user ? 'Hồ sơ' : 'Tài khoản'}</span>
        </Link>
      </nav>
    </>
  );
}
