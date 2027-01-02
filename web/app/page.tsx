import CatalogClient from '@/components/CatalogClient';
import HeroBannerSlider from '@/components/HeroBannerSlider';
import ShowcaseZones from '@/components/ShowcaseZones';
import TrustAndNewsletter from '@/components/TrustAndNewsletter';
import { serverFetchJson } from '@/lib/api';
import type { Category, Product, StoreSettings } from '@/lib/types';

export const dynamic = 'force-dynamic';

const MARQUEE_ITEMS = [
  { icon: 'fa-certificate', text: 'OFFICIAL TSM-MODEL DISTRIBUTOR' },
  { icon: 'fa-bolt', text: 'LIBERTY WALK LBWK JAPAN LICENSED' },
  { icon: 'fa-flag-checkered', text: 'FORMULA 1 RED BULL RACING SERIES' },
  { icon: 'fa-gem', text: 'POP RACE SECRET CHASE 1/24' },
  { icon: 'fa-shield-cat', text: 'AO RACING REXY • ROXY • SKELETON' },
  { icon: 'fa-truck-fast', text: 'SPX EXPRESS CHỐNG SỐC 4 LỚP • GDTT BIÊN HÒA 0Đ' },
];

export default async function HomePage() {
  const [productsPayload, categoriesPayload, settingsPayload] = await Promise.all([
    serverFetchJson<{ data?: Product[] }>('/api/products?pageSize=100'),
    serverFetchJson<{ data?: Category[] }>('/api/categories'),
    serverFetchJson<{ data?: StoreSettings }>('/api/settings'),
  ]);

  const initialProducts = Array.isArray(productsPayload?.data) ? productsPayload.data : [];
  const initialCategories = Array.isArray(categoriesPayload?.data) ? categoriesPayload.data : [];
  const heroConfig = settingsPayload?.data?.hero_banners_config || null;

  return (
    <>
      {/* Full-bleed Hero Banner tràn viền khớp 100% HTML gốc */}
      <HeroBannerSlider config={heroConfig} products={initialProducts} />

      {/* Brand Marquee Bar chạy mượt liên tục giống HTML gốc */}
      <div className="container" style={{ marginTop: 14 }}>
        <div className="brand-marquee-bar" aria-label="Đối tác và cam kết chính hãng">
          <div className="brand-marquee-track">
            {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((m, i) => (
              <span key={i} className="marquee-item">
                <i className={`fa-solid ${m.icon}`} /> {m.text}
                <span className="marquee-dot">•</span>
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="container">
        <div id="catalog" style={{ scrollMarginTop: 84, marginTop: 26 }}>
          <div className="section-head" style={{ marginBottom: 14 }}>
            <div>
              <div className="section-kicker" style={{ marginBottom: 2 }}>
                CATALOGUE CHÍNH HÃNG 1:64 DIE-CAST (BOX &amp; BLISTER CARD)
              </div>
              <h2 style={{ margin: 0, fontSize: '1.45rem' }}>Kho Mô Hình Sẵn Hàng &amp; Pre-Order 2026</h2>
            </div>
            <span style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
              Cập nhật tồn kho thời gian thực từ Supabase PostgreSQL
            </span>
          </div>

          <CatalogClient
            initialProducts={initialProducts}
            initialCategories={initialCategories}
            ssrLoaded={initialProducts.length > 0}
          />
        </div>

        <ShowcaseZones products={initialProducts} />
        <TrustAndNewsletter />
      </div>
    </>
  );
}
