'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { notificationsApi } from '@/lib/api';
import { useStore } from './StoreProvider';

const NAV_LINKS = [
  { href: '/', label: 'Kho Xe 1:64' },
  { href: '/orders', label: 'Tra Cứu Đơn' },
  { href: '/about', label: 'Kiến Trúc' },
  { href: '/admin', label: 'Quản Trị' },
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
      <div className="top-promo-bar">
        <div className="container top-promo-inner">
          <span>🏎️ MINI GT • LBWK • POP RACE • KAIDO HOUSE CHÍNH HÃNG 1:64</span>
          <span>🏪 GDTT SHOWROOM BIÊN HÒA 0Đ (GIỮ 7 NGÀY) • ⚡ PAYOS VIETQR 24/7</span>
        </div>
      </div>

      <header className="navbar">
        <div className="container navbar-inner">
          <Link href="/" className="brand-link">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/image/logo-minigt.webp" alt="MINI GT Store Biên Hòa" className="brand-logo-img" />
            <span className="brand-meta">
              <strong>MINI GT BIÊN HÒA</strong>
              <small>Collector 1:64 Showroom</small>
            </span>
          </Link>

          <nav className="nav-links" aria-label="Điều hướng chính">
            {NAV_LINKS.map((item) => {
              const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
              return (
                <Link key={item.href} href={item.href} className={`nav-link ${active ? 'active' : ''}`}>
                  {item.label}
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
                  🔔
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
              className="btn btn-outline btn-sm"
              onClick={openCartDrawer}
              aria-label="Mở giỏ hàng"
            >
              🛒 Giỏ {cartCount > 0 && <span className="cart-pill">{cartCount}</span>}
            </button>

            <button
              type="button"
              className="btn-icon"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Chuyển sang nền sáng' : 'Chuyển sang nền tối'}
            >
              {theme === 'dark' ? '☀️' : '🌙'}
            </button>

            <Link href="/login" className="btn btn-primary btn-sm">
              {user ? `👤 ${user.fullName.split(' ').slice(-1)[0]}` : 'Đăng nhập'}
            </Link>
          </div>
        </div>
      </header>
    </>
  );
}
