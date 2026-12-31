import type { Metadata } from 'next';
import Link from 'next/link';
import { Inter } from 'next/font/google';
import './globals.css';
import { StoreProvider } from '@/components/StoreProvider';
import Navbar from '@/components/Navbar';
import AiChatWidget from '@/components/AiChatWidget';
import CartDrawer from '@/components/CartDrawer';
import QuickViewModal from '@/components/QuickViewModal';
import PopupAdBanner from '@/components/PopupAdBanner';

const inter = Inter({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700', '800', '900'],
  display: 'swap',
  variable: '--font-inter',
});

export const metadata: Metadata = {
  title: 'MINI GT STORE — Siêu Thị Mô Hình Xe 1:64 Die-Cast Chính Hãng',
  description:
    'Chuyên giới thiệu và bán mô hình xe MINI GT, Pop Race, Kaido House, Liberty Walk LBWK chính hãng tỉ lệ 1:64 tại Biên Hòa.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={inter.variable} suppressHydrationWarning>
      <head>
        <link
          rel="stylesheet"
          href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css"
          crossOrigin="anonymous"
          referrerPolicy="no-referrer"
        />
        <link rel="icon" type="image/png" href="/image/logo-minigt.webp" />
      </head>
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
                  <div><i className="fa-solid fa-location-dot" /> 38/2 Võ Thị Sáu, P. Quyết Thắng, TP. Biên Hòa, Đồng Nai</div>
                  <div><i className="fa-solid fa-phone" /> Hotline / Zalo: <strong>0981.903.400</strong></div>
                  <div><i className="fa-solid fa-envelope" /> Email: contact@minigtstore.vn</div>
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
          <AiChatWidget />
        </StoreProvider>
      </body>
    </html>
  );
}
