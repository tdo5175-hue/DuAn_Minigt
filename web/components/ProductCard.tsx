'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { analyticsApi } from '@/lib/api';
import { formatVND, getEffectivePrices, resolveImageUrl, type Product } from '@/lib/types';
import { useStore } from './StoreProvider';

function formatShortPrice(price: number): string {
  if (!price || price <= 0) return '';
  if (price >= 1_000_000) {
    const m = price / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}tr`;
  }
  return `${Math.round(price / 1000)}k`;
}

function getSeriesRibbon(product: Product): { label: string; bg: string } | null {
  if (product.ribbonLabel) {
    return { label: product.ribbonLabel, bg: product.ribbonColor || '#e10600' };
  }
  const hay = `${product.name || ''} ${product.categorySlug || ''} ${product.brand || ''}`.toLowerCase();
  if (hay.includes('lbwk') || hay.includes('lb★') || hay.includes('liberty')) {
    return { label: 'LB★WORKS', bg: '#e10600' };
  }
  if (hay.includes('f1') || hay.includes('formula') || hay.includes('red bull') || hay.includes('verstappen')) {
    return { label: 'F1 RACING', bg: '#dc2626' };
  }
  if (hay.includes('rexy') || hay.includes('roxy') || hay.includes('skeleton') || hay.includes('imsa') || hay.includes('gt3')) {
    return { label: 'GT3 IMSA', bg: '#0284c7' };
  }
  if (hay.includes('pop race') || hay.includes('poprace') || hay.includes('secret') || hay.includes('chase')) {
    return { label: 'SECRET 1/24', bg: '#b45309' };
  }
  return null;
}

export default function ProductCard({ product }: { product: Product }) {
  const router = useRouter();
  const { addToCart, openQuickView, openCartDrawer, toggleWishlist, isWishlisted } = useStore();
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
  const wishlisted = isWishlisted(pid);

  const galleryCount = useMemo(() => {
    const set = new Set<string>();
    if (product.imageUrl) set.add(product.imageUrl);
    if (product.cardImageUrl) set.add(product.cardImageUrl);
    if (Array.isArray(product.images)) product.images.forEach((img) => img && set.add(img));
    return set.size;
  }, [product.imageUrl, product.cardImageUrl, product.images]);

  const thumbUrl =
    selectedPack === 'card' && product.cardImageUrl
      ? resolveImageUrl(product.cardImageUrl)
      : resolveImageUrl(product.imageUrl);

  const seriesRibbon = useMemo(() => getSeriesRibbon(product), [product]);
  const carNo = product.carNumber || (product.sku || '').replace(/\D+/g, '').replace(/^0+/, '');
  const boxOutCardIn = !isPreOrder && pricing.hasBox && pricing.hasCard && stockBox <= 0 && stockCard > 0;
  const savingsAmount = activeOldPrice > activePrice ? activeOldPrice - activePrice : 0;

  const handleOpenDetail = () => {
    if (pid > 0) analyticsApi.trackClick(pid);
  };

  return (
    <article className="product-card">
      <div className="product-thumb-wrap">
        <Link href={`/products/${pid}`} className="product-thumb-link" onClick={handleOpenDetail}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={thumbUrl} alt={product.name} className="product-thumb" loading="lazy" />
        </Link>

        {/* Top-left: Status + NEW + Discount */}
        <div className="product-badges">
          {isPreOrder ? (
            <span className="badge badge-warn"><i className="fa-regular fa-clock" /> Pre-Order</span>
          ) : isAllSoldOut ? (
            <span className="badge badge-muted">Hết hàng</span>
          ) : (
            <span className="badge badge-success"><i className="fa-solid fa-circle-check" /> Sẵn ({product.stock})</span>
          )}
          {product.isNew && <span className="badge badge-new">NEW</span>}
          {pricing.discountPercent > 0 && (
            <span className="badge badge-discount">-{pricing.discountPercent}%</span>
          )}
        </div>

        {/* Top-right: Series tag + Wishlist heart button */}
        <div className="product-top-right">
          {seriesRibbon && (
            <span className="series-ribbon" style={{ background: seriesRibbon.bg }}>
              {seriesRibbon.label}
            </span>
          )}
          <button
            type="button"
            className={`wishlist-heart-btn ${wishlisted ? 'active' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              toggleWishlist(product);
            }}
            title={wishlisted ? 'Bỏ khỏi xe yêu thích' : 'Lưu vào xe yêu thích'}
            aria-label="Yêu thích"
          >
            <i className={`${wishlisted ? 'fa-solid' : 'fa-regular'} fa-heart`} />
          </button>
        </div>

        {/* Bottom-left: Car number + photo count */}
        <div className="product-stage-bl">
          {carNo && <span className="stage-chip-dark">▶ {carNo}</span>}
          {galleryCount > 1 && (
            <span className="stage-chip-light">
              <i className="fa-regular fa-images" /> {galleryCount}
            </span>
          )}
        </div>

        {/* Bottom-right: Pack type indicator */}
        <span className={`stage-pack-badge ${selectedPack === 'card' ? 'is-card' : 'is-box'}`}>
          {selectedPack === 'card' ? 'CARD BLISTER' : 'BOX SEAL'}
        </span>

        {/* Hover blur overlay với 2 nút Chi tiết & Mua ngay (Khớp HTML gốc) */}
        <div className="product-hover-overlay">
          <button
            type="button"
            className="btn-stage-glass"
            onClick={() => {
              handleOpenDetail();
              openQuickView(product);
            }}
          >
            <i className="fa-regular fa-eye" /> Chi tiết
          </button>
          <button
            type="button"
            className="btn-stage-buy"
            disabled={isPackSoldOut}
            onClick={() => {
              addToCart(product, selectedPack);
              router.push('/checkout');
            }}
          >
            <i className="fa-solid fa-bag-shopping" /> {isPackSoldOut ? 'Hết hàng' : 'Mua ngay'}
          </button>
        </div>
      </div>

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
              className={`pack-pill ${selectedPack === 'box' ? 'active' : ''} ${!isPreOrder && stockBox <= 0 ? 'is-empty' : ''}`}
              onClick={() => setSelectedPack('box')}
            >
              <span><i className="fa-solid fa-box" /> Box {!isPreOrder && stockBox <= 0 ? '(Hết)' : `(${stockBox})`}</span>
              <b>{formatShortPrice(pricing.boxPrice)}</b>
            </button>
            <button
              type="button"
              className={`pack-pill ${selectedPack === 'card' ? 'active' : ''} ${!isPreOrder && stockCard <= 0 ? 'is-empty' : ''}`}
              onClick={() => setSelectedPack('card')}
            >
              <span><i className="fa-solid fa-shield-halved" /> Card {!isPreOrder && stockCard <= 0 ? '(Hết)' : `(${stockCard})`}</span>
              <b>{formatShortPrice(pricing.cardPrice)}</b>
            </button>
          </div>
        ) : (
          <div className="pack-single-tag">
            <i className={`fa-solid ${pricing.hasCard && !pricing.hasBox ? 'fa-shield-halved' : 'fa-box'}`} />{' '}
            {pricing.hasCard && !pricing.hasBox ? 'Phiên bản Vỉ Card Blister' : 'Phiên bản Hộp Giấy Box Seal'}
          </div>
        )}

        <div className="price-stack">
          <div className="price-line">
            <strong className="price-main">{formatVND(activePrice)}</strong>
            {activeOldPrice > 0 && <span className="price-old">{formatVND(activeOldPrice)}</span>}
          </div>
          {isPreOrder ? (
            <div className="preorder-deposit-hint">
              Cọc giữ slot 30%: <strong>{formatVND(Math.round((activePrice * 0.3) / 1000) * 1000)}</strong>
            </div>
          ) : boxOutCardIn ? (
            <div className="stock-smart-hint">
              <i className="fa-solid fa-circle-info" /> Hết Box • Còn {stockCard} vỉ Card sẵn kho
            </div>
          ) : savingsAmount > 0 ? (
            <div className="save-hint">
              Tiết kiệm trực tiếp {formatVND(savingsAmount)}
            </div>
          ) : null}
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
