'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { resolveImageUrl, type HeroBannersConfig, type HeroSlide } from '@/lib/types';

const FALLBACK_SLIDES: HeroSlide[] = [
  {
    id: 'fallback_lbwk',
    type: 'spotlight',
    enabled: true,
    bg_image: 'image/s15_lbwk_live.jpg',
    product_image: 'image/Minigt_s15chop_lbwk.jpg',
    badge: 'LIBERTY WALK OFFICIAL LICENSED',
    title: 'NISSAN SILVIA S15 LB-SUPER SILHOUETTE',
    desc: 'Phiên bản độ thân rộng Widebody chính thức từ LB★WORKS Japan tỷ lệ 1:64. Đầy đủ bản Hộp Giấy (Box) và Vỉ Nhựa (Blister Card) tại MINI GT Store Biên Hòa.',
    product_id: 10,
    sku: 'MGT00465',
    btn1_label: 'Khám phá kho xe 1:64 →',
    btn1_action: 'scroll_catalog',
    btn2_label: 'Tra cứu đơn hàng',
    btn2_action: 'orders',
  },
  {
    id: 'fallback_f1',
    type: 'spotlight',
    enabled: true,
    bg_image: 'image/f1-redbull-live.webp',
    product_image: 'image/f1_redbull.jpg',
    badge: 'OFFICIAL FORMULA 1 COLLECTION',
    title: 'ORACLE RED BULL RACING F1 — MAX VERSTAPPEN #1',
    desc: 'Mô hình xe đua Công thức 1 bản quyền chính hãng MINI GT 1:64 — hỗ trợ thanh toán VietQR PayOS 24/7 hoặc GDTT nhận xe trực tiếp tại Showroom Biên Hòa.',
    product_id: 4,
    sku: 'MGT00550',
    btn1_label: 'Xem xe F1 ngay →',
    btn1_action: 'open_product',
    btn1_value: '4',
    btn2_label: 'Giỏ & Thanh toán',
    btn2_action: 'checkout',
  },
];

export default function HeroBannerSlider({ config }: { config?: HeroBannersConfig | null }) {
  const slides = useMemo(() => {
    const raw = Array.isArray(config?.slides)
      ? config!.slides.filter((s) => s && s.enabled !== false)
      : [];
    return raw.length > 0 ? raw : FALLBACK_SLIDES;
  }, [config]);

  const autoplaySec = Math.max(3, Math.min(20, Number(config?.autoplay_seconds || 6)));
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const safeIndex = index >= slides.length ? 0 : index;
  const slide = slides[safeIndex];

  useEffect(() => {
    if (paused || slides.length <= 1) return;
    const timer = setInterval(() => {
      if (document.hidden) return;
      setIndex((i) => (i + 1) % slides.length);
    }, autoplaySec * 1000);
    return () => clearInterval(timer);
  }, [paused, slides.length, autoplaySec]);

  const prev = () => setIndex((i) => (i - 1 + slides.length) % slides.length);
  const next = () => setIndex((i) => (i + 1) % slides.length);

  const resolveSlideHref = (action?: string, value?: string, fallbackProductId?: number): string => {
    if (action === 'open_product' || action === 'buy_product') {
      const pid = value || fallbackProductId;
      return pid ? `/products/${pid}` : '#catalog';
    }
    if (action === 'orders') return '/orders';
    if (action === 'checkout') return '/checkout';
    return '#catalog';
  };

  return (
    <section
      className="hero-slider"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-label="Banner nổi bật MINI GT Store Biên Hòa"
    >
      {slide.type === 'hotspot' && slide.image_url ? (
        <div className="hero-hotspot-stage">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={resolveImageUrl(slide.image_url)}
            alt={slide.name || 'MINI GT Pre-Order 2026'}
            className="hero-hotspot-img"
          />
          <div className="hero-hotspot-overlay">
            <span className="hero-kicker">🔥 ĐỢT MỞ CỌC MỚI NHẤT • 1:64 DIE-CAST</span>
            <h1>{slide.name || 'MINI GT Store Biên Hòa — Hạm Đội Mô Hình 1:64'}</h1>
            <a href="#catalog" className="btn btn-primary btn-sm">
              Xem danh sách xe bên dưới ↓
            </a>
          </div>
          {Array.isArray(slide.hotspots) &&
            slide.hotspots.map((hs) => (
              <Link
                key={hs.id}
                href={`/products/${hs.product_id || hs.sku || ''}`}
                className="hero-hotspot-dot"
                style={{ left: `${hs.x}%`, top: `${hs.y}%` }}
                title={`Xem nhanh #${hs.sku || hs.product_id}`}
              >
                <span className="hero-hotspot-pulse" />
                <span className="hero-hotspot-tip">#{hs.sku || hs.product_id}</span>
              </Link>
            ))}
        </div>
      ) : (
        <div
          className="hero-spotlight-stage"
          style={{
            backgroundImage: slide.bg_image ? `url(${resolveImageUrl(slide.bg_image)})` : undefined,
          }}
        >
          <div className="hero-spotlight-scrim" />
          <div className="hero-spotlight-inner">
            <div className="hero-spotlight-copy">
              <span className="hero-kicker">
                {slide.badge || 'MINI GT BIÊN HÒA • CHÍNH HÃNG 1:64'}
              </span>
              <h1>{slide.title || slide.name || 'MINI GT Store Biên Hòa'}</h1>
              <p>
                {slide.desc ||
                  'Chuyên mô hình xe die-cast 1:64 bản quyền chính thức từ MINI GT, Liberty Walk LBWK, Pop Race & Kaido House.'}
              </p>
              <div className="hero-cta-row">
                <Link
                  href={resolveSlideHref(slide.btn1_action, slide.btn1_value, slide.product_id)}
                  className="btn btn-primary"
                >
                  {slide.btn1_label || 'Xem mẫu xe ngay →'}
                </Link>
                <Link
                  href={resolveSlideHref(slide.btn2_action, slide.btn2_value, slide.product_id)}
                  className="btn hero-btn-glass"
                >
                  {slide.btn2_label || 'Khám phá kho xe'}
                </Link>
              </div>
              <div className="hero-trust-strip">
                <span>✓ 100% Bản quyền TSM-Model</span>
                <span>✓ VietQR PayOS duyệt 30s</span>
                <span>✓ GDTT Showroom 0đ (7 ngày)</span>
              </div>
            </div>

            {(slide.product_image || slide.poster_image || slide.art_image) && (
              <Link
                href={slide.product_id ? `/products/${slide.product_id}` : '#catalog'}
                className="hero-showcase-card"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={resolveImageUrl(slide.product_image || slide.poster_image || slide.art_image)}
                  alt={slide.title || 'Mẫu xe nổi bật'}
                />
                {slide.sku && <span className="hero-showcase-sku">#{slide.sku} • 1:64</span>}
              </Link>
            )}
          </div>
        </div>
      )}

      {slides.length > 1 && (
        <>
          <button type="button" className="hero-arrow hero-arrow-prev" onClick={prev} aria-label="Banner trước">
            ‹
          </button>
          <button type="button" className="hero-arrow hero-arrow-next" onClick={next} aria-label="Banner sau">
            ›
          </button>
          <div className="hero-dots" role="tablist" aria-label="Chọn banner">
            {slides.map((s, idx) => (
              <button
                key={s.id || idx}
                type="button"
                className={`hero-dot ${idx === safeIndex ? 'active' : ''}`}
                onClick={() => setIndex(idx)}
                aria-label={`Slide ${idx + 1}`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
