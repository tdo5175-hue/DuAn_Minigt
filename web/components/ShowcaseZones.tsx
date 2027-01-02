'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { formatVND, getEffectivePrices, resolveImageUrl, type Product } from '@/lib/types';
import { useStore } from './StoreProvider';

function shortPrice(price: number): string {
  if (!price) return '';
  if (price >= 1_000_000) {
    const m = price / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}tr`;
  }
  return `${Math.round(price / 1000)}k`;
}

export default function ShowcaseZones({ products }: { products: Product[] }) {
  const router = useRouter();
  const { addToCart, openQuickView, openCartDrawer } = useStore();
  const [packMap, setPackMap] = useState<Record<number, 'box' | 'card'>>({});

  const getPack = (p: Product): 'box' | 'card' => {
    const pid = Number(p.id || p.productId || 0);
    if (packMap[pid]) return packMap[pid];
    const pr = getEffectivePrices(p);
    const isPre = String(p.status || '').toLowerCase() === 'pre_order';
    const sb = Number(p.stockBox ?? p.stock ?? 0);
    if (pr.hasBox && (isPre || sb > 0 || !pr.hasCard)) return 'box';
    return pr.hasCard ? 'card' : 'box';
  };

  const setPack = (pid: number, pack: 'box' | 'card') => {
    setPackMap((prev) => ({ ...prev, [pid]: pack }));
  };

  const filterCatalog = (search: string) => {
    window.dispatchEvent(new CustomEvent('minigt:catalog-filter', { detail: { search, status: 'all', category: 'all' } }));
    const el = document.getElementById('catalog');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const lbwkCars = useMemo(() => {
    const matched = products.filter(
      (p) =>
        p.isActive !== false &&
        `${p.sku || ''} ${p.name || ''} ${p.brand || ''} ${p.categorySlug || ''}`
          .toLowerCase()
          .match(/lbwk|lb★|liberty|silhouette|s15/)
    );
    // Ưu tiên S15 #465 lên vị trí Hero Bento bên trái nếu có
    const s15Idx = matched.findIndex((p) => `${p.sku} ${p.name}`.toLowerCase().includes('465'));
    if (s15Idx > 0) {
      const [s15] = matched.splice(s15Idx, 1);
      matched.unshift(s15);
    }
    return matched.slice(0, 4);
  }, [products]);

  const f1Cars = useMemo(
    () =>
      products
        .filter(
          (p) =>
            p.isActive !== false &&
            `${p.sku || ''} ${p.name || ''} ${p.categorySlug || ''}`
              .toLowerCase()
              .match(/f1|formula|red bull|rb18|rb19|aston martin|verstappen|mclaren/)
        )
        .slice(0, 4),
    [products]
  );

  const secretSupra = useMemo(
    () =>
      products.find((p) => `${p.sku} ${p.name}`.toLowerCase().match(/pr640325|supra/)) ||
      products.find((p) => `${p.brand} ${p.name}`.toLowerCase().match(/pop race|poprace|secret|chase/)) ||
      null,
    [products]
  );

  const aoTrio = useMemo(() => {
    const specs = [
      {
        theme: 'rexy',
        kw: 'rexy',
        badge: 'REXY #80 • GREEN DINO',
        chips: ['Sebring 12h', 'AO Racing #80', '1:64 Diecast'],
        desc: 'Phiên bản khủng long xanh T-Rex vô địch Sebring 12h & Daytona. Tùy chọn Hộp Giấy (Box) hoặc Vỉ Nhựa (Card Blister).',
        fallback: { id: 8, sku: 'MGT00713', name: 'Porsche 911 GT3 R #80 AO Racing "Rexy"', img: '/image/rexy.jpg', price: 2000000 },
      },
      {
        theme: 'roxy',
        kw: 'roxy',
        badge: 'ROXY #77 • PINK DINO',
        chips: ['Road America', 'AO Racing #77', '1:64 Diecast'],
        desc: 'Phiên bản khủng long hồng Roxy tại chặng Road America. Sơn hồng Magenta kết hợp gai lưng xanh chuẩn xác.',
        fallback: { id: 7, sku: 'MGT01052', name: 'Porsche 911 GT3 R #77 AO Racing "Roxy"', img: '/image/Roxy.webp', price: 342000 },
      },
      {
        theme: 'ske',
        kw: 'skeleton',
        badge: 'SKELETON #77 • PETIT LE MANS',
        chips: ['Petit Le Mans', 'Limited #77', '1:64 Diecast'],
        desc: 'Bản giới hạn Halloween Petit Le Mans với đồ họa bộ xương khủng long trên nền đen mờ. Tùy chọn Box hoặc Card.',
        fallback: { id: 6, sku: 'MGT01143', name: 'Porsche 911 GT3 R #77 AO Racing "Skeleton"', img: '/image/ske.webp', price: 390000 },
      },
    ];

    return specs.map((sp) => {
      const found = products.find((p) => `${p.name} ${p.sku}`.toLowerCase().includes(sp.kw)) || null;
      return { ...sp, product: found };
    });
  }, [products]);

  const lbwkLead = lbwkCars[0] || null;
  const lbwkSide = lbwkCars.slice(1, 4);

  return (
    <div className="showcase-zones">
      {/* ================================================================
          ZONE 1: LIBERTY WALK LB★WORKS BENTO SHOWROOM (Khớp HTML gốc)
         ================================================================ */}
      {lbwkLead && (
        <section className="zone-band zone-lbwk" id="lbwk-zone">
          <div className="zone-header">
            <div>
              <span className="zone-eyebrow">
                <i className="fa-solid fa-flag" /> NAGOYA JAPAN • LIBERTY WALK OFFICIAL LICENSED
              </span>
              <h2>BỘ SƯU TẬP BẢN ĐỘ <span>LIBERTY WALK (LB★WORKS)</span> 1:64</h2>
              <p>
                Di sản độ xe thân rộng Wataru Kato: Vòm bánh xe đinh tán cơ bắp (Overfenders), gầm hạ sát mặt đường và cánh gió GT khí động học.
              </p>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/image/logoherobanner/logolbwk2.png" alt="Liberty Walk" className="zone-brand-logo" />
          </div>

          <div className="lbwk-bento-grid">
            {/* Left: Main Spotlight Card */}
            {(() => {
              const p = lbwkLead;
              const pid = Number(p.id || p.productId);
              const pr = getEffectivePrices(p);
              const pack = getPack(p);
              const price = pack === 'card' && pr.cardPrice > 0 ? pr.cardPrice : pr.boxPrice;
              const thumb = pack === 'card' && p.cardImageUrl ? resolveImageUrl(p.cardImageUrl) : resolveImageUrl(p.imageUrl);
              const carNo = p.carNumber || (p.sku || '').replace(/\D+/g, '').replace(/^0+/, '');
              return (
                <div className="lbwk-hero-card">
                  <div className="lbwk-hero-badges">
                    <span className="lbwk-tag-red">#{p.sku} • WIDEBODY ICON</span>
                    <span className="lbwk-tag-dark"><i className="fa-solid fa-flag-checkered" /> Official Licensed</span>
                  </div>

                  <button type="button" className="lbwk-hero-title-btn" onClick={() => openQuickView(p)}>
                    <h3>{p.name}</h3>
                  </button>

                  <p className="lbwk-hero-desc">
                    {p.description || 'Cảm hứng độ thân rộng Nhật Bản kết hợp chế tác diecast kim loại 1:64 sắc nét, bánh cao su và tem bản quyền chính hãng.'}
                  </p>

                  <div className="lbwk-hero-stage" onClick={() => openQuickView(p)} role="button" tabIndex={0}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={thumb} alt={p.name} loading="lazy" />
                    {carNo && <span className="stage-chip-dark lbwk-stage-num">▶ {carNo} • {pack === 'card' ? 'CARD' : 'BOX'}</span>}
                  </div>

                  {pr.hasBox && pr.hasCard && (
                    <div className="lbwk-pack-row">
                      <button
                        type="button"
                        className={`lbwk-pack-btn ${pack === 'box' ? 'active' : ''}`}
                        onClick={() => setPack(pid, 'box')}
                      >
                        <i className="fa-solid fa-box" /> Box: <strong>{formatVND(pr.boxPrice)}</strong>
                      </button>
                      <button
                        type="button"
                        className={`lbwk-pack-btn ${pack === 'card' ? 'active' : ''}`}
                        onClick={() => setPack(pid, 'card')}
                      >
                        <i className="fa-solid fa-shield-halved" /> Card: <strong>{formatVND(pr.cardPrice)}</strong>
                      </button>
                    </div>
                  )}

                  <div className="lbwk-hero-bottom">
                    <div>
                      <span className="lbwk-price-label">Giá phiên bản {pack === 'card' ? 'Vỉ Card' : 'Hộp Box'}:</span>
                      <strong className="lbwk-price-big">{formatVND(price)}</strong>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => openQuickView(p)}>
                        <i className="fa-regular fa-eye" /> Chi tiết
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          addToCart(p, pack);
                          openCartDrawer();
                        }}
                      >
                        <i className="fa-solid fa-bag-shopping" /> Mua ngay
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Right: 3 Stacked Horizontal LBWK Cards */}
            <div className="lbwk-side-stack">
              {lbwkSide.map((p) => {
                const pid = Number(p.id || p.productId);
                const pr = getEffectivePrices(p);
                const pack = getPack(p);
                const price = pack === 'card' && pr.cardPrice > 0 ? pr.cardPrice : pr.boxPrice;
                const thumb = pack === 'card' && p.cardImageUrl ? resolveImageUrl(p.cardImageUrl) : resolveImageUrl(p.imageUrl);
                return (
                  <div key={pid} className="lbwk-side-card">
                    <button type="button" className="lbwk-side-thumb" onClick={() => openQuickView(p)}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={thumb} alt={p.name} loading="lazy" />
                    </button>
                    <div className="lbwk-side-info">
                      <div className="sku-chip">#{p.sku} • {p.brand || 'MINI GT'}</div>
                      <button type="button" className="lbwk-side-title" onClick={() => openQuickView(p)}>
                        {p.name}
                      </button>

                      {pr.hasBox && pr.hasCard ? (
                        <div className="mini-pack-pills">
                          <button
                            type="button"
                            className={`mini-pack-pill ${pack === 'box' ? 'active' : ''}`}
                            onClick={() => setPack(pid, 'box')}
                          >
                            <i className="fa-solid fa-box" /> Box {shortPrice(pr.boxPrice)}
                          </button>
                          <button
                            type="button"
                            className={`mini-pack-pill ${pack === 'card' ? 'active' : ''}`}
                            onClick={() => setPack(pid, 'card')}
                          >
                            <i className="fa-solid fa-shield-halved" /> Card {shortPrice(pr.cardPrice)}
                          </button>
                        </div>
                      ) : (
                        <span className="mini-pack-single">
                          {pr.hasCard && !pr.hasBox ? 'Độc quyền Vỉ Card Art' : 'Phiên bản Hộp Box Seal'}
                        </span>
                      )}

                      <div className="lbwk-side-bottom">
                        <strong>{formatVND(price)}</strong>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="btn-icon" onClick={() => openQuickView(p)} title="Xem nhanh">
                            <i className="fa-regular fa-eye" />
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => {
                              addToCart(p, pack);
                              openCartDrawer();
                            }}
                          >
                            <i className="fa-solid fa-cart-plus" /> Mua
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              <button type="button" className="btn btn-primary" style={{ alignSelf: 'flex-end' }} onClick={() => filterCatalog('LBWK')}>
                <i className="fa-solid fa-bolt" /> Xem tất cả xe LB★WORKS →
              </button>
            </div>
          </div>
        </section>
      )}

      {/* ================================================================
          ZONE 2: IMSA AO RACING PORSCHE 911 GT3 R TRIO (Box/Card Switcher)
         ================================================================ */}
      <section className="zone-band zone-ao" id="gt3-paddock">
        <div className="ao-banner-head" style={{ backgroundImage: 'url(/image/roxy-rexy-2.webp)' }}>
          <div className="ao-banner-scrim" />
          <div className="ao-banner-content">
            <span className="hero-kicker">
              <span className="ticker-live-dot" style={{ display: 'inline-block', marginRight: 6 }} />
              OFFICIAL AO RACING × MINI GT 1:64
            </span>
            <h2>BỘ 3 KHỦNG LONG ĐƯỜNG ĐUA IMSA GTD PRO</h2>
            <p>
              Porsche 911 GT3 R <strong>Rexy #80</strong> xanh huyền thoại • <strong>Roxy #77</strong> hồng Road America • <strong>Skeleton #77</strong> Petit Le Mans
            </p>
            <button type="button" className="btn btn-primary btn-sm" style={{ marginTop: 10 }} onClick={() => filterCatalog('AO Racing')}>
              <i className="fa-solid fa-filter" /> Lọc trọn bộ AO Racing
            </button>
          </div>
        </div>

        <div className="ao-trio-grid">
          {aoTrio.map((item) => {
            const p = item.product;
            const pid = p ? Number(p.id || p.productId) : item.fallback.id;
            const pr = p ? getEffectivePrices(p) : null;
            const pack = p ? getPack(p) : 'box';
            const isPre = p ? String(p.status || '').toLowerCase() === 'pre_order' : false;
            const activePrice = p && pr ? (pack === 'card' && pr.cardPrice > 0 ? pr.cardPrice : pr.boxPrice) : item.fallback.price;
            const thumb = p
              ? pack === 'card' && p.cardImageUrl
                ? resolveImageUrl(p.cardImageUrl)
                : resolveImageUrl(p.imageUrl)
              : item.fallback.img;
            const sku = p ? p.sku : item.fallback.sku;
            const name = p ? p.name : item.fallback.name;
            const carNo = (sku || '').replace(/\D+/g, '').replace(/^0+/, '');

            return (
              <div key={item.theme} className={`ao-dino-card theme-${item.theme}`}>
                <div className="ao-dino-top">
                  <span className="ao-dino-tag">#{sku} • {item.badge.split('•')[0].trim()}</span>
                  <span className={`badge ${isPre ? 'badge-warn' : 'badge-success'}`}>
                    {isPre ? 'Pre-Order 30%' : p && p.stock > 0 ? `Sẵn (${p.stock})` : 'Sưu tầm'}
                  </span>
                </div>

                <div
                  className="ao-dino-thumb"
                  onClick={() => (p ? openQuickView(p) : router.push(`/products/${pid}`))}
                  role="button"
                  tabIndex={0}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={thumb} alt={name} loading="lazy" />
                  {carNo && <span className="stage-chip-dark ao-car-no">▶ {carNo}</span>}
                  <span className={`stage-pack-badge ${pack === 'card' ? 'is-card' : 'is-box'}`}>
                    {pack === 'card' ? 'CARD BLISTER' : 'BOX SEAL'}
                  </span>
                </div>

                <Link href={`/products/${pid}`} className="ao-dino-name">
                  {name}
                </Link>

                <div className="ao-spec-chips">
                  {item.chips.map((c) => (
                    <span key={c}>{c}</span>
                  ))}
                </div>

                <p className="ao-dino-desc">{item.desc}</p>

                {p && pr && pr.hasBox && pr.hasCard && (
                  <div className="pack-toggle-row" style={{ marginBottom: 10 }}>
                    <button
                      type="button"
                      className={`pack-pill ${pack === 'box' ? 'active' : ''}`}
                      onClick={() => setPack(pid, 'box')}
                    >
                      <span><i className="fa-solid fa-box" /> Box</span>
                      <b>{formatVND(pr.boxPrice)}</b>
                    </button>
                    <button
                      type="button"
                      className={`pack-pill ${pack === 'card' ? 'active' : ''}`}
                      onClick={() => setPack(pid, 'card')}
                    >
                      <span><i className="fa-solid fa-shield-halved" /> Card</span>
                      <b>{formatVND(pr.cardPrice)}</b>
                    </button>
                  </div>
                )}

                <div className="ao-dino-footer">
                  <div>
                    <strong>{formatVND(activePrice)}</strong>
                    <div style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>
                      {pack === 'card' ? 'Phiên bản Vỉ Card Blister' : 'Phiên bản Hộp Giấy Box'}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {p && (
                      <button type="button" className="btn-icon" onClick={() => openQuickView(p)} title="Xem chi tiết">
                        <i className="fa-regular fa-eye" />
                      </button>
                    )}
                    {p ? (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          addToCart(p, pack);
                          openCartDrawer();
                        }}
                      >
                        <i className="fa-solid fa-bag-shopping" /> {isPre ? 'Đặt cọc' : 'Săn ngay'}
                      </button>
                    ) : (
                      <Link href={`/products/${pid}`} className="btn btn-outline btn-sm">
                        Xem xe
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ================================================================
          ZONE 3: FORMULA 1 MOTORSPORT PADDOCK
         ================================================================ */}
      {f1Cars.length > 0 && (
        <section className="zone-band zone-f1" id="f1-paddock">
          <div className="zone-header">
            <div>
              <span className="zone-eyebrow">
                <i className="fa-solid fa-flag-checkered" /> OFFICIAL MOTORSPORT LICENSED
              </span>
              <h2>FORMULA 1 PADDOCK 1:64</h2>
              <p>Oracle Red Bull Racing, Aston Martin Aramco &amp; McLaren bản quyền chính hãng lốp Pirelli.</p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/image/logoherobanner/logoformula1.jpg" alt="Formula 1" className="zone-brand-logo is-pill" />
              <button type="button" className="btn btn-outline btn-sm" onClick={() => filterCatalog('F1')}>
                Lọc xe F1 →
              </button>
            </div>
          </div>

          <div className="zone-card-grid">
            {f1Cars.map((p) => {
              const pr = getEffectivePrices(p);
              const pid = Number(p.id || p.productId);
              return (
                <div key={pid} className="zone-mini-card">
                  <Link href={`/products/${pid}`} className="zone-mini-thumb">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={resolveImageUrl(p.imageUrl)} alt={p.name} loading="lazy" />
                  </Link>
                  <div className="zone-mini-meta">
                    <span className="sku-chip">#{p.sku}</span>
                    <Link href={`/products/${pid}`} className="zone-mini-title">
                      {p.name}
                    </Link>
                    <div className="zone-mini-bottom">
                      <strong>{formatVND(pr.boxPrice || pr.cardPrice)}</strong>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="btn-icon" onClick={() => openQuickView(p)} title="Xem nhanh">
                          <i className="fa-regular fa-eye" />
                        </button>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => {
                            addToCart(p);
                            openCartDrawer();
                          }}
                        >
                          <i className="fa-solid fa-cart-plus" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ================================================================
          ZONE 4: SECRET CHASE 1/24 LUXURY FEATURE CARD (Khớp HTML gốc)
         ================================================================ */}
      <section className="chase-vault chase-luxury" id="secret-chase">
        <div className="chase-vault-copy">
          <span className="chase-gold-badge">
            <i className="fa-solid fa-crown" /> ĐẶC QUYỀN NHÀ SƯU TẦM CHUYÊN NGHIỆP • TỶ LỆ 1/24
          </span>
          <h2>BÍ MẬT XE &ldquo;SECRET CHASE&rdquo; 1/24 LÀ GÌ?</h2>
          <p>
            Trong mỗi thùng tiêu chuẩn 24 xe xuất xưởng từ <strong>Pop Race</strong> hoặc <strong>MINI GT</strong>, nhà sản xuất chỉ trộn lẫn duy nhất <strong>01 chiếc Chase Car đặc biệt</strong> (mạ Chrome sáng gương, phôi Raw Metal hoặc tem giới hạn).
          </p>

          <div className="chase-benefits-grid">
            <div className="chase-benefit-box">
              <div className="chase-benefit-ico"><i className="fa-solid fa-chart-line" /></div>
              <div>
                <strong>Giá trị sưu tầm gấp 2–5 lần</strong>
                <span>Số lượng giới hạn 1/24 được giới collector quốc tế săn đón.</span>
              </div>
            </div>
            <div className="chase-benefit-box">
              <div className="chase-benefit-ico"><i className="fa-solid fa-certificate" /></div>
              <div>
                <strong>Nguyên seal Box &amp; Blister nhà máy</strong>
                <span>Cam kết 100% nguyên kiện không tráo hộp, hỗ trợ quay video đóng gói.</span>
              </div>
            </div>
          </div>

          <button type="button" className="btn-chase-gold" onClick={() => filterCatalog('Pop Race')}>
            <i className="fa-solid fa-gem" /> Xem các mẫu Secret Chase trong đợt này →
          </button>
        </div>

        {/* Right: Luxury Collector Frame */}
        <div
          className="chase-collector-frame"
          onClick={() => (secretSupra ? openQuickView(secretSupra) : filterCatalog('Pop Race'))}
          role="button"
          tabIndex={0}
        >
          <div className="chase-frame-top">
            <span>OFFICIAL COLLECTOR EDITION</span>
            <span className="chase-brand-pill">POP RACE 1:64</span>
          </div>
          <div className="chase-topsecret-mark">TOP SECRET</div>
          <div className="chase-frame-img">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={secretSupra ? resolveImageUrl(secretSupra.imageUrl) : '/image/Poprace_Supra_Secret.webp'}
              alt={secretSupra ? secretSupra.name : 'Top Secret GT300 Supra Silver Chrome'}
              loading="lazy"
            />
          </div>
          <div className="chase-frame-foot">
            <strong>{secretSupra ? secretSupra.name : 'TOP SECRET GT300 SUPRA'}</strong>
            <span>#{secretSupra?.sku || 'PR640325'} • SILVER CHROME 1/24</span>
            <em className="chase-tag-pill">SECRET CHASE 1/24 • BẤM XEM NHANH</em>
          </div>
        </div>
      </section>
    </div>
  );
}
