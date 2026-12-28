import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';
import { StoreProvider } from '@/components/StoreProvider';
import Navbar from '@/components/Navbar';
import AiChatWidget from '@/components/AiChatWidget';
import CartDrawer from '@/components/CartDrawer';
import QuickViewModal from '@/components/QuickViewModal';
import PopupAdBanner from '@/components/PopupAdBanner';

export const metadata: Metadata = {
  title: 'MINI GT Store Biên Hòa — Mô Hình Xe Die-Cast 1:64 Chính Hãng',
  description:
    'Đại lý chuyên phân phối mô hình xe die-cast 1:64 bản quyền chính thức từ TrueScale Miniatures (MINI GT), Liberty Walk LBWK, Pop Race và Kaido House tại Biên Hòa.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body>
        <StoreProvider>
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
                  <div>📍 38/2 Võ Thị Sáu, P. Quyết Thắng, TP. Biên Hòa, Đồng Nai</div>
                  <div>📞 Hotline / Zalo: <strong>0981.903.400</strong></div>
                  <div>✉️ Email: contact@minigtstore.vn</div>
                </div>
              </div>

              <div className="footer-col">
                <h4>Bộ Sưu Tập</h4>
                <ul>
                  <li><Link href="/#catalog">Pre-Order Đợt Mới</Link></li>
                  <li><Link href="/#catalog">Liberty Walk LBWK</Link></li>
                  <li><Link href="/#catalog">Formula 1 Racing</Link></li>
                  <li><Link href="/#catalog">IMSA AO Racing (Rexy/Roxy)</Link></li>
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
                  <Link href="/admin">Admin Portal</Link>
                  <a href="/api/health" target="_blank" rel="noreferrer">API Health ↗</a>
                  <a href="/api-docs" target="_blank" rel="noreferrer">Swagger Docs ↗</a>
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
          <AiChatWidget />
        </StoreProvider>
      </body>
    </html>
  );
}
