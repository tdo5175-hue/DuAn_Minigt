'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Navbar from './Navbar';
import AiChatWidget from './AiChatWidget';
import CartDrawer from './CartDrawer';
import QuickViewModal from './QuickViewModal';
import PopupAdBanner from './PopupAdBanner';

export default function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdminRoute = pathname.startsWith('/admin');

  if (isAdminRoute) {
    return <>{children}</>;
  }

  return (
    <>
      <Navbar />
      <main className="main-content">{children}</main>
      <footer className="footer">
        <div className="container footer-grid">
          <div className="footer-col">
            <div className="footer-brand">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/image/logo-minigt.webp" alt="MINI GT Biên Hòa" className="brand-logo-img" />
              <strong>MINI GT STORE BIÊN HÒA</strong>
            </div>
            <p>
              Đại lý chuyên phân phối mô hình xe die-cast 1:64 bản quyền chính thức từ TrueScale Miniatures (TSM-Model), Pop Race &amp; Kaido House tại Việt Nam.
            </p>
            <div className="footer-contact">
              <div><i className="fa-solid fa-location-dot" /> 38/2 Võ Thị Sáu, P. Quyết Thắng, TP. Biên Hòa, Đồng Nai</div>
              <div><i className="fa-solid fa-phone" /> Hotline / Zalo: <strong>0981.903.400</strong></div>
              <div><i className="fa-solid fa-envelope" /> Email: contact@minigtstore.vn</div>
            </div>
          </div>

          <div className="footer-col">
            <h4>Bộ Sưu Tập</h4>
            <ul>
              <li><Link href="/#catalog">Pre-Order Đợt Mới</Link></li>
              <li><Link href="/#lbwk-zone">Liberty Walk LBWK</Link></li>
              <li><Link href="/#f1-paddock">Formula 1 Racing</Link></li>
              <li><Link href="/#gt3-paddock">IMSA AO Racing (Rexy/Roxy)</Link></li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Chăm Sóc Khách Hàng</h4>
            <ul>
              <li><Link href="/orders">Tra cứu tiến độ đơn &amp; SPX</Link></li>
              <li><Link href="/#preorder-workflow">Quy trình giữ slot Pre-Order</Link></li>
              <li><Link href="/checkout">Giỏ hàng &amp; Thanh toán</Link></li>
              <li><Link href="/login">Tài khoản &amp; Hạng VIP</Link></li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Thanh Toán &amp; Hệ Thống</h4>
            <p>
              Hỗ trợ quét mã <strong>VietQR PayOS</strong> tự động xác nhận đơn trong 30 giây, đồng bộ tồn kho Supabase PostgreSQL thời gian thực.
            </p>
            <div className="footer-sys-links">
              <Link href="/admin"><i className="fa-solid fa-shield-halved" /> Admin Portal</Link>
              <a href="/api/health" target="_blank" rel="noreferrer"><i className="fa-solid fa-heart-pulse" /> API Health</a>
              <a href="/api-docs" target="_blank" rel="noreferrer"><i className="fa-solid fa-book" /> Swagger</a>
            </div>
          </div>
        </div>
        <div className="container footer-bottom">
          <span>© {new Date().getFullYear()} MINI GT Store Biên Hòa — Next.js App Router + Express REST API</span>
          <span>VietQR PayOS 24/7 • SPX Express • GDTT Showroom</span>
        </div>
      </footer>
      <CartDrawer />
      <QuickViewModal />
      <PopupAdBanner />
      <a
        href="https://zalo.me/0981903400"
        target="_blank"
        rel="noopener noreferrer"
        className="floating-zalo-btn"
        aria-label="Liên hệ Zalo Admin 0981.903.400"
      >
        <span className="zalo-badge-circle">Zalo</span>
        <span className="zalo-label-text">
          <strong>Zalo Admin</strong>
          <small>0981.903.400</small>
        </span>
      </a>
      <AiChatWidget />
    </>
  );
}
