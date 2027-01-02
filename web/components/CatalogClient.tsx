'use client';

import { useEffect, useMemo, useState } from 'react';
import { productsApi } from '@/lib/api';
import type { Category, Product } from '@/lib/types';
import ProductCard from './ProductCard';
import { useStore } from './StoreProvider';

interface CatalogClientProps {
  initialProducts: Product[];
  initialCategories: Category[];
  ssrLoaded: boolean;
}

const PAGE_SIZE = 12;

export default function CatalogClient({
  initialProducts,
  initialCategories,
  ssrLoaded,
}: CatalogClientProps) {
  const { wishlist } = useStore();
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [loading, setLoading] = useState(!ssrLoaded && initialProducts.length === 0);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'in_stock' | 'pre_order' | 'wishlist'>('all');
  const [sortBy, setSortBy] = useState<'default' | 'price_asc' | 'price_desc'>('default');
  const [page, setPage] = useState(1);
  const [showAll, setShowAll] = useState(false);

  // Lắng nghe sự kiện lọc nhanh từ Header Search & Mega Menu
  useEffect(() => {
    const onExternalFilter = (e: Event) => {
      const detail = (e as CustomEvent).detail || {};
      if (typeof detail.search === 'string') setSearch(detail.search);
      if (detail.status) setStatusFilter(detail.status);
      if (detail.category) setSelectedCategory(detail.category);
      setPage(1);
    };
    window.addEventListener('minigt:catalog-filter', onExternalFilter);
    return () => window.removeEventListener('minigt:catalog-filter', onExternalFilter);
  }, []);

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
      if (statusFilter === 'wishlist') {
        const pid = Number(p.id || p.productId || 0);
        if (!wishlist.includes(pid)) return false;
      } else if (statusFilter !== 'all') {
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
  }, [products, search, selectedCategory, statusFilter, sortBy, wishlist]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleProducts = showAll
    ? filtered
    : filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <section>
      <div className="filter-bar">
        <input
          type="search"
          className="input filter-search"
          placeholder="Tìm theo mã SKU (VD: MGT01052), tên xe, hãng..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <select
          className="select"
          style={{ width: 'auto', minWidth: 175 }}
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as 'all' | 'in_stock' | 'pre_order' | 'wishlist');
            setPage(1);
          }}
        >
          <option value="all">Tất cả trạng thái</option>
          <option value="in_stock">Sẵn kho Biên Hòa</option>
          <option value="pre_order">Đặt cọc Pre-Order</option>
          <option value="wishlist">❤️ Xe yêu thích ({wishlist.length})</option>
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
          className={`chip-btn ${selectedCategory === 'all' && statusFilter !== 'wishlist' ? 'active' : ''}`}
          onClick={() => {
            setSelectedCategory('all');
            if (statusFilter === 'wishlist') setStatusFilter('all');
            setPage(1);
          }}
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
              onClick={() => {
                setSelectedCategory(key);
                setPage(1);
              }}
            >
              {cat.name}
            </button>
          );
        })}
        <button
          type="button"
          className={`chip-btn ${statusFilter === 'wishlist' ? 'active' : ''}`}
          onClick={() => {
            setStatusFilter((prev) => (prev === 'wishlist' ? 'all' : 'wishlist'));
            setPage(1);
          }}
        >
          <i className="fa-solid fa-heart" style={{ marginRight: 4 }} /> Yêu thích ({wishlist.length})
        </button>
      </div>

      {loading ? (
        <div className="panel" style={{ textAlign: 'center', color: 'var(--muted)' }}>
          Đang tải danh sách mô hình từ Express API...
        </div>
      ) : filtered.length === 0 ? (
        <div className="panel" style={{ textAlign: 'center', color: 'var(--muted)' }}>
          Không tìm thấy mẫu xe phù hợp.{' '}
          {(search || selectedCategory !== 'all' || statusFilter !== 'all') && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              style={{ marginLeft: 8 }}
              onClick={() => {
                setSearch('');
                setSelectedCategory('all');
                setStatusFilter('all');
                setPage(1);
              }}
            >
              Đặt lại bộ lọc
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="product-grid">
            {visibleProducts.map((p) => (
              <ProductCard key={p.id || p.productId || p.sku} product={p} />
            ))}
          </div>

          {filtered.length > PAGE_SIZE && (
            <div className="catalog-pagination">
              {!showAll && (
                <div className="pagination-pages">
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <i className="fa-solid fa-chevron-left" />
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((pNum) => (
                    <button
                      key={pNum}
                      type="button"
                      className={`btn btn-sm ${pNum === safePage ? 'btn-primary' : 'btn-outline'}`}
                      onClick={() => setPage(pNum)}
                    >
                      {pNum}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    <i className="fa-solid fa-chevron-right" />
                  </button>
                </div>
              )}
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowAll((v) => !v)}
              >
                {showAll ? `Thu gọn (${PAGE_SIZE} xe/trang)` : `Xem tất cả ${filtered.length} xe`}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
