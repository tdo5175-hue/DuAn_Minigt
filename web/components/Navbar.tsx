'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { notificationsApi } from '@/lib/api';
import { useStore } from './StoreProvider';

const NAV_LINKS = [
  { href: '/', label: 'Kho Xe 1:64', icon: 'fa-car-side' },
  { href: '/orders', label: 'Tra Cứu Đơn', icon: 'fa-truck-fast' },
  { href: '/about', label: 'Kiến Trúc', icon: 'fa-diagram-project' },
  { href: '/admin', label: 'Quản Trị', icon: 'fa-shield-halved' },
];

export default function Navbar() {
  const pathname = usePathname();
  const { cartCount, openCartDrawer, user, theme, toggleTheme } = useStore();
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifs, setNotifs] = useState<Array<{ id: number; title: string; message: string; isRead: boolean }>>([]);
  const [unread, setUnread] = useState(0);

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

  return (
    <>
      <div className="announcement-bar">
        <div className="container announcement-inner">
          <div className="announcement-ticker">
            <span className="ticker-live-dot" />
            <span>
              CHÀO MỪNG ĐẾN VỚI <strong>SĂN XE BIÊN HÒA</strong> — ĐẠI LÝ CHÍNH HÃNG MINI GT 1:64 | GDTT Showroom 0đ (giữ 7 ngày)
            </span>
          </div>
          <div className="announcement-links">
            <Link href="/orders"><i className="fa-solid fa-truck-fast" /> Tra cứu đơn hàng</Link>
            <a href="tel:0981903400" className="hotline-link">
              <i className="fa-solid fa-phone" /> Hotline: <strong>0981.903.400</strong>
            </a>
          </div>
        </div>
      </div>

      <header className="site-header">
        <div className="container site-header-inner">
          <Link href="/" className="brand-link">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/image/logo-minigt.webp" alt="MINI GT Store Biên Hòa" className="brand-logo-img" />
            <span className="brand-meta">
              <strong>SĂN XE BIÊN HÒA</strong>
              <small>Collector 1:64 Showroom</small>
            </span>
          </Link>

          <nav className="nav-links" aria-label="Điều hướng chính">
            {NAV_LINKS.map((item) => {
              const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
              return (
                <Link key={item.href} href={item.href} className={`nav-link ${active ? 'active' : ''}`}>
                  <i className={`fa-solid ${item.icon}`} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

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
              className="btn btn-outline btn-sm nav-cart-btn"
              onClick={openCartDrawer}
              aria-label="Mở giỏ hàng"
            >
              <i className="fa-solid fa-cart-shopping" />
              <span>Giỏ</span>
              {cartCount > 0 && <span className="cart-pill">{cartCount}</span>}
            </button>

            <button
              type="button"
              className="btn-icon"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Chuyển sang nền sáng' : 'Chuyển sang nền tối'}
            >
              <i className={`fa-solid ${theme === 'dark' ? 'fa-sun' : 'fa-moon'}`} />
            </button>

            <Link href="/login" className="btn btn-primary btn-sm">
              <i className="fa-solid fa-user" />
              <span>{user ? user.fullName.split(' ').slice(-1)[0] : 'Đăng nhập'}</span>
            </Link>
          </div>
        </div>
      </header>
    </>
  );
}
