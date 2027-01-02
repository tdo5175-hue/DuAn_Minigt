'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { formatVND, getEffectivePrices, resolveImageUrl, type HeroBannersConfig, type HeroSlide, type Product } from '@/lib/types';
import { useStore } from './StoreProvider';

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

function stripTrailingArrow(label: string): string {
  return label.replace(/[\s→➔➜]+$/g, '').trim();
}

export default function HeroBannerSlider({
  config,
  products = [],
}: {
  config?: HeroBannersConfig | null;
  products?: Product[];
}) {
  const router = useRouter();
  const { openQuickView } = useStore();

  const slides = useMemo(() => {
    const raw = Array.isArray(config?.slides)
      ? config!.slides.filter((s) => s && s.enabled !== false)
      : [];
    return raw.length > 0 ? raw : FALLBACK_SLIDES;
  }, [config]);

  const productIndex = useMemo(() => {
    const byId = new Map<number, Product>();
    const bySku = new Map<string, Product>();
    products.forEach((p) => {
      const pid = Number(p.id || p.productId || 0);
      if (pid > 0) byId.set(pid, p);
      if (p.sku) bySku.set(String(p.sku).toUpperCase(), p);
    });
    return { byId, bySku };
  }, [products]);

  const findProduct = (productId?: number | string, sku?: string): Product | undefined => {
    const n = Number(productId || 0);
    if (n > 0 && productIndex.byId.has(n)) return productIndex.byId.get(n);
    if (sku && productIndex.bySku.has(String(sku).toUpperCase())) {
      return productIndex.bySku.get(String(sku).toUpperCase());
    }
    return undefined;
  };

  // Bộ 3 AO Racing thực từ DB cho Slide Collection
  const aoTrio = useMemo(() => {
    const wanted = ['rexy', 'roxy', 'skeleton'];
    return wanted
      .map((kw) => products.find((p) => `${p.name || ''}`.toLowerCase().includes(kw)))
      .filter((x): x is Product => Boolean(x));
  }, [products]);

  const autoplaySec = Math.max(3, Math.min(20, Number(config?.autoplay_seconds || 6)));
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [activeHotspotId, setActiveHotspotId] = useState<string | null>(null);

  const safeIndex = index >= slides.length ? 0 : index;
  const slide = slides[safeIndex];

  useEffect(() => {
    setActiveHotspotId(null);
  }, [safeIndex]);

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

  const handleSlideAction = (action?: string, value?: string, fallbackProductId?: number, fallbackSku?: string) => {
    if (action === 'open_product' || action === 'buy_product') {
      const matched = findProduct(value || fallbackProductId, fallbackSku);
      if (matched) {
        openQuickView(matched);
        return;
      }
      const pid = value || fallbackProductId;
      router.push(pid ? `/products/${pid}` : '/#catalog');
      return;
    }
    if (action === 'scroll_section' && value) {
      const el = document.getElementById(value);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      router.push(`/#${value}`);
      return;
    }
    if (action === 'orders') {
      router.push('/orders');
      return;
    }
    if (action === 'checkout') {
      router.push('/checkout');
      return;
    }
    const el = document.getElementById('catalog');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const overlayAlpha = Math.max(0.35, Math.min(0.88, Number(slide.overlay_opacity ?? 70) / 100));
  const spotlightProduct = findProduct(slide.product_id || slide.btn1_value, slide.sku);
  const spotlightPricing = spotlightProduct ? getEffectivePrices(spotlightProduct) : null;

  return (
    <section
      className="hero-slider hero-fullbleed"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-label="Banner nổi bật MINI GT Store Biên Hòa"
    >
      {/* Floating brand logos from Admin CMS — giữ an toàn tránh đè lên badge chữ góc trên trái */}
      {slide.type !== 'hotspot' && Array.isArray(slide.logos) && slide.logos.length > 0 && (
        <div className="hero-logo-layer" aria-hidden="true">
          {slide.logos.map((lg, li) => {
            // Tránh logo rơi vào vùng chữ góc trên trái (x < 35% && y < 32%)
            const rawX = Number(lg.x ?? 88);
            const rawY = Number(lg.y ?? 16);
            const safeX = rawX < 35 && rawY < 32 ? 88 : rawX;
            const safeY = rawX < 35 && rawY < 32 ? 15 : rawY;
            return (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={`${slide.id}-lg-${li}`}
                src={resolveImageUrl(lg.url)}
                alt=""
                className={`hero-float-logo fx-${lg.effect || 'float'} ${lg.style === 'pill' ? 'is-pill' : ''}`}
                style={{
                  left: `${safeX}%`,
                  top: `${safeY}%`,
                  height: `${Math.min(60, Math.max(26, Number(lg.height || 42)))}px`,
                  transform: `translate(-50%, -50%) rotate(${Number(lg.rot || 0)}deg)`,
                }}
              />
            );
          })}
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

          {/* 7 Interactive Hotspots với dấu + và Rich Floating Preview Card khi hover/focus */}
          {Array.isArray(slide.hotspots) &&
            slide.hotspots.map((hs) => {
              const prod = findProduct(hs.product_id, hs.sku);
              const pr = prod ? getEffectivePrices(prod) : null;
              const isOpen = activeHotspotId === hs.id;
              const cardPosClass = [
                hs.y < 38 ? 'is-below' : 'is-above',
                hs.x < 24 ? 'align-left' : hs.x > 76 ? 'align-right' : 'align-center',
              ].join(' ');

              return (
                <div
                  key={hs.id}
                  className={`hero-hotspot-node ${isOpen ? 'is-open' : ''}`}
                  style={{ left: `${hs.x}%`, top: `${hs.y}%` }}
                  onMouseEnter={() => setActiveHotspotId(hs.id)}
                  onMouseLeave={() => setActiveHotspotId((cur) => (cur === hs.id ? null : cur))}
                >
                  <button
                    type="button"
                    className="hero-hotspot-dot"
                    aria-label={`Xem nhanh ${prod ? prod.name : `#${hs.sku || hs.product_id}`}`}
                    onClick={() => {
                      if (prod) {
                        openQuickView(prod);
                      } else {
                        router.push(`/products/${hs.product_id || hs.sku || ''}`);
                      }
                    }}
                  >
                    <span className="hero-hotspot-pulse" />
                    <i className="fa-solid fa-plus" />
                  </button>

                  {/* Rich Floating Preview Card (khớp HTML gốc) */}
                  <div
                    className={`hero-hotspot-card ${cardPosClass}`}
                    onClick={() => {
                      if (prod) openQuickView(prod);
                      else router.push(`/products/${hs.product_id || hs.sku || ''}`);
                    }}
                    role="button"
                    tabIndex={-1}
                  >
                    {prod ? (
                      <>
                        <div className="hhc-thumb">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={resolveImageUrl(prod.imageUrl)} alt={prod.name} />
                        </div>
                        <div className="hhc-body">
                          <div className="hhc-sku">
                            #{prod.sku} • {prod.brand || 'MINI GT'}
                          </div>
                          <div className="hhc-name">{prod.name}</div>
                          <div className="hhc-footer">
                            <strong>{formatVND(pr?.boxPrice || pr?.cardPrice || prod.price)}</strong>
                            <span className="hhc-cta">
                              {String(prod.status).toLowerCase() === 'pre_order' ? 'Đặt cọc ➔' : 'Xem nhanh ➔'}
                            </span>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="hhc-body">
                        <div className="hhc-sku">#{hs.sku || hs.product_id} • MINI GT</div>
                        <div className="hhc-footer">
                          <span className="hhc-cta">Xem chi tiết ➔</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

          {/* Hint gọn dưới góc trái thay cho hộp đen to đè logo */}
          <div className="hero-hotspot-hint">
            <i className="fa-solid fa-hand-pointer" /> Chạm dấu <strong>+</strong> trên từng xe để xem giá &amp; đặt cọc nhanh
          </div>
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
          <div className="container hero-spotlight-inner">
            <div className="hero-spotlight-copy">
              <span className="hero-kicker">
                <i className="fa-solid fa-flag-checkered" /> {slide.badge || 'MINI GT BIÊN HÒA • CHÍNH HÃNG 1:64'}
              </span>
              <h1>{slide.title || slide.name || 'MINI GT Store Biên Hòa'}</h1>
              <p>
                {slide.desc ||
                  'Chuyên mô hình xe die-cast 1:64 bản quyền chính thức từ MINI GT, Liberty Walk LBWK, Pop Race & Kaido House.'}
              </p>

              {/* 2 Pill giá Bản Box & Bản Card trực tiếp như HTML gốc */}
              {spotlightPricing && (
                <div className="hero-price-pills">
                  {spotlightPricing.hasBox && (
                    <span className="hero-price-pill">
                      <i className="fa-solid fa-box" /> Bản Box:{' '}
                      <strong>{formatVND(spotlightPricing.boxPrice)}</strong>
                      {spotlightPricing.discountPercent > 0 && (
                        <em>-{spotlightPricing.discountPercent}%</em>
                      )}
                    </span>
                  )}
                  {spotlightPricing.hasCard && (
                    <span className="hero-price-pill is-card">
                      <i className="fa-solid fa-shield-halved" /> Bản Card:{' '}
                      <strong>{formatVND(spotlightPricing.cardPrice)}</strong>
                    </span>
                  )}
                </div>
              )}

              <div className="hero-cta-row">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() =>
                    handleSlideAction(slide.btn1_action, slide.btn1_value, slide.product_id, slide.sku)
                  }
                >
                  {stripTrailingArrow(slide.btn1_label || 'Xem mẫu xe ngay')}{' '}
                  <i className="fa-solid fa-arrow-right" />
                </button>
                <button
                  type="button"
                  className="btn hero-btn-glass"
                  onClick={() =>
                    handleSlideAction(slide.btn2_action, slide.btn2_value, slide.product_id, slide.sku)
                  }
                >
                  {stripTrailingArrow(slide.btn2_label || 'Khám phá kho xe')}
                </button>
              </div>

              <div className="hero-trust-strip">
                <span><i className="fa-solid fa-certificate" /> 100% Bản quyền TSM-Model</span>
                <span><i className="fa-solid fa-bolt" /> VietQR PayOS duyệt 30s</span>
                <span><i className="fa-solid fa-store" /> GDTT Showroom 0đ (7 ngày)</span>
              </div>
            </div>

            {/* Cột phải: Nếu là Slide Collection (AO Racing) hiện Poster + dải 3 xe Rexy/Roxy/Skeleton */}
            {slide.type === 'collection' && aoTrio.length > 0 ? (
              <div className="hero-collection-right">
                {(slide.poster_image || slide.product_image || slide.art_image) && (
                  <div className="hero-collection-poster">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={resolveImageUrl(slide.poster_image || slide.product_image || slide.art_image)}
                      alt={slide.title || 'Bộ sưu tập AO Racing'}
                    />
                  </div>
                )}
                <div className="hero-trio-strip">
                  {aoTrio.map((car) => {
                    const pr = getEffectivePrices(car);
                    return (
                      <button
                        key={car.id}
                        type="button"
                        className="hero-trio-chip"
                        onClick={() => openQuickView(car)}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={resolveImageUrl(car.imageUrl)} alt={car.name} />
                        <div>
                          <span>#{car.sku}</span>
                          <strong>{formatVND(pr.boxPrice || pr.cardPrice)}</strong>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (slide.product_image || slide.poster_image || slide.art_image) ? (
              <button
                type="button"
                className="hero-showcase-card"
                onClick={() => {
                  if (spotlightProduct) openQuickView(spotlightProduct);
                  else if (slide.product_id) router.push(`/products/${slide.product_id}`);
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={resolveImageUrl(slide.product_image || slide.poster_image || slide.art_image)}
                  alt={slide.title || 'Mẫu xe nổi bật'}
                />
                {slide.sku && <span className="hero-showcase-sku">#{slide.sku} • 1:64</span>}
              </button>
            ) : null}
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
