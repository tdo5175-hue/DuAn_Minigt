'use client';

import Link from 'next/link';
import { formatVND } from '@/lib/types';
import { useStore } from './StoreProvider';

const FREE_SHIP_TARGET = 1000000;

export default function CartDrawer() {
  const { cart, cartCount, cartSubtotal, cartDrawerOpen, closeCartDrawer, updateCartQty, removeFromCart } = useStore();

  if (!cartDrawerOpen) return null;

  const missingForFreeShip = Math.max(0, FREE_SHIP_TARGET - cartSubtotal);
  const progressPct = Math.min(100, Math.round((cartSubtotal / FREE_SHIP_TARGET) * 100));

  return (
    <div className="overlay-backdrop" onClick={closeCartDrawer} role="dialog" aria-modal="true" aria-label="Giỏ hàng nhanh">
      <aside className="cart-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <strong>🛒 Giỏ hàng của bạn ({cartCount})</strong>
          <button type="button" className="btn-icon" onClick={closeCartDrawer} aria-label="Đóng giỏ hàng">
            ✕
          </button>
        </div>

        <div className="drawer-ship-bar">
          {missingForFreeShip === 0 && cartSubtotal > 0 ? (
            <span style={{ color: 'var(--success)', fontWeight: 700 }}>
              🎉 Đã đạt điều kiện MIỄN PHÍ vận chuyển SPX Express!
            </span>
          ) : (
            <span>
              Mua thêm <strong>{formatVND(missingForFreeShip)}</strong> để Free Ship SPX (hoặc nhận GDTT Showroom 0đ).
            </span>
          )}
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
        </div>

        <div className="drawer-body">
          {cart.length === 0 ? (
            <div style={{ textAlign: 'center', color: 'var(--muted)', padding: '36px 12px' }}>
              Giỏ hàng đang trống. Chọn ngay mẫu xe 1:64 yêu thích nhé!
            </div>
          ) : (
            cart.map((item) => (
              <div key={`${item.productId}_${item.packType}`} className="drawer-item">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.imageUrl} alt={item.name} />
                <div className="drawer-item-info">
                  <div className="drawer-item-sku">
                    #{item.sku} • {item.packType === 'card' ? 'VỈ CARD' : 'HỘP BOX'}
                  </div>
                  <div className="drawer-item-name">{item.name}</div>
                  <div className="drawer-item-price">{formatVND(item.unitPrice)}</div>
                  <div className="drawer-qty-row">
                    <button
                      type="button"
                      className="btn-icon"
                      style={{ width: 28, height: 28 }}
                      onClick={() => updateCartQty(item.productId, item.packType, item.quantity - 1)}
                    >
                      −
                    </button>
                    <strong>{item.quantity}</strong>
                    <button
                      type="button"
                      className="btn-icon"
                      style={{ width: 28, height: 28 }}
                      onClick={() => updateCartQty(item.productId, item.packType, item.quantity + 1)}
                    >
                      +
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ marginLeft: 'auto', padding: '2px 6px' }}
                      onClick={() => removeFromCart(item.productId, item.packType)}
                    >
                      Xóa
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="drawer-footer">
          <div className="summary-row" style={{ fontSize: '1rem', fontWeight: 800 }}>
            <span>Tạm tính</span>
            <span style={{ color: 'var(--accent)' }}>{formatVND(cartSubtotal)}</span>
          </div>
          <Link href="/checkout" className="btn btn-primary" style={{ width: '100%' }} onClick={closeCartDrawer}>
            Tiến hành thanh toán PayOS / GDTT →
          </Link>
        </div>
      </aside>
    </div>
  );
}
