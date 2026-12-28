import Link from 'next/link';
import CatalogClient from '@/components/CatalogClient';
import { serverFetchJson } from '@/lib/api';
import type { Category, Product } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [productsPayload, categoriesPayload] = await Promise.all([
    serverFetchJson<{ data?: Product[] }>('/api/products?pageSize=100'),
    serverFetchJson<{ data?: Category[] }>('/api/categories'),
  ]);

  const initialProducts = Array.isArray(productsPayload?.data) ? productsPayload.data : [];
  const initialCategories = Array.isArray(categoriesPayload?.data) ? categoriesPayload.data : [];

  return (
    <div className="container">
      <section className="hero">
        <div>
          <span className="hero-tag">Next.js 15 App Router • SSR + Express REST API</span>
          <h1>MINI GT Store Biên Hòa — Mô Hình Die-Cast 1:64 Chính Hãng</h1>
          <p>
            Giao diện Next.js + TypeScript + Axios kết nối trực tiếp hệ thống Backend Express,
            Supabase PostgreSQL, thanh toán VietQR PayOS 24/7 (tự hủy quá 5 phút), GDTT Showroom
            và Bé Bot AI 4 tầng.
          </p>
          <div className="hero-pills">
            <span className="hero-pill">⚡ SSR Data Fetching</span>
            <span className="hero-pill">💳 PayOS VietQR 24/7</span>
            <span className="hero-pill">🏪 GDTT Showroom 0đ (7 ngày)</span>
            <span className="hero-pill">🛡️ Idempotency + JWT + PIN 6 số</span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link href="/checkout" className="btn btn-primary">
            Đi tới Giỏ & Thanh toán →
          </Link>
          <Link href="/orders" className="btn btn-outline" style={{ background: 'rgba(255,255,255,0.1)', color: '#fff', borderColor: 'rgba(255,255,255,0.25)' }}>
            Tra cứu đơn hàng
          </Link>
        </div>
      </section>

      <CatalogClient
        initialProducts={initialProducts}
        initialCategories={initialCategories}
        ssrLoaded={initialProducts.length > 0}
      />
    </div>
  );
}
