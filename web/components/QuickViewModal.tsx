'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { formatVND, getEffectivePrices, resolveImageUrl } from '@/lib/types';
import { useStore } from './StoreProvider';

export default function QuickViewModal() {
  const router = useRouter();
  const { quickViewProduct: p, closeQuickView, addToCart, openCartDrawer, toggleWishlist, isWishlisted } = useStore();
  const [pack, setPack] = useState<'box' | 'card'>('box');
  const [qty, setQty] = useState(1);
  const [imgIdx, setImgIdx] = useState(0);
  const [zoomed, setZoomed] = useState(false);

  const gallery = useMemo(() => {
    if (!p) return [];
    const urls: string[] = [];
    const pushUnique = (u?: string | null) => {
      if (!u) return;
      const resolved = resolveImageUrl(u);
      if (!urls.includes(resolved)) urls.push(resolved);
    };
    pushUnique(p.imageUrl);
    if (Array.isArray(p.images)) p.images.forEach((u) => pushUnique(u));
    pushUnique(p.cardImageUrl);
    return urls.length > 0 ? urls : ['/image/logo-minigt.webp'];
  }, [p]);

  useEffect(() => {
    if (!p) return;
    const pricing = getEffectivePrices(p);
    const isPre = String(p.status || '').toLowerCase() === 'pre_order';
    const sb = Number(p.stockBox ?? p.stock ?? 0);
    setPack(pricing.hasBox && (isPre || sb > 0 || !pricing.hasCard) ? 'box' : pricing.hasCard ? 'card' : 'box');
    setQty(1);
    setImgIdx(0);
    setZoomed(false);
  }, [p]);

  // Hỗ trợ nhấn Escape để đóng Quick View Modal hoặc tắt Zoom
  useEffect(() => {
    if (!p) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (zoomed) setZoomed(false);
        else closeQuickView();
      } else if (e.key === 'ArrowRight' && gallery.length > 1) {
        setImgIdx((i) => (i + 1) % gallery.length);
      } else if (e.key === 'ArrowLeft' && gallery.length > 1) {
        setImgIdx((i) => (i - 1 + gallery.length) % gallery.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [p, zoomed, gallery.length, closeQuickView]);

  if (!p) return null;

  const pid = Number(p.id || p.productId || 0);
  const pricing = getEffectivePrices(p);
  const isPreOrder = String(p.status || '').toLowerCase() === 'pre_order';
  const stockBox = Number(p.stockBox ?? p.stock ?? 0);
  const stockCard = Number(p.stockCard ?? 0);
  const maxStock = isPreOrder ? 20 : pack === 'card' ? stockCard : stockBox;
  const activePrice = pack === 'card' && pricing.cardPrice > 0 ? pricing.cardPrice : pricing.boxPrice;
  const activeOldPrice = pack === 'card' ? pricing.cardOldPrice : pricing.boxOldPrice;
  const isOut = !isPreOrder && maxStock <= 0;
  const wishlisted = isWishlisted(pid);
  const activeImg = gallery[Math.min(imgIdx, gallery.length - 1)];

  const handleSelectPack = (nextPack: 'box' | 'card') => {
    setPack(nextPack);
    setQty(1);
    if (nextPack === 'card' && p.cardImageUrl) {
      const idx = gallery.indexOf(resolveImageUrl(p.cardImageUrl));
      if (idx >= 0) setImgIdx(idx);
    } else if (nextPack === 'box' && p.imageUrl) {
      const idx = gallery.indexOf(resolveImageUrl(p.imageUrl));
      if (idx >= 0) setImgIdx(idx);
    }
  };

  return (
    <div
      className="overlay-backdrop modal-center"
      onClick={closeQuickView}
      role="dialog"
      aria-modal="true"
      aria-label="Xem nhanh mô hình"
    >
      <div className="quickview-modal qv-upgraded" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="btn-icon modal-close-x" onClick={closeQuickView} aria-label="Đóng (Esc)">
          <i className="fa-solid fa-xmark" />
        </button>

        <div className="quickview-grid">
          {/* Left: Multi-image Gallery + Zoom */}
          <div className="qv-gallery-col">
            <div className="detail-gallery qv-stage">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={activeImg} alt={p.name} onClick={() => setZoomed(true)} style={{ cursor: 'zoom-in' }} />

              <span className="qv-img-counter">
                {imgIdx + 1} / {gallery.length}
              </span>

              <button
                type="button"
                className="qv-zoom-btn"
                onClick={() => setZoomed(true)}
                title="Phóng to ảnh"
              >
                <i className="fa-solid fa-magnifying-glass-plus" /> Phóng to
              </button>

              {gallery.length > 1 && (
                <>
                  <button
                    type="button"
                    className="qv-nav-arrow prev"
                    onClick={() => setImgIdx((i) => (i - 1 + gallery.length) % gallery.length)}
                    aria-label="Ảnh trước"
                  >
                    <i className="fa-solid fa-chevron-left" />
                  </button>
                  <button
                    type="button"
                    className="qv-nav-arrow next"
                    onClick={() => setImgIdx((i) => (i + 1) % gallery.length)}
                    aria-label="Ảnh sau"
                  >
                    <i className="fa-solid fa-chevron-right" />
                  </button>
                </>
              )}
            </div>

            {gallery.length > 1 && (
              <div className="thumb-strip">
                {gallery.map((u, i) => (
                  <button
                    key={u}
                    type="button"
                    className={`thumb-btn ${i === imgIdx ? 'active' : ''}`}
                    onClick={() => setImgIdx(i)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={u} alt={`${p.name} ${i + 1}`} />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Info, Pack Switcher, Qty, Commitments */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <span className="sku-chip">#{p.sku}</span>
              <span className="badge badge-info">{p.brand || 'MINI GT'} • {p.scale || '1:64'}</span>
              {isPreOrder ? (
                <span className="badge badge-warn">Pre-Order Cọc 30%</span>
              ) : isOut ? (
                <span className="badge badge-muted">Hết hàng</span>
              ) : (
                <span className="badge badge-success">Sẵn kho ({p.stock})</span>
              )}
            </div>

            <h3 style={{ margin: 0, fontSize: '1.22rem', lineHeight: 1.3 }}>{p.name}</h3>

            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ fontSize: '1.5rem', fontWeight: 900, color: 'var(--accent)' }}>
                {formatVND(activePrice)}
              </div>
              {activeOldPrice > activePrice && (
                <span style={{ textDecoration: 'line-through', color: 'var(--muted)', fontSize: '0.92rem' }}>
                  {formatVND(activeOldPrice)}
                </span>
              )}
              {isPreOrder && (
                <span className="badge badge-warn">
                  Cọc 30%: {formatVND(Math.round((activePrice * 0.3) / 1000) * 1000)}
                </span>
              )}
            </div>

            {p.description && (
              <p className="qv-desc">{p.description}</p>
            )}

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {pricing.hasBox && (
                <button
                  type="button"
                  className={`btn btn-sm ${pack === 'box' ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => handleSelectPack('box')}
                >
                  <i className="fa-solid fa-box" /> Box • {formatVND(pricing.boxPrice)} ({stockBox})
                </button>
              )}
              {pricing.hasCard && (
                <button
                  type="button"
                  className={`btn btn-sm ${pack === 'card' ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => handleSelectPack('card')}
                >
                  <i className="fa-solid fa-shield-halved" /> Card • {formatVND(pricing.cardPrice)} ({stockCard})
                </button>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>Số lượng:</span>
              <button type="button" className="btn-icon" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1}>
                −
              </button>
              <strong style={{ minWidth: 24, textAlign: 'center' }}>{qty}</strong>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setQty((q) => Math.min(Math.max(1, maxStock), q + 1))}
                disabled={isOut || qty >= maxStock}
              >
                +
              </button>
              {!isPreOrder && maxStock > 0 && qty >= maxStock && (
                <span style={{ fontSize: '0.75rem', color: 'var(--warn)', fontWeight: 600 }}>
                  (Tối đa kho hiện có)
                </span>
              )}
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 2 }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={isOut}
                onClick={() => {
                  addToCart(p, pack, qty);
                  closeQuickView();
                  openCartDrawer();
                }}
              >
                <i className="fa-solid fa-cart-plus" /> Thêm vào giỏ
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={isOut}
                onClick={() => {
                  addToCart(p, pack, qty);
                  closeQuickView();
                  router.push('/checkout');
                }}
              >
                <i className="fa-solid fa-bolt" /> Mua ngay
              </button>
              <button
                type="button"
                className={`btn btn-sm ${wishlisted ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => toggleWishlist(p)}
                title={wishlisted ? 'Bỏ yêu thích' : 'Lưu yêu thích'}
              >
                <i className={`${wishlisted ? 'fa-solid' : 'fa-regular'} fa-heart`} />
              </button>
            </div>

            {/* 4 Cam kết chính hãng khớp HTML gốc */}
            <div className="qv-commitments">
              <span><i className="fa-solid fa-certificate" /> 100% Chính hãng TSM-Model</span>
              <span><i className="fa-solid fa-box-open" /> Bọc chống sốc 4 lớp</span>
              <span><i className="fa-solid fa-qrcode" /> VietQR PayOS duyệt 30s</span>
              <span><i className="fa-solid fa-store" /> GDTT Showroom 0đ (7 ngày)</span>
            </div>

            <Link
              href={`/products/${pid}`}
              className="btn btn-ghost btn-sm"
              style={{ alignSelf: 'flex-start', paddingLeft: 0 }}
              onClick={closeQuickView}
            >
              Xem đầy đủ thông số &amp; đánh giá chi tiết →
            </Link>
          </div>
        </div>
      </div>

      {/* Lightbox Zoom toàn màn hình */}
      {zoomed && (
        <div className="qv-lightbox" onClick={() => setZoomed(false)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={activeImg} alt={p.name} onClick={(e) => e.stopPropagation()} />
          <button type="button" className="qv-lightbox-close" onClick={() => setZoomed(false)} aria-label="Thu nhỏ">
            <i className="fa-solid fa-xmark" />
          </button>
        </div>
      )}
    </div>
  );
}
