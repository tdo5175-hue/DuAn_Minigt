'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { formatVND, getEffectivePrices, resolveImageUrl } from '@/lib/types';
import { useStore } from './StoreProvider';

export default function QuickViewModal() {
  const router = useRouter();
  const { quickViewProduct: p, closeQuickView, addToCart, openCartDrawer } = useStore();
  const [pack, setPack] = useState<'box' | 'card'>('box');
  const [qty, setQty] = useState(1);

  useEffect(() => {
    if (!p) return;
    const pricing = getEffectivePrices(p);
    const isPre = String(p.status || '').toLowerCase() === 'pre_order';
    const sb = Number(p.stockBox ?? p.stock ?? 0);
    setPack(pricing.hasBox && (isPre || sb > 0 || !pricing.hasCard) ? 'box' : pricing.hasCard ? 'card' : 'box');
    setQty(1);
  }, [p]);

  if (!p) return null;

  const pid = Number(p.id || p.productId || 0);
  const pricing = getEffectivePrices(p);
  const isPreOrder = String(p.status || '').toLowerCase() === 'pre_order';
  const stockBox = Number(p.stockBox ?? p.stock ?? 0);
  const stockCard = Number(p.stockCard ?? 0);
  const maxStock = isPreOrder ? 20 : pack === 'card' ? stockCard : stockBox;
  const activePrice = pack === 'card' && pricing.cardPrice > 0 ? pricing.cardPrice : pricing.boxPrice;
  const isOut = !isPreOrder && maxStock <= 0;
  const imgUrl = pack === 'card' && p.cardImageUrl ? resolveImageUrl(p.cardImageUrl) : resolveImageUrl(p.imageUrl);

  return (
    <div className="overlay-backdrop modal-center" onClick={closeQuickView} role="dialog" aria-modal="true" aria-label="Xem nhanh mô hình">
      <div className="quickview-modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="btn-icon modal-close-x" onClick={closeQuickView} aria-label="Đóng">
          ✕
        </button>

        <div className="quickview-grid">
          <div className="detail-gallery">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imgUrl} alt={p.name} />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <span className="sku-chip">#{p.sku}</span>
              <span className="badge badge-info">{p.brand || 'MINI GT'} • {p.scale || '1:64'}</span>
            </div>
            <h3 style={{ margin: 0, fontSize: '1.2rem', lineHeight: 1.3 }}>{p.name}</h3>
            <div style={{ fontSize: '1.45rem', fontWeight: 900, color: 'var(--accent)' }}>
              {formatVND(activePrice)}
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {pricing.hasBox && (
                <button
                  type="button"
                  className={`btn btn-sm ${pack === 'box' ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => {
                    setPack('box');
                    setQty(1);
                  }}
                >
                  📦 Box ({stockBox})
                </button>
              )}
              {pricing.hasCard && (
                <button
                  type="button"
                  className={`btn btn-sm ${pack === 'card' ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => {
                    setPack('card');
                    setQty(1);
                  }}
                >
                  🛡️ Card ({stockCard})
                </button>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>Số lượng:</span>
              <button type="button" className="btn-icon" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1}>
                −
              </button>
              <strong>{qty}</strong>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setQty((q) => Math.min(Math.max(1, maxStock), q + 1))}
                disabled={isOut || qty >= maxStock}
              >
                +
              </button>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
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
                + Thêm vào giỏ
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
                Mua ngay →
              </button>
            </div>

            <Link href={`/products/${pid}`} className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start', paddingLeft: 0 }} onClick={closeQuickView}>
              Xem đầy đủ thông số &amp; đánh giá →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
