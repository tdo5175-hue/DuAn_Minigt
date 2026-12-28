'use client';

import { useEffect, useMemo, useState } from 'react';
import { productsApi } from '@/lib/api';
import type { Category, Product } from '@/lib/types';
import ProductCard from './ProductCard';

interface CatalogClientProps {
  initialProducts: Product[];
  initialCategories: Category[];
  ssrLoaded: boolean;
}

export default function CatalogClient({
  initialProducts,
  initialCategories,
  ssrLoaded,
}: CatalogClientProps) {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [loading, setLoading] = useState(!ssrLoaded && initialProducts.length === 0);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'in_stock' | 'pre_order'>('all');
  const [sortBy, setSortBy] = useState<'default' | 'price_asc' | 'price_desc'>('default');

  useEffect(() => {
    if (initialProducts.length > 0) return;
    let active = true;
    (async () => {
      try {
        setLoading(true);
        const [prodRes, cats] = await Promise.all([
          productsApi.list({ pageSize: 100 }),
          productsApi.categories(),
        ]);
        if (!active) return;
        setProducts(prodRes.items || []);
        setCategories(cats || []);
      } catch {
        // Keep empty list gracefully
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [initialProducts.length]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (p.isActive === false) return false;
      if (selectedCategory !== 'all') {
        const catSlug = String(p.categorySlug || '').toLowerCase();
        const catId = String(p.categoryId || '');
        if (catSlug !== selectedCategory && catId !== selectedCategory) return false;
      }
      if (statusFilter !== 'all') {
        const st = String(p.status || 'in_stock').toLowerCase();
        if (st !== statusFilter) return false;
      }
      if (q) {
        const hay = `${p.sku || ''} ${p.name || ''} ${p.brand || ''} ${p.categoryName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
    }
    return list;
  }, [products, search, selectedCategory, statusFilter, sortBy]);

  return (
    <section>
      <div className="filter-bar">
        <input
          type="search"
          className="input filter-search"
          placeholder="Tìm theo mã SKU (VD: MGT01052), tên xe, hãng..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="select"
          style={{ width: 'auto', minWidth: 165 }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | 'in_stock' | 'pre_order')}
        >
          <option value="all">Tất cả trạng thái</option>
          <option value="in_stock">Sẵn kho Biên Hòa</option>
          <option value="pre_order">Đặt cọc Pre-Order</option>
        </select>
        <select
          className="select"
          style={{ width: 'auto', minWidth: 165 }}
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'default' | 'price_asc' | 'price_desc')}
        >
          <option value="default">Thứ tự nổi bật</option>
          <option value="price_asc">Giá thấp → cao</option>
          <option value="price_desc">Giá cao → thấp</option>
        </select>
      </div>

      <div className="chip-row">
        <button
          type="button"
          className={`chip-btn ${selectedCategory === 'all' ? 'active' : ''}`}
          onClick={() => setSelectedCategory('all')}
        >
          Tất cả ({products.length})
        </button>
        {categories.map((cat) => {
          const key = String(cat.slug || cat.id || cat.categoryId);
          return (
            <button
              key={key}
              type="button"
              className={`chip-btn ${selectedCategory === key ? 'active' : ''}`}
              onClick={() => setSelectedCategory(key)}
            >
              {cat.name}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="panel" style={{ textAlign: 'center', color: 'var(--muted)' }}>
          Đang tải danh sách mô hình từ Express API...
        </div>
      ) : filtered.length === 0 ? (
        <div className="panel" style={{ textAlign: 'center', color: 'var(--muted)' }}>
          Không tìm thấy mẫu xe phù hợp. Hãy thử đổi từ khóa hoặc kiểm tra Express API đang chạy tại cổng 5000.
        </div>
      ) : (
        <div className="product-grid">
          {filtered.map((p) => (
            <ProductCard key={p.id || p.productId || p.sku} product={p} />
          ))}
        </div>
      )}
    </section>
  );
}
