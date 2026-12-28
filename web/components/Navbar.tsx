'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useStore } from './StoreProvider';

const NAV_LINKS = [
  { href: '/', label: 'Cửa hàng 1:64' },
  { href: '/checkout', label: 'Giỏ & Thanh toán' },
  { href: '/orders', label: 'Tra cứu đơn' },
  { href: '/admin', label: 'Admin Portal' },
];

export default function Navbar() {
  const pathname = usePathname();
  const { cartCount, user, theme, toggleTheme } = useStore();

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link href="/" className="brand-link">
          <span className="brand-badge">MINI GT</span>
          <span className="brand-meta">
            <strong>BIÊN HÒA 1:64</strong>
            <small>Next.js App Router</small>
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
  );
}
