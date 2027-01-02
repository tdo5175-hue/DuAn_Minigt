'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { extractErrorMessage, productsApi } from '@/lib/api';
import { formatVND, getEffectivePrices, resolveImageUrl, type Product } from '@/lib/types';
import { useStore } from '@/components/StoreProvider';
import ProductCard from '@/components/ProductCard';

interface ProductReview {
  id?: number;
  user_name?: string;
  userName?: string;
  fullName?: string;
  rating: number;
  comment?: string;
  created_at?: string;
  createdAt?: string;
}

type ProductWithReviews = Product & { reviews?: ProductReview[] };

export default function ProductDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { addToCart, openCartDrawer, toggleWishlist, isWishlisted, openAiChat, user, pushToast } = useStore();

  const [product, setProduct] = useState<ProductWithReviews | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [packType, setPackType] = useState<'box' | 'card'>('box');
  const [qty, setQty] = useState(1);
  const [imgIdx, setImgIdx] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadProduct = async (id: string) => {
    const item = (await productsApi.getOne(id)) as ProductWithReviews;
    setProduct(item);
    return item;
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoading(true);
        const item = (await productsApi.getOne(params.id)) as ProductWithReviews;
        if (!active) return;
        setProduct(item);
        const pricing = getEffectivePrices(item);
        const defaultPack: 'box' | 'card' =
          pricing.hasBox && (Number(item.stockBox ?? item.stock ?? 0) > 0 || item.status === 'pre_order' || !pricing.hasCard)
            ? 'box'
            : pricing.hasCard
            ? 'card'
            : 'box';
        setPackType(defaultPack);
        setImgIdx(0);
        setQty(1);

        // Tải gợi ý 4 xe cùng danh mục / hãng
        productsApi
          .list({ pageSize: 40 })
          .then((res) => {
            if (!active) return;
            const curId = Number(item.id || item.productId || 0);
            const others = (res.items || []).filter((x) => x.isActive !== false && Number(x.id || x.productId) !== curId);
            const sameCat = others.filter(
              (x) =>
                (item.categorySlug && x.categorySlug === item.categorySlug) ||
                (item.brand && x.brand === item.brand)
            );
            const picks = [...sameCat, ...others.filter((x) => !sameCat.includes(x))].slice(0, 4);
            setRelated(picks);
          })
          .catch(() => {});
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
    const urls: string[] = [];
    const pushUnique = (u?: string | null) => {
      if (!u) return;
      const r = resolveImageUrl(u);
      if (!urls.includes(r)) urls.push(r);
    };
    pushUnique(product.imageUrl);
    if (Array.isArray(product.images)) product.images.forEach((u) => pushUnique(u));
    pushUnique(product.cardImageUrl);
    return urls.length > 0 ? urls : ['/image/logo-minigt.webp'];
  }, [product]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && zoomed) setZoomed(false);
      else if (e.key === 'ArrowRight' && gallery.length > 1) setImgIdx((i) => (i + 1) % gallery.length);
      else if (e.key === 'ArrowLeft' && gallery.length > 1) setImgIdx((i) => (i - 1 + gallery.length) % gallery.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoomed, gallery.length]);

  if (loading) {
    return (
      <div className="container">
        <div className="panel" style={{ textAlign: 'center', color: 'var(--muted)', padding: 48 }}>
          <i className="fa-solid fa-spinner fa-spin" style={{ marginRight: 8 }} /> Đang tải chi tiết mô hình 1:64...
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="container">
        <div className="panel" style={{ textAlign: 'center', padding: 40 }}>
          <p>{error || 'Không tìm thấy mô hình'}</p>
          <Link href="/" className="btn btn-primary">
            ← Quay lại cửa hàng
          </Link>
        </div>
      </div>
    );
  }

  const pid = Number(product.id || product.productId || 0);
  const pricing = getEffectivePrices(product);
  const isPreOrder = String(product.status || '').toLowerCase() === 'pre_order';
  const stockBox = Number(product.stockBox ?? product.stock ?? 0);
  const stockCard = Number(product.stockCard ?? 0);
  const maxStock = isPreOrder ? 20 : packType === 'card' ? stockCard : stockBox;
  const activePrice = packType === 'card' && pricing.cardPrice > 0 ? pricing.cardPrice : pricing.boxPrice;
  const activeOldPrice = packType === 'card' ? pricing.cardOldPrice : pricing.boxOldPrice;
  const isOut = !isPreOrder && maxStock <= 0;
  const wishlisted = isWishlisted(pid);
  const activeImg = gallery[Math.min(imgIdx, gallery.length - 1)];
  const reviewsList = Array.isArray(product.reviews) ? product.reviews : [];

  const switchPack = (nextPack: 'box' | 'card') => {
    setPackType(nextPack);
    setQty(1);
    if (nextPack === 'card' && product.cardImageUrl) {
      const idx = gallery.indexOf(resolveImageUrl(product.cardImageUrl));
      if (idx >= 0) setImgIdx(idx);
    } else if (nextPack === 'box' && product.imageUrl) {
      const idx = gallery.indexOf(resolveImageUrl(product.imageUrl));
      if (idx >= 0) setImgIdx(idx);
    }
  };

  return (
    <div className="container">
      {/* Breadcrumb */}
      <nav className="breadcrumb-bar" aria-label="Breadcrumb">
        <Link href="/">Trang chủ</Link>
        <i className="fa-solid fa-chevron-right" />
        <Link href="/#catalog">{product.categoryName || 'Kho xe 1:64'}</Link>
        <i className="fa-solid fa-chevron-right" />
        <span>#{product.sku}</span>
      </nav>

      <div className="panel two-col">
        {/* Left: Interactive Gallery with Counter, Arrows & Lightbox */}
        <div>
          <div className="detail-gallery qv-stage">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={activeImg} alt={product.name} onClick={() => setZoomed(true)} style={{ cursor: 'zoom-in' }} />
            <span className="qv-img-counter">
              {imgIdx + 1} / {gallery.length}
            </span>
            <button type="button" className="qv-zoom-btn" onClick={() => setZoomed(true)}>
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
              {gallery.map((u, idx) => (
                <button
                  key={u}
                  type="button"
                  className={`thumb-btn ${idx === imgIdx ? 'active' : ''}`}
                  onClick={() => setImgIdx(idx)}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={u} alt={`${product.name} ${idx + 1}`} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Collector Purchase Box */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="sku-chip">#{product.sku}</span>
            <span className="badge badge-info">{product.brand || 'MINI GT'} • {product.scale || '1:64'}</span>
            {isPreOrder ? (
              <span className="badge badge-warn"><i className="fa-regular fa-clock" /> Pre-Order (Cọc 30%)</span>
            ) : (
              <span className={`badge ${isOut ? 'badge-muted' : 'badge-success'}`}>
                {isOut ? 'Hết hàng' : `Sẵn kho ${maxStock} chiếc (${packType.toUpperCase()})`}
              </span>
            )}
          </div>

          <h1 style={{ margin: 0, fontSize: '1.5rem', lineHeight: 1.3 }}>{product.name}</h1>

          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
            <strong style={{ fontSize: '1.75rem', color: 'var(--accent)', fontWeight: 900 }}>
              {formatVND(activePrice)}
            </strong>
            {activeOldPrice > activePrice && (
              <span style={{ textDecoration: 'line-through', color: 'var(--muted)', fontSize: '1rem' }}>
                {formatVND(activeOldPrice)}
              </span>
            )}
            {pricing.discountPercent > 0 && (
              <span className="badge badge-discount">-{pricing.discountPercent}%</span>
            )}
            {isPreOrder && (
              <span className="badge badge-warn">
                Cọc giữ slot 30%: {formatVND(Math.round((activePrice * 0.3) / 1000) * 1000)}
              </span>
            )}
          </div>

          <div>
            <div style={{ fontSize: '0.84rem', fontWeight: 700, marginBottom: 8 }}>Chọn phiên bản đóng gói:</div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {pricing.hasBox && (
                <button
                  type="button"
                  className={`btn btn-sm ${packType === 'box' ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => switchPack('box')}
                >
                  <i className="fa-solid fa-box" /> Hộp Box ({formatVND(pricing.boxPrice)}) • Tồn: {stockBox}
                </button>
              )}
              {pricing.hasCard && (
                <button
                  type="button"
                  className={`btn btn-sm ${packType === 'card' ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => switchPack('card')}
                >
                  <i className="fa-solid fa-shield-halved" /> Vỉ Card ({formatVND(pricing.cardPrice)}) • Tồn: {stockCard}
                </button>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.86rem', fontWeight: 600 }}>Số lượng:</span>
            <button type="button" className="btn-icon" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1}>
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
              <small style={{ color: 'var(--warn)', fontWeight: 700 }}>
                Đã đạt số lượng tối đa shop có ({maxStock})
              </small>
            )}
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 2 }}>
            <button
              type="button"
              className="btn btn-outline"
              disabled={isOut}
              onClick={() => {
                addToCart(product, packType, qty);
                openCartDrawer();
              }}
            >
              <i className="fa-solid fa-cart-plus" /> Thêm vào giỏ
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
              <i className="fa-solid fa-bolt" /> Mua ngay / PayOS →
            </button>
            <button
              type="button"
              className={`btn ${wishlisted ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => toggleWishlist(product)}
              title={wishlisted ? 'Bỏ yêu thích' : 'Lưu vào xe mơ ước'}
            >
              <i className={`${wishlisted ? 'fa-solid' : 'fa-regular'} fa-heart`} />
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={openAiChat}>
              <i className="fa-solid fa-robot" /> Hỏi Bé Bot AI
            </button>
          </div>

          {/* 4 Cam kết chính hãng */}
          <div className="qv-commitments">
            <span><i className="fa-solid fa-certificate" /> 100% Chính hãng TSM-Model</span>
            <span><i className="fa-solid fa-box-open" /> Bọc chống sốc 4 lớp SPX</span>
            <span><i className="fa-solid fa-qrcode" /> VietQR PayOS duyệt 30 giây</span>
            <span><i className="fa-solid fa-store" /> GDTT Showroom 0đ (giữ 7 ngày)</span>
          </div>

          {/* Bảng thông số kỹ thuật */}
          <div className="spec-table-grid">
            <div><span>Mã SKU</span><strong>#{product.sku}</strong></div>
            <div><span>Hãng sản xuất</span><strong>{product.brand || 'MINI GT'}</strong></div>
            <div><span>Tỷ lệ</span><strong>{product.scale || '1:64 (~7.3 cm)'}</strong></div>
            <div><span>Chất liệu</span><strong>Hợp kim Die-cast + Lốp cao su</strong></div>
            {product.expectedDelivery && (
              <div><span>Dự kiến về hàng</span><strong>{product.expectedDelivery}</strong></div>
            )}
            {product.editionNote && (
              <div><span>Ghi chú phiên bản</span><strong>{product.editionNote}</strong></div>
            )}
          </div>

          {product.description && (
            <div style={{ fontSize: '0.9rem', color: 'var(--muted)', whiteSpace: 'pre-line', lineHeight: 1.6 }}>
              {product.description}
            </div>
          )}
        </div>
      </div>

      {/* Đánh giá từ cộng đồng */}
      <section className="panel" style={{ marginTop: 20 }}>
        <h3 style={{ marginTop: 0 }}>
          <i className="fa-solid fa-star" style={{ color: '#f59e0b' }} /> Đánh giá từ người chơi 1:64 ({reviewsList.length})
        </h3>

        {reviewsList.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 18 }}>
            {reviewsList.map((rv, idx) => (
              <div key={rv.id || idx} className="review-card-item">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong>{rv.userName || rv.user_name || rv.fullName || 'Hội viên 1:64'}</strong>
                  <span style={{ color: '#f59e0b', fontSize: '0.84rem' }}>
                    {'★'.repeat(Math.max(1, Math.min(5, Number(rv.rating || 5))))}
                  </span>
                </div>
                {rv.comment && <p style={{ margin: '4px 0 0', fontSize: '0.88rem', color: 'var(--muted)' }}>{rv.comment}</p>}
              </div>
            ))}
          </div>
        )}

        {user ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSubmittingReview(true);
              try {
                await productsApi.addReview(pid, rating, reviewComment.trim());
                setReviewComment('');
                pushToast('Cảm ơn bạn đã gửi đánh giá sản phẩm!', 'success');
                await loadProduct(params.id).catch(() => {});
              } catch (err) {
                pushToast(extractErrorMessage(err, 'Không gửi được đánh giá'), 'error');
              } finally {
                setSubmittingReview(false);
              }
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 560 }}
          >
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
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

      {/* Gợi ý xe liên quan */}
      {related.length > 0 && (
        <section style={{ marginTop: 28 }}>
          <div className="section-head">
            <div>
              <div className="section-kicker">GỢI Ý SƯU TẦM CÙNG PHÂN KHÚC</div>
              <h2>Có thể bạn cũng quan tâm</h2>
            </div>
            <Link href="/#catalog" className="btn btn-outline btn-sm">
              Xem tất cả →
            </Link>
          </div>
          <div className="product-grid">
            {related.map((p) => (
              <ProductCard key={p.id || p.productId || p.sku} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Fullscreen Lightbox */}
      {zoomed && (
        <div className="qv-lightbox" onClick={() => setZoomed(false)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={activeImg} alt={product.name} onClick={(e) => e.stopPropagation()} />
          <button type="button" className="qv-lightbox-close" onClick={() => setZoomed(false)} aria-label="Thu nhỏ">
            <i className="fa-solid fa-xmark" />
          </button>
        </div>
      )}
    </div>
  );
}
