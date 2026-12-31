'use client';

import Link from 'next/link';
import { useState } from 'react';
import { analyticsApi } from '@/lib/api';
import { formatVND, getEffectivePrices, resolveImageUrl, type Product } from '@/lib/types';
import { useStore } from './StoreProvider';

export default function ProductCard({ product }: { product: Product }) {
  const { addToCart, openQuickView, openCartDrawer } = useStore();
  const pid = Number(product.id || product.productId || 0);
  const pricing = getEffectivePrices(product);
  const status = String(product.status || 'in_stock').toLowerCase();
  const isPreOrder = status === 'pre_order';
  const stockBox = Number(product.stockBox ?? product.stock ?? 0);
  const stockCard = Number(product.stockCard ?? 0);

  const defaultPack: 'box' | 'card' =
    pricing.hasBox && (isPreOrder || stockBox > 0 || !pricing.hasCard)
      ? 'box'
      : pricing.hasCard
      ? 'card'
      : 'box';

  const [selectedPack, setSelectedPack] = useState<'box' | 'card'>(defaultPack);
  const activeStock = isPreOrder ? 99 : selectedPack === 'card' ? stockCard : stockBox;
  const activePrice = selectedPack === 'card' && pricing.cardPrice > 0 ? pricing.cardPrice : pricing.boxPrice;
  const activeOldPrice = selectedPack === 'card' ? pricing.cardOldPrice : pricing.boxOldPrice;
  const isPackSoldOut = !isPreOrder && activeStock <= 0;
  const isAllSoldOut = status === 'sold_out' || (!isPreOrder && Number(product.stock || 0) <= 0);

  const thumbUrl =
    selectedPack === 'card' && product.cardImageUrl
      ? resolveImageUrl(product.cardImageUrl)
      : resolveImageUrl(product.imageUrl);

  const handleOpenDetail = () => {
    if (pid > 0) analyticsApi.trackClick(pid);
  };

  return (
    <article className="product-card">
      <Link href={`/products/${pid}`} className="product-thumb-wrap" onClick={handleOpenDetail}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={thumbUrl} alt={product.name} className="product-thumb" loading="lazy" />

        {pricing.discountPercent > 0 && (
          <span className="discount-ribbon">-{pricing.discountPercent}%</span>
        )}

        <div className="product-badges">
          {isPreOrder ? (
            <span className="badge badge-warn"><i className="fa-regular fa-clock" /> Pre-Order</span>
          ) : isAllSoldOut ? (
            <span className="badge badge-muted">Hết hàng</span>
          ) : (
            <span className="badge badge-success"><i className="fa-solid fa-circle-check" /> Sẵn ({product.stock})</span>
          )}
          {product.isNew && <span className="badge badge-new">NEW</span>}
        </div>
      </Link>

      <div className="product-body">
        <div className="product-sku-row">
          <span className="sku-chip">#{product.sku}</span>
          <span className="brand-chip">{product.brand || 'MINI GT'} • {product.scale || '1:64'}</span>
        </div>

        <Link href={`/products/${pid}`} className="product-title" onClick={handleOpenDetail}>
          {product.name}
        </Link>

        {pricing.hasBox && pricing.hasCard ? (
          <div className="pack-toggle-row">
            <button
              type="button"
              className={`pack-pill ${selectedPack === 'box' ? 'active' : ''}`}
              onClick={() => setSelectedPack('box')}
            >
              <i className="fa-solid fa-box" /> Box {!isPreOrder && stockBox <= 0 ? '(Hết)' : `(${stockBox})`}
            </button>
            <button
              type="button"
              className={`pack-pill ${selectedPack === 'card' ? 'active' : ''}`}
              onClick={() => setSelectedPack('card')}
            >
              <i className="fa-solid fa-shield-halved" /> Card {!isPreOrder && stockCard <= 0 ? '(Hết)' : `(${stockCard})`}
            </button>
          </div>
        ) : (
          <div className="pack-single-tag">
            <i className={`fa-solid ${pricing.hasCard && !pricing.hasBox ? 'fa-shield-halved' : 'fa-box'}`} />{' '}
            {pricing.hasCard && !pricing.hasBox ? 'Phiên bản Vỉ Card' : 'Phiên bản Hộp Giấy Box'}
          </div>
        )}

        <div className="price-stack">
          <div className="price-line">
            <strong className="price-main">{formatVND(activePrice)}</strong>
            {activeOldPrice > 0 && <span className="price-old">{formatVND(activeOldPrice)}</span>}
          </div>
          {isPreOrder && (
            <div className="preorder-deposit-hint">
              Cọc giữ slot 30%: <strong>{formatVND(Math.round((activePrice * 0.3) / 1000) * 1000)}</strong>
            </div>
          )}
        </div>

        <div className="product-actions">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              handleOpenDetail();
              openQuickView(product);
            }}
          >
            <i className="fa-regular fa-eye" /> Nhanh
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={isPackSoldOut}
            onClick={() => {
              addToCart(product, selectedPack);
              openCartDrawer();
            }}
          >
            <i className="fa-solid fa-cart-plus" /> {isPackSoldOut ? 'Hết bản này' : 'Thêm giỏ'}
          </button>
        </div>
      </div>
    </article>
  );
}
