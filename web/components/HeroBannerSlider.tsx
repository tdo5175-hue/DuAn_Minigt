'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { resolveImageUrl, type HeroBannersConfig, type HeroSlide } from '@/lib/types';

const FALLBACK_SLIDES: HeroSlide[] = [
  {
    id: 'slide_hotspot_default',
    name: 'Hạm đội MINI GT Pre-Order 2026',
    type: 'hotspot',
    enabled: true,
    image_url: 'image/hero-banner.jpg',
    hotspots: [
      { id: 'hs_1', x: 25.0, y: 72.0, product_id: 56, sku: 'MGT01391' },
      { id: 'hs_2', x: 42.0, y: 53.5, product_id: 57, sku: 'MGT01392' },
      { id: 'hs_3', x: 37.0, y: 78.0, product_id: 59, sku: 'MGT01394' },
      { id: 'hs_4', x: 47.5, y: 76.0, product_id: 60, sku: 'MGT01395' },
      { id: 'hs_5', x: 58.5, y: 63.0, product_id: 3, sku: 'MGT01396' },
      { id: 'hs_6', x: 64.5, y: 72.5, product_id: 2, sku: 'MGT01413' },
      { id: 'hs_7', x: 71.5, y: 77.5, product_id: 58, sku: 'MGT01393' },
    ],
  },
  {
    id: 'fallback_lbwk',
    type: 'spotlight',
    enabled: true,
    bg_image: 'image/s15_lbwk_live.jpg',
    product_image: 'image/Minigt_s15chop_lbwk.jpg',
    logos: [
      { url: 'image/logoherobanner/logolbwk2.png', mode: 'free', x: 92, y: 16, height: 58, rot: 5, effect: 'glow', style: 'clean' },
    ],
    badge: 'LIBERTY WALK OFFICIAL LICENSED',
    title: 'NISSAN SILVIA S15 LB-SUPER SILHOUETTE',
    desc: 'Phiên bản độ thân rộng Widebody chính thức từ LB★WORKS Japan tỷ lệ 1:64. Đầy đủ bản Hộp Giấy (Box) và Vỉ Nhựa (Blister Card) tại MINI GT Store Biên Hòa.',
    product_id: 10,
    sku: 'MGT00465',
    btn1_label: 'Xem xe S15 #465',
    btn1_action: 'open_product',
    btn1_value: '10',
    btn2_label: 'Vào LBWK Zone',
    btn2_action: 'scroll_section',
    btn2_value: 'lbwk-zone',
  },
  {
    id: 'fallback_f1',
    type: 'spotlight',
    enabled: true,
    bg_image: 'image/f1-redbull-live.webp',
    product_image: 'image/f1_redbull.jpg',
    logos: [
      { url: 'image/logoherobanner/logoformula1.jpg', mode: 'free', x: 90, y: 15, height: 36, rot: 0, effect: 'pulse', style: 'pill' },
    ],
    badge: 'OFFICIAL FORMULA 1 COLLECTION',
    title: 'ORACLE RED BULL RACING F1 — MAX VERSTAPPEN #1',
    desc: 'Mô hình xe đua Công thức 1 bản quyền chính hãng MINI GT 1:64 — hỗ trợ thanh toán VietQR PayOS 24/7 hoặc GDTT nhận xe trực tiếp tại Showroom Biên Hòa.',
    product_id: 4,
    sku: 'MGT00550',
    btn1_label: 'Xem xe F1 ngay',
    btn1_action: 'open_product',
    btn1_value: '4',
    btn2_label: 'Vào F1 Paddock',
    btn2_action: 'scroll_section',
    btn2_value: 'f1-paddock',
  },
  {
    id: 'fallback_ao',
    type: 'collection',
    enabled: true,
    bg_image: 'image/roxy_rexy_minigt.webp',
    poster_image: 'image/roxy-rexy-ske-3.jpg',
    logos: [
      { url: 'image/logoherobanner/logorexy.png', mode: 'free', x: 34, y: 14, height: 52, rot: -7, effect: 'float', style: 'clean' },
      { url: 'image/logoherobanner/logoroxy.png', mode: 'free', x: 93, y: 14, height: 52, rot: 7, effect: 'float', style: 'clean' },
    ],
    badge: 'IMSA WEATHERTECH GTD PRO • AO RACING',
    title: 'PORSCHE 911 GT3 R: REXY • ROXY • SKELETON',
    desc: 'Trọn bộ 3 mẫu Porsche 911 GT3 R được săn đón nhất của đội đua AO Racing: Khủng long xanh Rexy #80, Khủng long hồng Roxy #77 và Skeleton #77 Petit Le Mans.',
    btn1_label: 'Xem Bộ 3 AO Racing',
    btn1_action: 'scroll_section',
    btn1_value: 'gt3-paddock',
    btn2_label: 'Khám phá Secret Chase',
    btn2_action: 'scroll_section',
    btn2_value: 'secret-chase',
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
    if (action === 'scroll_section' && value) return `#${value}`;
    if (action === 'orders') return '/orders';
    if (action === 'checkout') return '/checkout';
    return '#catalog';
  };

  const overlayAlpha = Math.max(0.35, Math.min(0.9, Number(slide.overlay_opacity ?? 72) / 100));

  return (
    <section
      className="hero-slider"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-label="Banner nổi bật MINI GT Store Biên Hòa"
    >
      {/* Floating brand logos from Admin CMS */}
      {Array.isArray(slide.logos) && slide.logos.length > 0 && (
        <div className="hero-logo-layer" aria-hidden="true">
          {slide.logos.map((lg, li) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={`${slide.id}-lg-${li}`}
              src={resolveImageUrl(lg.url)}
              alt=""
              className={`hero-float-logo fx-${lg.effect || 'float'} ${lg.style === 'pill' ? 'is-pill' : ''}`}
              style={{
                left: `${lg.x ?? 85}%`,
                top: `${lg.y ?? 16}%`,
                height: `${Math.min(64, Math.max(26, Number(lg.height || 42)))}px`,
                transform: `translate(-50%, -50%) rotate(${Number(lg.rot || 0)}deg)`,
              }}
            />
          ))}
        </div>
      )}

      {slide.type === 'hotspot' && slide.image_url ? (
        <div className="hero-hotspot-stage">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={resolveImageUrl(slide.image_url)}
            alt={slide.name || 'MINI GT Pre-Order 2026'}
            className="hero-hotspot-img"
          />
          <div className="hero-hotspot-overlay">
            <span className="hero-kicker">
              <i className="fa-solid fa-fire" /> ĐỢT MỞ CỌC MỚI NHẤT • 1:64 DIE-CAST
            </span>
            <h1>{slide.name || 'MINI GT Store Biên Hòa — Hạm Đội Mô Hình 1:64'}</h1>
            <a href="#catalog" className="btn btn-primary btn-sm">
              <i className="fa-solid fa-arrow-down" /> Xem danh sách xe bên dưới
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
            backgroundPosition: slide.bg_position || 'center right',
          }}
        >
          <div
            className="hero-spotlight-scrim"
            style={{
              background: `linear-gradient(105deg, rgba(7, 13, 30, ${Math.min(0.95, overlayAlpha + 0.16)}) 0%, rgba(15, 23, 42, ${overlayAlpha}) 54%, rgba(69, 10, 10, 0.45) 100%)`,
            }}
          />
          <div className="hero-spotlight-inner">
            <div className="hero-spotlight-copy">
              <span className="hero-kicker">
                <i className="fa-solid fa-flag-checkered" /> {slide.badge || 'MINI GT BIÊN HÒA • CHÍNH HÃNG 1:64'}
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
                  {slide.btn1_label || 'Xem mẫu xe ngay'} <i className="fa-solid fa-arrow-right" />
                </Link>
                <Link
                  href={resolveSlideHref(slide.btn2_action, slide.btn2_value, slide.product_id)}
                  className="btn hero-btn-glass"
                >
                  {slide.btn2_label || 'Khám phá kho xe'}
                </Link>
              </div>
              <div className="hero-trust-strip">
                <span><i className="fa-solid fa-certificate" /> 100% Bản quyền TSM-Model</span>
                <span><i className="fa-solid fa-bolt" /> VietQR PayOS duyệt 30s</span>
                <span><i className="fa-solid fa-store" /> GDTT Showroom 0đ (7 ngày)</span>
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
            <i className="fa-solid fa-chevron-left" />
          </button>
          <button type="button" className="hero-arrow hero-arrow-next" onClick={next} aria-label="Banner sau">
            <i className="fa-solid fa-chevron-right" />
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
