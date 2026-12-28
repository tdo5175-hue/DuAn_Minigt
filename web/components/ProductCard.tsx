'use client';

import Link from 'next/link';
import { analyticsApi } from '@/lib/api';
import { formatVND, getEffectivePrices, resolveImageUrl, type Product } from '@/lib/types';
import { useStore } from './StoreProvider';

export default function ProductCard({ product }: { product: Product }) {
  const { addToCart } = useStore();
  const pid = Number(product.id || product.productId || 0);
  const pricing = getEffectivePrices(product);
  const status = String(product.status || 'in_stock').toLowerCase();
  const isSoldOut = status === 'sold_out' || (status !== 'pre_order' && Number(product.stock || 0) <= 0);
  const isPreOrder = status === 'pre_order';

  const handleOpenDetail = () => {
    if (pid > 0) analyticsApi.trackClick(pid);
  };

  return (
    <article className="product-card">
      <Link href={`/products/${pid}`} className="product-thumb-wrap" onClick={handleOpenDetail}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={resolveImageUrl(product.imageUrl)}
          alt={product.name}
          className="product-thumb"
          loading="lazy"
        />
        <div className="product-badges">
          {pricing.discountPercent > 0 && (
            <span className="badge badge-danger">-{pricing.discountPercent}%</span>
          )}
          {isPreOrder ? (
            <span className="badge badge-warn">Pre-Order</span>
          ) : isSoldOut ? (
            <span className="badge badge-muted">Hết hàng</span>
          ) : (
            <span className="badge badge-success">Sẵn kho ({product.stock})</span>
          )}
        </div>
      </Link>

      <div className="product-body">
        <div className="product-sku-row">
          <span className="sku-chip">#{product.sku}</span>
          <span className="brand-chip">{product.brand || 'MINI GT'}</span>
        </div>

        <Link href={`/products/${pid}`} className="product-title" onClick={handleOpenDetail}>
          {product.name}
        </Link>

        <div className="price-stack">
          <div className="price-line">
            <span className="price-label">Box:</span>
            <strong className="price-main">{formatVND(pricing.boxPrice)}</strong>
            {pricing.boxOldPrice > 0 && (
              <span className="price-old">{formatVND(pricing.boxOldPrice)}</span>
            )}
          </div>
          {pricing.hasCard && pricing.cardPrice > 0 && (
            <div className="price-line price-line-sub">
              <span className="price-label">Card:</span>
              <strong>{formatVND(pricing.cardPrice)}</strong>
            </div>
          )}
        </div>

        <div className="product-actions">
          <Link href={`/products/${pid}`} className="btn btn-outline btn-sm" onClick={handleOpenDetail}>
            Chi tiết
          </Link>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={isSoldOut}
            onClick={() => addToCart(product)}
          >
            {isSoldOut ? 'Hết hàng' : '+ Giỏ hàng'}
          </button>
        </div>
      </div>
    </article>
  );
}
