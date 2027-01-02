'use client';

import Link from 'next/link';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { chatApi, extractErrorMessage, ordersApi, productsApi } from '@/lib/api';
import { formatVND, resolveImageUrl, type ChatMessage, type ChatProductCard, type Product } from '@/lib/types';
import { useStore } from './StoreProvider';

const GUEST_SID_KEY = 'minigt_next_chat_sid';

interface ParsedPayosCard {
  orderCode: string;
  amount: number;
  isDeposit: boolean;
  payableOnDelivery: number;
  checkoutUrl: string;
  bin: string;
  accountNumber: string;
  accountName: string;
  expiresAt: number;
}

function getOrCreateGuestSession(): string {
  if (typeof window === 'undefined') return 'mgt_guest_ssr';
  const existing = window.localStorage.getItem(GUEST_SID_KEY);
  if (existing && /^mgt_guest_[a-zA-Z0-9_-]{6,64}$/.test(existing)) return existing;
  const created = `mgt_guest_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  window.localStorage.setItem(GUEST_SID_KEY, created);
  return created;
}

function extractPayosCards(rawText: string): { cleanText: string; cards: ParsedPayosCard[] } {
  const cards: ParsedPayosCard[] = [];
  const cleanText = rawText
    .replace(/\[PAYOS_CARD:([^\]]+)\]/g, (_, body: string) => {
      const trimmed = String(body || '').trim();
      if (trimmed.startsWith('{')) {
        try {
          const j = JSON.parse(trimmed);
          cards.push({
            orderCode: String(j.orderCode || ''),
            amount: Number(j.amount || 0),
            isDeposit: Boolean(j.isDeposit),
            payableOnDelivery: Number(j.payableOnDelivery || 0),
            checkoutUrl: String(j.checkoutUrl || ''),
            bin: String(j.bin || '970422'),
            accountNumber: String(j.accountNumber || ''),
            accountName: String(j.accountName || ''),
            expiresAt: Number(j.expiresAt || 0),
          });
        } catch {
          // Ignore malformed JSON marker
        }
        return '';
      }

      const parts = trimmed.split('|');
      if (parts.length >= 2) {
        let accName = parts[7] || 'DO QUOC THINH';
        try {
          accName = decodeURIComponent(accName);
        } catch {
          // Keep original
        }
        cards.push({
          orderCode: parts[0]?.trim() || '',
          amount: Number(parts[1] || 0),
          isDeposit: parts[2] === '1' || parts[2] === 'true',
          payableOnDelivery: Number(parts[3] || 0),
          checkoutUrl: (parts[4] || '').trim(),
          bin: (parts[5] || '970422').trim(),
          accountNumber: (parts[6] || '').trim(),
          accountName: accName.trim(),
          expiresAt: Number(parts[8] || 0),
        });
      }
      return '';
    })
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { cleanText, cards };
}

function BeBotAvatarSvg({ size = 34 }: { size?: number }) {
  return (
    <svg viewBox="0 0 72 72" width={size} height={size} fill="none" aria-hidden="true">
      <line x1="36" y1="15" x2="36" y2="7" stroke="#e10600" strokeWidth="3" strokeLinecap="round" />
      <path
        d="M36 9.5C36 9.5 31 6 31 3.5C31 1.8 32.5 1 34 1C35.1 1 36 1.8 36 2.5C36 1.8 36.9 1 38 1C39.5 1 41 1.8 41 3.5C41 6 36 9.5 36 9.5Z"
        fill="#ff2a5f"
      />
      <rect x="6" y="25" width="7" height="16" rx="3.5" fill="#e10600" />
      <rect x="59" y="25" width="7" height="16" rx="3.5" fill="#e10600" />
      <rect x="11" y="14" width="50" height="38" rx="18" fill="#ffffff" stroke="#fecdd3" strokeWidth="2.5" />
      <rect x="29" y="17" width="14" height="3.5" rx="1.75" fill="#ffe4e6" />
      <rect x="16" y="22" width="40" height="25" rx="12" fill="#0f172a" />
      <ellipse cx="27" cy="33" rx="5" ry="5.8" fill="#38bdf8" />
      <circle cx="29" cy="31" r="2.1" fill="#ffffff" />
      <ellipse cx="45" cy="33" rx="5" ry="5.8" fill="#38bdf8" />
      <circle cx="47" cy="31" r="2.1" fill="#ffffff" />
      <ellipse cx="20.5" cy="39" rx="3.3" ry="2" fill="#fb7185" opacity="0.88" />
      <ellipse cx="51.5" cy="39" rx="3.3" ry="2" fill="#fb7185" opacity="0.88" />
      <path d="M32.5 37.5C33.8 40 38.2 40 39.5 37.5" stroke="#38bdf8" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M24 53C24 50.5 29 49 36 49C43 49 48 50.5 48 53V58C48 60 46 61 43 61H29C26 61 24 60 24 58V53Z" fill="#ffffff" stroke="#fecdd3" strokeWidth="2" />
      <circle cx="36" cy="55" r="3" fill="#ff2a5f" />
    </svg>
  );
}

function renderInlineMarkdown(
  line: string,
  onNavigate: () => void,
  onInspectSku: (sku: string) => void
): React.ReactNode[] {
  const tokenRegex =
    /(\[[^\]\n]+\]\(https?:\/\/[^\s)]+\)|\*\*[^\n*]+?\*\*|#(MGT[\-_ ]*20\d{6}[\-_ ]*[A-Z0-9]{2,10})|\[((?:MGT|MG|PR|KH|POP|INNO|TW)[A-Z0-9\-_]{2,20})\]|#((?:MGT|MG|PR|KH|POP|INNO|TW)[A-Z0-9\-_]{2,20})\b)/gi;

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let k = 0;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];

    if (token.startsWith('[') && token.includes('](')) {
      const mLink = token.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
      if (mLink) {
        nodes.push(
          <a key={`lnk-${k++}`} href={mLink[2]} target="_blank" rel="noopener noreferrer" className="ai-md-link">
            {mLink[1]} <i className="fa-solid fa-up-right-from-square" style={{ fontSize: 10 }} />
          </a>
        );
      }
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(<strong key={`b-${k++}`}>{token.slice(2, -2)}</strong>);
    } else if (match[2]) {
      const ordCode = match[2].toUpperCase().replace(/\s+/g, '-');
      nodes.push(
        <Link
          key={`ord-${k++}`}
          href={`/orders?code=${encodeURIComponent(ordCode)}`}
          className="ai-order-chip"
          onClick={onNavigate}
        >
          <i className="fa-solid fa-box" /> #{ordCode}
        </Link>
      );
    } else if (match[3] || match[4]) {
      const sku = (match[3] || match[4]).toUpperCase();
      nodes.push(
        <button
          key={`sku-${k++}`}
          type="button"
          className="ai-sku-chip"
          title={`Bấm xem nhanh mẫu xe #${sku}`}
          onClick={() => onInspectSku(sku)}
        >
          <i className="fa-solid fa-magnifying-glass" style={{ fontSize: 10 }} /> #{sku}
        </button>
      );
    } else {
      nodes.push(token);
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < line.length) {
    nodes.push(line.slice(lastIndex));
  }
  return nodes;
}

function FormattedChatText({
  text,
  onNavigate,
  onInspectSku,
}: {
  text: string;
  onNavigate: () => void;
  onInspectSku: (sku: string) => void;
}) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  return (
    <div className="ai-md-body">
      {lines.map((raw, i) => {
        const trimmed = raw.trim();
        if (!trimmed) return <div key={i} className="ai-md-gap" />;
        const bullet = trimmed.match(/^(?:[-•*])\s+(.+)$/);
        if (bullet) {
          return (
            <div key={i} className="ai-md-li">
              <span className="ai-md-dot" />
              <span>{renderInlineMarkdown(bullet[1], onNavigate, onInspectSku)}</span>
            </div>
          );
        }
        return (
          <div key={i} className="ai-md-line">
            {renderInlineMarkdown(raw, onNavigate, onInspectSku)}
          </div>
        );
      })}
    </div>
  );
}

function ChatPayosCard({
  card,
  onToast,
  onOrderUpdated,
}: {
  card: ParsedPayosCard;
  onToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
  onOrderUpdated?: () => void;
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [checking, setChecking] = useState(false);
  const [liveState, setLiveState] = useState<'PENDING' | 'PAID' | 'CANCELLED'>('PENDING');
  const [statusNote, setStatusNote] = useState('');
  const [warnedExpiring, setWarnedExpiring] = useState(false);
  const inFlightRef = useRef(false);

  const remainSec = card.expiresAt > 0 ? Math.max(0, Math.floor((card.expiresAt - nowMs) / 1000)) : 0;
  const expired = card.expiresAt > 0 && remainSec === 0 && liveState === 'PENDING';
  const isExpiringSoon = liveState === 'PENDING' && card.expiresAt > 0 && remainSec > 0 && remainSec <= 60;

  useEffect(() => {
    if (!card.expiresAt || liveState !== 'PENDING') return;
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [card.expiresAt, liveState]);

  // Nhắc 1 lần duy nhất khi đơn PayOS còn dưới 60 giây (khớp HTML)
  useEffect(() => {
    if (isExpiringSoon && !warnedExpiring) {
      setWarnedExpiring(true);
      onToast(`⏰ Đơn #${card.orderCode} sắp hết hạn 5 phút — hoàn tất chuyển khoản kẻo tự hủy!`, 'info');
    }
  }, [isExpiringSoon, warnedExpiring, card.orderCode, onToast]);

  const checkLiveStatus = async (silent = false) => {
    if (!card.orderCode || inFlightRef.current) return;
    inFlightRef.current = true;
    if (!silent) setChecking(true);
    try {
      const res = await ordersApi.checkStatus(card.orderCode);
      const pSt = String(res?.paymentStatus || res?.order?.paymentStatus || '').toUpperCase();
      const oSt = String(res?.status || res?.order?.status || '').toUpperCase();
      if (pSt === 'PAID' || pSt === 'PARTIALLY_PAID') {
        if (liveState !== 'PAID') {
          setLiveState('PAID');
          setStatusNote('Hệ thống đã xác nhận thanh toán thành công!');
          onToast(`🎉 PayOS đã xác nhận thanh toán đơn #${card.orderCode}!`, 'success');
          onOrderUpdated?.();
        }
      } else if (oSt === 'CANCELLED') {
        if (liveState !== 'CANCELLED') {
          setLiveState('CANCELLED');
          setStatusNote('Đơn đã quá hạn 5 phút và tự động hủy.');
          onOrderUpdated?.();
        }
      } else if (!silent) {
        setStatusNote('PayOS chưa ghi nhận giao dịch. Chờ 10–15s sau khi chuyển rồi thử lại.');
      }
    } catch {
      if (!silent) setStatusNote('Chưa kiểm tra được trạng thái lúc này.');
    } finally {
      inFlightRef.current = false;
      if (!silent) setChecking(false);
    }
  };

  useEffect(() => {
    if (!card.orderCode || liveState !== 'PENDING') return;
    checkLiveStatus(true);
    if (expired) return;
    const pollTimer = setInterval(() => {
      if (document.hidden) return;
      checkLiveStatus(true);
    }, 5000);
    return () => clearInterval(pollTimer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card.orderCode, liveState, expired]);

  const mm = String(Math.floor(remainSec / 60)).padStart(2, '0');
  const ss = String(remainSec % 60).padStart(2, '0');

  const qrImageUrl =
    card.bin && card.accountNumber
      ? `https://img.vietqr.io/image/${encodeURIComponent(card.bin)}-${encodeURIComponent(
          card.accountNumber
        )}-compact2.png?amount=${Math.round(card.amount)}&addInfo=${encodeURIComponent(
          card.orderCode
        )}&accountName=${encodeURIComponent(card.accountName || 'DO QUOC THINH')}`
      : '';

  const handleCopy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      onToast(`Đã sao chép ${label}: ${value}`, 'success');
    } catch {
      onToast(`${label}: ${value}`, 'info');
    }
  };

  return (
    <div className={`ai-payos-card ${liveState === 'PAID' ? 'is-paid' : expired || liveState === 'CANCELLED' ? 'is-expired' : ''}`}>
      <div className="ai-payos-head">
        <div>
          <span className="ai-payos-badge">{card.isDeposit ? 'ĐẶT CỌC 30%' : 'FULL 100%'}</span>
          <strong className="ai-payos-code">#{card.orderCode}</strong>
        </div>
        {liveState === 'PAID' ? (
          <span className="badge badge-success"><i className="fa-solid fa-circle-check" /> Đã duyệt</span>
        ) : liveState === 'CANCELLED' || expired ? (
          <span className="badge badge-danger">Hết hạn 5p</span>
        ) : card.expiresAt > 0 ? (
          <span className="ai-payos-timer"><i className="fa-regular fa-clock" /> {mm}:{ss}</span>
        ) : null}
      </div>

      {isExpiringSoon && (
        <div className="ai-payos-warn">
          <i className="fa-solid fa-triangle-exclamation" /> Sắp hết hạn thanh toán ({mm}:{ss})! Đơn chưa chuyển sẽ tự động hủy &amp; hoàn kho.
        </div>
      )}

      <div className="ai-payos-amount-row">
        <span>Cần chuyển:</span>
        <strong>{formatVND(card.amount)}</strong>
      </div>
      {card.isDeposit && card.payableOnDelivery > 0 && (
        <div className="ai-payos-sub">Phần còn lại khi nhận xe: {formatVND(card.payableOnDelivery)}</div>
      )}

      {qrImageUrl && liveState === 'PENDING' && !expired && (
        <div className="ai-payos-qr-wrap">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qrImageUrl} alt={`VietQR ${card.orderCode}`} className="ai-payos-qr" />
        </div>
      )}

      {card.accountNumber && (
        <div className="ai-payos-bank">
          <div>
            <div>STK: <strong>{card.accountNumber}</strong></div>
            <div>Chủ TK: <strong>{card.accountName}</strong></div>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => handleCopy(card.accountNumber, 'STK')}
          >
            Copy STK
          </button>
        </div>
      )}

      <div className="ai-payos-actions">
        {card.checkoutUrl && liveState === 'PENDING' && !expired && (
          <a href={card.checkoutUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">
            Mở PayOS ↗
          </a>
        )}
        <button type="button" className="btn btn-outline btn-sm" disabled={checking} onClick={() => checkLiveStatus(false)}>
          {checking ? 'Đang kiểm tra...' : 'Kiểm tra đã duyệt'}
        </button>
      </div>

      {statusNote && <div className="ai-payos-note">{statusNote}</div>}
    </div>
  );
}

export default function AiChatWidget() {
  const { user, cart, addToCart, openQuickView, openCartDrawer, pushToast } = useStore();
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [resolvedIds, setResolvedIds] = useState<number[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadPreview, setUnreadPreview] = useState('');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loadedOnce, setLoadedOnce] = useState(false);
  const [pendingMerge, setPendingMerge] = useState<{ guestSessionId: string; messageCount: number; preview?: string } | null>(null);
  const [merging, setMerging] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastIdRef = useRef<number>(0);
  const catalogSigRef = useRef<string>('');

  const sessionId = useMemo(() => {
    const uid = Number(user?.userId || user?.id || 0);
    if (uid > 0) return `mgt_chat_user_${uid}`;
    return getOrCreateGuestSession();
  }, [user]);

  const loadFullHistory = useCallback(async () => {
    const savedGuestSid =
      typeof window !== 'undefined' && user ? window.localStorage.getItem(GUEST_SID_KEY) || undefined : undefined;
    try {
      const res = await chatApi.getMessages(sessionId, 0, savedGuestSid);
      if (Array.isArray(res?.messages)) {
        setMessages(res.messages);
        lastIdRef.current = res.messages.reduce((m, it) => Math.max(m, Number(it.id || 0)), 0);
      }
      if (Array.isArray(res?.resolvedIds)) setResolvedIds(res.resolvedIds);
      if (res?.catalogSig) catalogSigRef.current = res.catalogSig;
      setPendingMerge(res?.pendingGuestMerge || null);
      if (res?.clearGuestSession && typeof window !== 'undefined') {
        window.localStorage.removeItem(GUEST_SID_KEY);
      }
      setUnreadCount(0);
      setUnreadPreview('');
      setLoadedOnce(true);
    } catch {
      setLoadedOnce(true);
    }
  }, [sessionId, user]);

  // 0. Cho phép Mega Menu hoặc bất kỳ nút nào mở trực tiếp Bé Bot AI + Esc đóng chat
  useEffect(() => {
    const onOpenChat = () => setOpen(true);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) setOpen(false);
    };
    window.addEventListener('minigt:open-chat', onOpenChat);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('minigt:open-chat', onOpenChat);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  // 1. Poll nhẹ unread-count khi đóng chat (để hiện chấm đỏ khi PayOS duyệt / Admin trả lời / có mã SPX)
  useEffect(() => {
    if (open) return;
    let active = true;
    const pollUnread = async () => {
      if (!active || document.hidden) return;
      try {
        const r = await chatApi.getUnreadCount(sessionId);
        if (!active) return;
        const cnt = Number(r?.unreadCount || 0);
        setUnreadCount(cnt);
        setUnreadPreview(cnt > 0 ? String(r?.latestPreview || '') : '');
      } catch {
        // Ignore transient errors
      }
    };
    pollUnread();
    const timer = setInterval(pollUnread, 12000);
    const onVis = () => {
      if (!document.hidden) pollUnread();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [open, sessionId]);

  // 2. Khi mở chat: load lịch sử + poll delta mỗi 4s + tự refresh thẻ xe nếu catalogSig đổi
  useEffect(() => {
    if (!open) return;
    let active = true;
    loadFullHistory();

    const pullDelta = async () => {
      if (!active || document.hidden || lastIdRef.current <= 0) return;
      try {
        const delta = await chatApi.getMessages(sessionId, lastIdRef.current);
        if (!active) return;
        if (Array.isArray(delta?.resolvedIds)) setResolvedIds(delta.resolvedIds);
        if (delta?.catalogSig && catalogSigRef.current && delta.catalogSig !== catalogSigRef.current) {
          catalogSigRef.current = delta.catalogSig;
          await loadFullHistory();
          return;
        }
        if (delta?.unchanged || !Array.isArray(delta?.messages) || delta.messages.length === 0) return;
        setMessages((prev) => {
          const seen = new Set(prev.map((m) => Number(m.id || 0)).filter(Boolean));
          const fresh = delta.messages!.filter((m) => !m.id || !seen.has(Number(m.id)));
          if (fresh.length === 0) return prev;
          lastIdRef.current = fresh.reduce((mx, it) => Math.max(mx, Number(it.id || 0)), lastIdRef.current);
          return [...prev, ...fresh];
        });
      } catch {
        // Ignore transient poll errors
      }
    };

    const timer = setInterval(pullDelta, 4000);
    const onVis = () => {
      if (!document.hidden) pullDelta();
    };
    window.addEventListener('minigt:pull-chat', pullDelta);
    document.addEventListener('visibilitychange', onVis);

    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('minigt:pull-chat', pullDelta);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [open, sessionId, loadFullHistory]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  // 3. Bấm mã #MGT... trong văn bản chat -> mở QuickViewModal trực tiếp (giống HTML)
  const handleInspectSku = useCallback(
    async (sku: string) => {
      const target = sku.toUpperCase();
      try {
        const res = await productsApi.list({ search: target, pageSize: 5 });
        const exact =
          res.items.find((p) => String(p.sku || '').toUpperCase() === target) || res.items[0];
        if (exact) {
          openQuickView(exact);
          return;
        }
        const single = await productsApi.getOne(target);
        if (single) openQuickView(single);
      } catch {
        pushToast(`Không tìm thấy mẫu #${target} trong kho`, 'info');
      }
    },
    [openQuickView, pushToast]
  );

  const handleAddCardToCart = (card: ChatProductCard) => {
    const prod: Product = {
      id: Number(card.id || card.productId || 0),
      sku: card.sku,
      name: card.name,
      slug: card.sku.toLowerCase(),
      price: Number(card.priceBox || card.price || 0),
      priceBox: card.priceBox,
      priceCard: card.priceCard,
      discountPercent: card.discountPercent,
      stock: Number(card.stock ?? 5),
      stockBox: Number(card.stockBox ?? card.stock ?? 5),
      stockCard: Number(card.stockCard ?? 0),
      packagingType: card.packagingType || 'both',
      imageUrl: card.imageUrl,
      status: card.status || 'in_stock',
    };
    addToCart(prod);
    openCartDrawer();
  };

  const sendPrompt = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;
    setSending(true);
    if (!textOverride) setInput('');

    const optimistic: ChatMessage = {
      id: -Date.now(),
      sender_type: 'user',
      sender_name: user?.fullName || 'Bạn',
      message: text,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);

    try {
      const res = await chatApi.sendMessage({
        sessionId,
        message: text,
        customerName: user?.fullName,
        cartItems: cart.map((c) => ({
          productId: c.productId,
          sku: c.sku,
          name: c.name,
          packType: c.packType,
          quantity: c.quantity,
          price: c.unitPrice,
        })),
      });
      setMessages((prev) => {
        const cleaned = prev.filter((m) => m.id !== optimistic.id);
        const appended: ChatMessage[] = [];
        if (res?.userMessage) appended.push(res.userMessage);
        else appended.push(optimistic);
        if (res?.botMessage) appended.push(res.botMessage);
        lastIdRef.current = appended.reduce((mx, it) => Math.max(mx, Number(it.id || 0)), lastIdRef.current);
        return [...cleaned, ...appended];
      });
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Không thể kết nối Bé Bot AI'), 'error');
    } finally {
      setSending(false);
    }
  };

  // Lấy gợi ý động từ tin nhắn Bot mới nhất
  const latestSuggestions = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (m.sender_type === 'bot') {
        const list = m.suggestions || m.suggested_replies;
        if (Array.isArray(list) && list.length > 0) return list.slice(0, 3);
        break;
      }
    }
    return [];
  }, [messages]);

  const resolvedSet = useMemo(() => new Set(resolvedIds.map(Number)), [resolvedIds]);

  return (
    <div className="ai-widget-root">
      {open && (
        <section className={`ai-panel ${expanded ? 'is-expanded' : ''}`} aria-label="Trợ lý AI Bé Bot 1:64">
          <div className="ai-header">
            <div className="ai-header-brand">
              <div className="ai-avatar-circle">
                <BeBotAvatarSvg size={34} />
              </div>
              <div>
                <div className="ai-header-title">
                  <strong>Bé Bot Săn Xe</strong>
                  <span className="ai-pro-tag">AI 1:64</span>
                </div>
                <div className="ai-subtitle">
                  <span className="ai-online-dot" /> Trực tuyến 24/7 • Chốt đơn &amp; PayOS
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                className="ai-close-btn ai-expand-btn"
                onClick={() => setExpanded((v) => !v)}
                title={expanded ? 'Thu gọn khung chat' : 'Phóng to khung chat'}
                aria-label={expanded ? 'Thu gọn khung chat' : 'Phóng to khung chat'}
              >
                <i className={`fa-solid ${expanded ? 'fa-down-left-and-up-right-to-center' : 'fa-up-right-and-down-left-from-center'}`} />
              </button>
              <button type="button" className="ai-close-btn" onClick={() => setOpen(false)} aria-label="Đóng chat">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
          </div>

          <div className="ai-quick-bar">
            {['Xe sẵn hot nhất', 'Đơn hàng của tôi', 'Cách đặt cọc 30%', 'GDTT Showroom'].map((q) => (
              <button key={q} type="button" className="ai-quick-chip" onClick={() => sendPrompt(q)}>
                {q}
              </button>
            ))}
          </div>

          {pendingMerge && (
            <div className="ai-merge-banner">
              <div>
                <strong><i className="fa-solid fa-code-merge" /> Phát hiện {pendingMerge.messageCount} tin nhắn lúc chưa đăng nhập</strong>
                <div style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>
                  Bạn muốn gộp vào lịch sử tài khoản hay giữ riêng?
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={merging}
                  onClick={async () => {
                    setMerging(true);
                    try {
                      await chatApi.mergeGuest(pendingMerge.guestSessionId, 'merge');
                      window.localStorage.removeItem(GUEST_SID_KEY);
                      setPendingMerge(null);
                      await loadFullHistory();
                      pushToast('Đã gộp đoạn chat vãng lai vào tài khoản!', 'success');
                    } catch (err) {
                      pushToast(extractErrorMessage(err, 'Không gộp được hội thoại'), 'error');
                    } finally {
                      setMerging(false);
                    }
                  }}
                >
                  Gộp vào tài khoản
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={merging}
                  onClick={async () => {
                    setMerging(true);
                    try {
                      await chatApi.mergeGuest(pendingMerge.guestSessionId, 'discard');
                      window.localStorage.removeItem(GUEST_SID_KEY);
                      setPendingMerge(null);
                    } finally {
                      setMerging(false);
                    }
                  }}
                >
                  Giữ riêng
                </button>
              </div>
            </div>
          )}

          <div className="ai-messages" ref={scrollRef}>
            {loadedOnce && messages.length === 0 && (
              <div className="ai-bubble ai-bubble-bot">
                <div className="ai-sender"><i className="fa-solid fa-wand-magic-sparkles" /> Bé Bot AI Săn Xe</div>
                Xin chào! Em là <strong>Bé Bot Săn Xe 1:64</strong>. Anh/chị cần tìm mẫu Mini GT, hỏi giá Box/Card, lên đơn PayOS VietQR hay hẹn GDTT Showroom Biên Hòa cứ nhắn em nhé!
              </div>
            )}

            {messages.map((m, idx) => {
              if (m.sender_type === 'system') {
                return (
                  <div key={m.id ?? idx} className="ai-system-divider">
                    <span><i className="fa-solid fa-code-merge" /> {m.message}</span>
                  </div>
                );
              }
              const isUser = m.sender_type === 'user';
              const isAdmin = m.sender_type === 'admin';
              const isResolved = Boolean(m.escalation_resolved || (m.id && resolvedSet.has(Number(m.id))));
              const { cleanText, cards } = extractPayosCards(String(m.message || ''));

              return (
                <div key={m.id ?? idx} className={`ai-bubble ${isUser ? 'ai-bubble-user' : 'ai-bubble-bot'}`}>
                  {!isUser && (
                    <div className="ai-sender">
                      {isAdmin ? (
                        <><i className="fa-solid fa-user-shield" /> Admin Showroom</>
                      ) : (
                        <><i className="fa-solid fa-wand-magic-sparkles" /> Bé Bot AI Săn Xe</>
                      )}
                    </div>
                  )}

                  {isAdmin && m.reply_to_preview && (
                    <div className="ai-reply-quote">
                      <span><i className="fa-solid fa-reply" /> Phản hồi câu hỏi của bạn:</span>
                      <em>«{m.reply_to_preview}»</em>
                    </div>
                  )}

                  {cleanText && (
                    isUser ? (
                      <div className="ai-text">{cleanText}</div>
                    ) : (
                      <FormattedChatText
                        text={cleanText}
                        onNavigate={() => setOpen(false)}
                        onInspectSku={handleInspectSku}
                      />
                    )
                  )}

                  {isUser && m.needs_admin_reply && (
                    <div className={`ai-esc-tag ${isResolved ? 'resolved' : ''}`}>
                      <i className={`fa-solid ${isResolved ? 'fa-circle-check' : 'fa-paper-plane'}`} />{' '}
                      {isResolved ? 'Admin đã phản hồi câu hỏi này' : 'Đã báo lên Admin chờ giải đáp'}
                    </div>
                  )}

                  {cards.map((c, ci) => (
                    <ChatPayosCard
                      key={`${c.orderCode}-${ci}`}
                      card={c}
                      onToast={pushToast}
                      onOrderUpdated={() => {
                        setTimeout(() => window.dispatchEvent(new Event('minigt:pull-chat')), 350);
                      }}
                    />
                  ))}

                  {Array.isArray(m.matchedProductCards) && m.matchedProductCards.length > 0 && (
                    <div className="ai-cards">
                      {m.matchedProductCards.slice(0, 3).map((card) => (
                        <div key={card.sku} className="ai-mini-card">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={resolveImageUrl(card.imageUrl)} alt={card.name} />
                          <div className="ai-mini-info">
                            <div className="ai-mini-sku">#{card.sku} • 1:64</div>
                            <div className="ai-mini-name">{card.name}</div>
                            <div className="ai-mini-price">
                              Box: <strong>{formatVND(card.priceBox || card.price)}</strong>
                              {Number(card.priceCard || 0) > 0 && (
                                <> • Card: <strong>{formatVND(card.priceCard)}</strong></>
                              )}
                            </div>
                            <div className="ai-mini-actions">
                              <button
                                type="button"
                                className="ai-mini-btn"
                                onClick={() => handleInspectSku(card.sku)}
                              >
                                <i className="fa-regular fa-eye" /> Xem nhanh
                              </button>
                              <button
                                type="button"
                                className="ai-mini-btn primary"
                                onClick={() => handleAddCardToCart(card)}
                              >
                                <i className="fa-solid fa-cart-plus" /> + Giỏ
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {sending && (
              <div className="ai-bubble ai-bubble-bot ai-typing">Bé Bot đang tra kho &amp; trả lời...</div>
            )}
          </div>

          {latestSuggestions.length > 0 && !sending && (
            <div className="ai-suggestions-row">
              {latestSuggestions.map((s) => (
                <button key={s} type="button" className="ai-suggest-chip" onClick={() => sendPrompt(s)}>
                  {s}
                </button>
              ))}
            </div>
          )}

          <div className="ai-disclaimer">
            <i className="fa-solid fa-circle-info" /> Thông tin do AI tư vấn chỉ mang tính tham khảo • PayOS 24/7
          </div>

          <form
            className="ai-input-row"
            onSubmit={(e) => {
              e.preventDefault();
              sendPrompt();
            }}
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Nhập tên mẫu xe, mã MGT hoặc câu hỏi..."
              disabled={sending}
            />
            <button type="submit" className="ai-send-btn" disabled={sending || !input.trim()} aria-label="Gửi tin nhắn">
              <i className="fa-solid fa-paper-plane" />
            </button>
          </form>
        </section>
      )}

      {!open && unreadCount > 0 && unreadPreview && (
        <button type="button" className="ai-fab-preview" onClick={() => setOpen(true)}>
          <strong>Bé Bot vừa nhắn:</strong> {unreadPreview}
        </button>
      )}

      <button
        type="button"
        className="ai-fab"
        onClick={() => setOpen((v) => !v)}
        aria-label="Mở Trợ lý AI Bé Bot 1:64"
      >
        <span className="ai-fab-avatar">
          <BeBotAvatarSvg size={32} />
        </span>
        <span className="ai-fab-label">Hỏi Bé Bot 1:64!</span>
        {!open && unreadCount > 0 && (
          <span className="ai-fab-unread">{unreadCount > 9 ? '9+' : unreadCount}</span>
        )}
      </button>
    </div>
  );
}
