'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { extractErrorMessage, productsApi } from '@/lib/api';
import { formatVND, getEffectivePrices, resolveImageUrl, type Product } from '@/lib/types';
import { useStore } from '@/components/StoreProvider';

export default function ProductDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { addToCart, user, pushToast } = useStore();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [packType, setPackType] = useState<'box' | 'card'>('box');
  const [qty, setQty] = useState(1);
  const [activeImg, setActiveImg] = useState('');
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoading(true);
        const item = await productsApi.getOne(params.id);
        if (!active) return;
        setProduct(item);
        const pricing = getEffectivePrices(item);
        const defaultPack: 'box' | 'card' =
          pricing.hasBox && (Number(item.stockBox ?? item.stock ?? 0) > 0 || item.status === 'pre_order')
            ? 'box'
            : pricing.hasCard
            ? 'card'
            : 'box';
        setPackType(defaultPack);
        setActiveImg(resolveImageUrl(item.imageUrl));
      } catch (err) {
        if (active) setError(extractErrorMessage(err, 'Không tìm thấy sản phẩm'));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [params.id]);

  const gallery = useMemo(() => {
    if (!product) return [];
    const urls = new Set<string>();
    if (product.imageUrl) urls.add(resolveImageUrl(product.imageUrl));
    if (product.cardImageUrl) urls.add(resolveImageUrl(product.cardImageUrl));
    if (Array.isArray(product.images)) {
      for (const u of product.images) if (u) urls.add(resolveImageUrl(u));
    }
    return Array.from(urls);
  }, [product]);

  if (loading) {
    return (
      <div className="container">
        <div className="panel" style={{ textAlign: 'center', color: 'var(--muted)' }}>
          Đang tải chi tiết mô hình...
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="container">
        <div className="panel" style={{ textAlign: 'center' }}>
          <p>{error || 'Không tìm thấy mô hình'}</p>
          <Link href="/" className="btn btn-primary">
            ← Quay lại cửa hàng
          </Link>
        </div>
      </div>
    );
  }

  const pricing = getEffectivePrices(product);
  const isPreOrder = String(product.status || '').toLowerCase() === 'pre_order';
  const stockBox = Number(product.stockBox ?? product.stock ?? 0);
  const stockCard = Number(product.stockCard ?? 0);
  const maxStock = isPreOrder ? 20 : packType === 'card' ? stockCard : stockBox;
  const activePrice = packType === 'card' && pricing.cardPrice > 0 ? pricing.cardPrice : pricing.boxPrice;
  const isOut = !isPreOrder && maxStock <= 0;

  return (
    <div className="container">
      <div style={{ marginBottom: 14 }}>
        <Link href="/" className="btn btn-ghost btn-sm">
          ← Quay lại danh sách xe
        </Link>
      </div>

      <div className="panel two-col">
        <div>
          <div className="detail-gallery">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={activeImg || resolveImageUrl(product.imageUrl)} alt={product.name} />
          </div>
          {gallery.length > 1 && (
            <div className="thumb-strip">
              {gallery.map((u) => (
                <button
                  key={u}
                  type="button"
                  className={`thumb-btn ${activeImg === u ? 'active' : ''}`}
                  onClick={() => setActiveImg(u)}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={u} alt="Ảnh xe" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="sku-chip">#{product.sku}</span>
            <span className="badge badge-info">{product.brand || 'MINI GT'} • {product.scale || '1:64'}</span>
            {isPreOrder ? (
              <span className="badge badge-warn">Pre-Order (Cọc 30%)</span>
            ) : (
              <span className={`badge ${isOut ? 'badge-muted' : 'badge-success'}`}>
                {isOut ? 'Hết hàng' : `Còn ${maxStock} chiếc (${packType.toUpperCase()})`}
              </span>
            )}
          </div>

          <h1 style={{ margin: 0, fontSize: '1.45rem', lineHeight: 1.3 }}>{product.name}</h1>

          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <strong style={{ fontSize: '1.65rem', color: 'var(--accent)' }}>{formatVND(activePrice)}</strong>
            {pricing.discountPercent > 0 && (
              <span className="badge badge-danger">Giảm {pricing.discountPercent}%</span>
            )}
          </div>

          <div>
            <div style={{ fontSize: '0.84rem', fontWeight: 700, marginBottom: 8 }}>Chọn phiên bản đóng gói:</div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {pricing.hasBox && (
                <button
                  type="button"
                  className={`btn btn-sm ${packType === 'box' ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => {
                    setPackType('box');
                    setQty(1);
                    if (product.imageUrl) setActiveImg(resolveImageUrl(product.imageUrl));
                  }}
                >
                  📦 Hộp Box ({formatVND(pricing.boxPrice)}) • Tồn: {stockBox}
                </button>
              )}
              {pricing.hasCard && (
                <button
                  type="button"
                  className={`btn btn-sm ${packType === 'card' ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => {
                    setPackType('card');
                    setQty(1);
                    if (product.cardImageUrl) setActiveImg(resolveImageUrl(product.cardImageUrl));
                  }}
                >
                  🛡️ Vỉ Card ({formatVND(pricing.cardPrice)}) • Tồn: {stockCard}
                </button>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: '0.86rem', fontWeight: 600 }}>Số lượng:</span>
            <button
              type="button"
              className="btn-icon"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              disabled={qty <= 1}
            >
              −
            </button>
            <strong style={{ minWidth: 28, textAlign: 'center' }}>{qty}</strong>
            <button
              type="button"
              className="btn-icon"
              onClick={() => setQty((q) => Math.min(Math.max(1, maxStock), q + 1))}
              disabled={isOut || qty >= maxStock}
            >
              +
            </button>
            {!isPreOrder && maxStock > 0 && qty >= maxStock && (
              <small style={{ color: 'var(--warn)', fontWeight: 600 }}>
                Đã đạt số lượng tối đa shop có ({maxStock})
              </small>
            )}
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 4 }}>
            <button
              type="button"
              className="btn btn-outline"
              disabled={isOut}
              onClick={() => addToCart(product, packType, qty)}
            >
              + Thêm vào giỏ hàng
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={isOut}
              onClick={() => {
                addToCart(product, packType, qty);
                router.push('/checkout');
              }}
            >
              Mua ngay / Thanh toán PayOS →
            </button>
          </div>

          <div
            style={{
              padding: 12,
              borderRadius: 10,
              background: 'var(--surface-alt)',
              border: '1px solid var(--border)',
              fontSize: '0.86rem',
            }}
          >
            <div>✅ Cam kết 100% chính hãng nguyên seal (TSM-Model / MINI GT / Pop Race).</div>
            <div>🏪 Hỗ trợ GDTT trực tiếp tại Showroom Biên Hòa (0đ ship, giữ tối đa 7 ngày) hoặc SPX Express toàn quốc.</div>
          </div>

          {product.description && (
            <div style={{ fontSize: '0.9rem', color: 'var(--muted)', whiteSpace: 'pre-line' }}>
              {product.description}
            </div>
          )}
        </div>
      </div>

      <section className="panel" style={{ marginTop: 20 }}>
        <h3 style={{ marginTop: 0 }}>⭐ Đánh giá từ người chơi 1:64</h3>
        {user ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSubmittingReview(true);
              try {
                await productsApi.addReview(Number(product.id || product.productId), rating, reviewComment.trim());
                setReviewComment('');
                pushToast('Cảm ơn bạn đã gửi đánh giá sản phẩm!', 'success');
              } catch (err) {
                pushToast(extractErrorMessage(err, 'Không gửi được đánh giá'), 'error');
              } finally {
                setSubmittingReview(false);
              }
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 560 }}
          >
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  className={`chip-btn ${rating >= star ? 'active' : ''}`}
                  onClick={() => setRating(star)}
                >
                  ★ {star}
                </button>
              ))}
            </div>
            <textarea
              className="textarea"
              rows={2}
              placeholder="Chia sẻ cảm nhận về độ hoàn thiện sơn, tem, hộp xe..."
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
            />
            <button type="submit" className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }} disabled={submittingReview}>
              {submittingReview ? 'Đang gửi...' : 'Gửi đánh giá'}
            </button>
          </form>
        ) : (
          <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.9rem' }}>
            <Link href="/login" style={{ color: 'var(--accent)', fontWeight: 700 }}>
              Đăng nhập hội viên
            </Link>{' '}
            để gửi đánh giá sao cho mẫu xe này.
          </p>
        )}
      </section>
    </div>
  );
}
