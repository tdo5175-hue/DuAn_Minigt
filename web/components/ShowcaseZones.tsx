'use client';

import Link from 'next/link';
import { formatVND, getEffectivePrices, resolveImageUrl, type Product } from '@/lib/types';
import { useStore } from './StoreProvider';

export default function ShowcaseZones({ products }: { products: Product[] }) {
  const { addToCart, openQuickView, openCartDrawer } = useStore();

  const findByKeywords = (keywords: string[], limit = 4) => {
    const out: Product[] = [];
    for (const p of products) {
      if (p.isActive === false) continue;
      const hay = `${p.sku || ''} ${p.name || ''} ${p.brand || ''} ${p.categoryName || ''} ${p.categorySlug || ''}`.toLowerCase();
      if (keywords.some((kw) => hay.includes(kw))) {
        out.push(p);
        if (out.length >= limit) break;
      }
    }
    return out;
  };

  const lbwkCars = findByKeywords(['lbwk', 'liberty', 'silhouette', 's15'], 4);
  const f1Cars = findByKeywords(['f1', 'formula', 'red bull', 'aston martin', 'verstappen', 'mclaren'], 4);

  const findDino = (kw: string, fallback: { id: number; sku: string; name: string; img: string; price: number }) => {
    const found = products.find((p) => `${p.name} ${p.sku}`.toLowerCase().includes(kw));
    if (found) {
      const pr = getEffectivePrices(found);
      return {
        product: found,
        id: Number(found.id || found.productId),
        sku: found.sku,
        name: found.name,
        img: resolveImageUrl(found.imageUrl),
        price: pr.boxPrice,
        stock: Number(found.stock || 0),
      };
    }
    return {
      product: null as Product | null,
      id: fallback.id,
      sku: fallback.sku,
      name: fallback.name,
      img: fallback.img,
      price: fallback.price,
      stock: 0,
    };
  };

  const aoTrio = [
    {
      theme: 'rexy',
      tag: 'REXY #80 • GREEN DINO',
      ...findDino('rexy', {
        id: 8,
        sku: 'MGT00713',
        name: 'Porsche 911 GT3 R #80 AO Racing "Rexy"',
        img: '/image/rexy.jpg',
        price: 1900000,
      }),
    },
    {
      theme: 'roxy',
      tag: 'ROXY #77 • PINK DINO',
      ...findDino('roxy', {
        id: 7,
        sku: 'MGT01052',
        name: 'Porsche 911 GT3 R #77 AO Racing "Roxy"',
        img: '/image/Roxy.webp',
        price: 342000,
      }),
    },
    {
      theme: 'ske',
      tag: 'SKELETON #77 • PETIT LE MANS',
      ...findDino('skeleton', {
        id: 6,
        sku: 'MGT00999',
        name: 'Porsche 911 GT3 R #77 AO Racing "Skeleton"',
        img: '/image/ske.webp',
        price: 420000,
      }),
    },
  ];

  return (
    <div className="showcase-zones">
      {/* ZONE 1: LIBERTY WALK LB★WORKS WIDEBODY ZONE */}
      {lbwkCars.length > 0 && (
        <section className="zone-band zone-lbwk" id="lbwk-zone">
          <div className="zone-header">
            <div>
              <span className="zone-eyebrow">
                <i className="fa-solid fa-fire" /> JAPAN WIDEBODY CULTURE
              </span>
              <h2>LIBERTY WALK LB★WORKS ZONE</h2>
              <p>Tuyển tập các bản độ thân rộng chính thức từ Kato-san (LB★WORKS Japan) tỷ lệ 1:64.</p>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/image/logoherobanner/logolbwk2.png" alt="Liberty Walk" className="zone-brand-logo" />
          </div>

          <div className="zone-card-grid">
            {lbwkCars.map((p) => {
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
                      <strong>{formatVND(pr.boxPrice)}</strong>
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

      {/* ZONE 2: IMSA AO RACING PORSCHE 911 GT3 R TRIO */}
      <section className="zone-band zone-ao" id="gt3-paddock">
        <div className="ao-banner-head" style={{ backgroundImage: 'url(/image/roxy-rexy-2.webp)' }}>
          <div className="ao-banner-scrim" />
          <div className="ao-banner-content">
            <span className="hero-kicker">
              <i className="fa-solid fa-trophy" /> IMSA WEATHERTECH GTD PRO • AO RACING
            </span>
            <h2>BỘ 3 KHỦNG LONG PORSCHE 911 GT3 R</h2>
            <p>Rexy #80 Xanh huyền thoại • Roxy #77 Hồng giới hạn • Skeleton #77 Petit Le Mans</p>
          </div>
        </div>

        <div className="ao-trio-grid">
          {aoTrio.map((item) => (
            <div key={item.theme} className={`ao-dino-card theme-${item.theme}`}>
              <span className="ao-dino-tag">{item.tag}</span>
              <Link href={`/products/${item.id}`} className="ao-dino-thumb">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.img} alt={item.name} loading="lazy" />
              </Link>
              <div className="ao-dino-sku">#{item.sku} • 1:64</div>
              <Link href={`/products/${item.id}`} className="ao-dino-name">
                {item.name}
              </Link>
              <div className="ao-dino-footer">
                <strong>{formatVND(item.price)}</strong>
                {item.product ? (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      addToCart(item.product!);
                      openCartDrawer();
                    }}
                  >
                    <i className="fa-solid fa-cart-plus" /> Săn ngay
                  </button>
                ) : (
                  <Link href={`/products/${item.id}`} className="btn btn-outline btn-sm">
                    Xem xe
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ZONE 3: FORMULA 1 MOTORSPORT PADDOCK */}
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
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/image/logoherobanner/logoformula1.jpg" alt="Formula 1" className="zone-brand-logo is-pill" />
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
                      <strong>{formatVND(pr.boxPrice)}</strong>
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

      {/* ZONE 4: SECRET CHASE 1/24 VAULT */}
      <section className="chase-vault" id="secret-chase">
        <div className="chase-vault-copy">
          <span className="hero-kicker">
            <i className="fa-solid fa-gem" /> TỶ LỆ HIẾM 1/24 • NGUYÊN SEAL HÃNG
          </span>
          <h2>Cơ Chế Săn Xe Secret Chase (MINI GT &amp; Pop Race)</h2>
          <p>
            Mỗi thùng 24 chiếc nguyên kiện từ nhà máy TSM-Model / Pop Race có xác suất chứa <strong>1 phiên bản Secret Chase</strong> mâm mạ chrome, sơn Raw Zamac hoặc phối màu giới hạn không công bố trước.
          </p>
          <ul className="chase-list">
            <li><i className="fa-solid fa-circle-check" /> Cam kết 100% hộp giao tới tay khách còn nguyên seal nhà máy, không tráo hộp.</li>
            <li><i className="fa-solid fa-circle-check" /> Hỗ trợ quay video đóng gói &amp; kiểm tra trực tiếp khi nhận GDTT tại Showroom Biên Hòa.</li>
          </ul>
        </div>
        <div className="chase-vault-media">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/image/Poprace_Lambo_Secret.webp" alt="Secret Chase Lamborghini" loading="lazy" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/image/Poprace_Supra_Secret.webp" alt="Secret Chase Supra" loading="lazy" />
        </div>
      </section>
    </div>
  );
}
