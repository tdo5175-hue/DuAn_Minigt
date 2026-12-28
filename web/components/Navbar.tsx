'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useStore } from './StoreProvider';

const NAV_LINKS = [
  { href: '/', label: 'Kho Xe 1:64' },
  { href: '/checkout', label: 'Giỏ & Thanh Toán' },
  { href: '/orders', label: 'Tra Cứu Đơn' },
  { href: '/admin', label: 'Quản Trị' },
];

export default function Navbar() {
  const pathname = usePathname();
  const { cartCount, user, theme, toggleTheme } = useStore();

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
                  {item.href === '/checkout' && cartCount > 0 && (
                    <span className="cart-pill">{cartCount}</span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="nav-actions">
            <button
              type="button"
              className="btn-icon"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Chuyển sang nền sáng' : 'Chuyển sang nền tối'}
            >
              {theme === 'dark' ? '☀️' : '🌙'}
            </button>
            <Link href="/login" className="btn btn-outline btn-sm">
              {user ? `👤 ${user.fullName.split(' ').slice(-1)[0]}` : 'Đăng nhập'}
            </Link>
          </div>
        </div>
      </header>
    </>
  );
}
