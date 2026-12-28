import type { Metadata } from 'next';
import './globals.css';
import { StoreProvider } from '@/components/StoreProvider';
import Navbar from '@/components/Navbar';
import AiChatWidget from '@/components/AiChatWidget';

export const metadata: Metadata = {
  title: 'MINI GT Store Biên Hòa — Next.js App Router Frontend',
  description:
    'Hệ thống thương mại điện tử & đặt cọc mô hình die-cast 1:64 (MINI GT, LBWK, Pop Race, Kaido House) kết nối Express REST API, Supabase PostgreSQL, PayOS VietQR & Bé Bot AI 4 tầng.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body>
        <StoreProvider>
          <Navbar />
          <main className="main-content">{children}</main>
          <footer className="footer">
            <div className="container footer-inner">
              <div>
                <strong>MINI GT Store Biên Hòa (1:64 Die-Cast)</strong>
                <div>38/2 Võ Thị Sáu, P. Quyết Thắng, TP. Biên Hòa, Đồng Nai • Hotline/Zalo: 0981.903.400</div>
              </div>
              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
                <a href="/api/health" target="_blank" rel="noreferrer">
                  API Health ↗
                </a>
                <a href="/api-docs" target="_blank" rel="noreferrer">
                  Swagger Docs ↗
                </a>
              </div>
            </div>
          </footer>
          <AiChatWidget />
        </StoreProvider>
      </body>
    </html>
  );
}
