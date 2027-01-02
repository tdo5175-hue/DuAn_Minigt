import CatalogClient from '@/components/CatalogClient';
import HeroBannerSlider from '@/components/HeroBannerSlider';
import ShowcaseZones from '@/components/ShowcaseZones';
import TrustAndNewsletter from '@/components/TrustAndNewsletter';
import { serverFetchJson } from '@/lib/api';
import type { Category, Product, StoreSettings } from '@/lib/types';

export const dynamic = 'force-dynamic';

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

      <div className="container">
        <div id="catalog" style={{ scrollMarginTop: 84, marginTop: 28 }}>
          <div className="section-head" style={{ marginBottom: 14 }}>
            <div>
              <div className="section-kicker" style={{ marginBottom: 2 }}>
                BỘ SƯU TẬP CHÍNH HÃNG 1:64
              </div>
              <h2 style={{ margin: 0, fontSize: '1.45rem' }}>Kho Mô Hình Sẵn Hàng &amp; Pre-Order</h2>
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
