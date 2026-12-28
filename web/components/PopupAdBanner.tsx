'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { adsApi } from '@/lib/api';
import { resolveImageUrl } from '@/lib/types';

const SEEN_KEY = 'minigt_next_popup_ad_seen';

export default function PopupAdBanner() {
  const [ad, setAd] = useState<{
    title?: string;
    subtitle?: string;
    imageUrl?: string;
    linkUrl?: string;
    ctaText?: string;
  } | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.sessionStorage.getItem(SEEN_KEY)) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const list = await adsApi.listActive();
        if (!active || !Array.isArray(list) || list.length === 0) return;
        const first = list[0];
        const img = first.imageUrl || first.image_url;
        if (!img && !first.title) return;
        setAd({
          title: first.title,
          subtitle: first.subtitle,
          imageUrl: img,
          linkUrl: first.linkUrl || first.link_url || '/#catalog',
          ctaText: first.ctaText || first.cta_text || 'Xem ưu đãi ngay →',
        });
      } catch {
        // Ignore if no ads configured
      }
    }, 1800);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);

  if (!ad) return null;

  const dismiss = () => {
    window.sessionStorage.setItem(SEEN_KEY, '1');
    setAd(null);
  };

  return (
    <div className="overlay-backdrop modal-center" onClick={dismiss} role="dialog" aria-modal="true" aria-label="Thông báo ưu đãi">
      <div className="popup-ad-modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="btn-icon modal-close-x" onClick={dismiss} aria-label="Đóng quảng cáo">
          ✕
        </button>
        {ad.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={resolveImageUrl(ad.imageUrl)} alt={ad.title || 'Ưu đãi MINI GT'} className="popup-ad-img" />
        )}
        <div className="popup-ad-body">
          {ad.title && <h3 style={{ margin: '0 0 6px' }}>{ad.title}</h3>}
          {ad.subtitle && <p style={{ margin: '0 0 14px', color: 'var(--muted)', fontSize: '0.9rem' }}>{ad.subtitle}</p>}
          <Link href={ad.linkUrl || '/#catalog'} className="btn btn-primary" style={{ width: '100%' }} onClick={dismiss}>
            {ad.ctaText}
          </Link>
        </div>
      </div>
    </div>
  );
}
