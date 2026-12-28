'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { chatApi, extractErrorMessage } from '@/lib/api';
import { formatVND, resolveImageUrl, type ChatMessage } from '@/lib/types';
import { useStore } from './StoreProvider';

const GUEST_SID_KEY = 'minigt_next_chat_sid';

function getOrCreateGuestSession(): string {
  if (typeof window === 'undefined') return 'mgt_guest_ssr';
  const existing = window.localStorage.getItem(GUEST_SID_KEY);
  if (existing && /^mgt_guest_[a-zA-Z0-9_-]{6,64}$/.test(existing)) return existing;
  const created = `mgt_guest_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  window.localStorage.setItem(GUEST_SID_KEY, created);
  return created;
}

function parsePayosCard(text: string): {
  cleanText: string;
  payosCard: { orderCode?: string; amount?: number; qrCode?: string; checkoutUrl?: string } | null;
} {
  const match = text.match(/\[PAYOS_CARD:(\{[\s\S]*?\})\]/);
  if (!match) return { cleanText: text, payosCard: null };
  try {
    const parsed = JSON.parse(match[1]);
    return {
      cleanText: text.replace(match[0], '').trim(),
      payosCard: parsed,
    };
  } catch {
    return { cleanText: text, payosCard: null };
  }
}

export default function AiChatWidget() {
  const { user, cart, pushToast } = useStore();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loadedOnce, setLoadedOnce] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const sessionId = useMemo(() => {
    const uid = Number(user?.userId || user?.id || 0);
    if (uid > 0) return `mgt_chat_user_${uid}`;
    return getOrCreateGuestSession();
  }, [user]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const loadHistory = async () => {
      try {
        const res = await chatApi.getMessages(sessionId);
        if (!active) return;
        if (Array.isArray(res?.messages)) {
          setMessages(res.messages);
        }
        setLoadedOnce(true);
      } catch {
        setLoadedOnce(true);
      }
    };
    loadHistory();
    return () => {
      active = false;
    };
  }, [open, sessionId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  const sendPrompt = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;
    setSending(true);
    if (!textOverride) setInput('');

    const optimistic: ChatMessage = {
      id: Date.now(),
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
      if (res?.botMessage) {
        setMessages((prev) => [...prev, res.botMessage]);
      }
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Không thể kết nối Bé Bot AI'), 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="ai-widget-root">
      {open && (
        <section className="ai-panel" aria-label="Trợ lý AI Bé Bot 1:64">
          <div className="ai-header">
            <div>
              <strong>🤖 Bé Bot Săn Xe AI 1:64</strong>
              <div className="ai-subtitle">Gemini 3.x / Groq / Cloudflare • 24/7</div>
            </div>
            <button type="button" className="btn-icon" onClick={() => setOpen(false)} aria-label="Đóng chat">
              ✕
            </button>
          </div>

          <div className="ai-quick-bar">
            {['Xe sẵn hot nhất', 'Cách đặt cọc 30%', 'Ghép GDTT showroom'].map((q) => (
              <button key={q} type="button" className="chip-btn" onClick={() => sendPrompt(q)}>
                {q}
              </button>
            ))}
          </div>

          <div className="ai-messages" ref={scrollRef}>
            {loadedOnce && messages.length === 0 && (
              <div className="ai-bubble ai-bubble-bot">
                Xin chào! Em là <strong>Bé Bot Săn Xe 1:64</strong>. Anh/chị cần tìm mẫu Mini GT, hỏi giá Box/Card hay lên đơn PayOS/Showroom cứ nhắn em nhé!
              </div>
            )}

            {messages.map((m, idx) => {
              const isUser = m.sender_type === 'user';
              const { cleanText, payosCard } = parsePayosCard(String(m.message || ''));
              return (
                <div key={m.id ?? idx} className={`ai-bubble ${isUser ? 'ai-bubble-user' : 'ai-bubble-bot'}`}>
                  {!isUser && (
                    <div className="ai-sender">
                      {m.sender_type === 'admin' ? '👑 Admin Showroom' : '🤖 Bé Bot AI'}
                    </div>
                  )}
                  <div className="ai-text">{cleanText}</div>

                  {payosCard && (
                    <div className="ai-payos-box">
                      <div className="ai-payos-title">
                        💳 VietQR PayOS • #{payosCard.orderCode}
                      </div>
                      {payosCard.amount && (
                        <div className="ai-payos-amount">{formatVND(payosCard.amount)}</div>
                      )}
                      {payosCard.checkoutUrl && (
                        <a
                          href={payosCard.checkoutUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-primary btn-sm"
                        >
                          Mở cổng PayOS ↗
                        </a>
                      )}
                    </div>
                  )}

                  {Array.isArray(m.matchedProductCards) && m.matchedProductCards.length > 0 && (
                    <div className="ai-cards">
                      {m.matchedProductCards.slice(0, 3).map((card) => (
                        <Link
                          key={card.sku}
                          href={`/products/${card.id || card.productId || card.sku}`}
                          className="ai-mini-card"
                          onClick={() => setOpen(false)}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={resolveImageUrl(card.imageUrl)} alt={card.name} />
                          <div>
                            <div className="ai-mini-sku">#{card.sku}</div>
                            <div className="ai-mini-name">{card.name}</div>
                            <div className="ai-mini-price">
                              {formatVND(card.priceBox || card.price)}
                            </div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {sending && (
              <div className="ai-bubble ai-bubble-bot ai-typing">Bé Bot đang tra kho & trả lời...</div>
            )}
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
              placeholder="Hỏi mã MGT, giá xe, lên đơn..."
              disabled={sending}
            />
            <button type="submit" className="btn btn-primary btn-sm" disabled={sending || !input.trim()}>
              Gửi
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        className="ai-fab"
        onClick={() => setOpen((v) => !v)}
        aria-label="Mở Trợ lý AI Bé Bot 1:64"
      >
        <span>🤖</span>
        <span>Bé Bot AI</span>
      </button>
    </div>
  );
}
