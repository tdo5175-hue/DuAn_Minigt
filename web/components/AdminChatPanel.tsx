'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminApi, extractErrorMessage } from '@/lib/api';

interface ProviderQuota {
  configured?: boolean;
  defaultModel?: string;
  cooldownSec?: number;
  dailyLimit?: number;
  usedCalls?: number;
  remainingCalls?: number;
  usedPct?: number;
  today?: {
    chatReplies?: number;
    toolCalls?: number;
    rateLimit429?: number;
    avgLatencyMs?: number;
  };
  last30d?: {
    chatReplies?: number;
  };
}

interface AiUsageData {
  dateVn?: string;
  providers?: {
    gemini?: ProviderQuota;
    groq?: ProviderQuota;
    cloudflare?: ProviderQuota;
    localFallback?: {
      today?: { chatReplies?: number };
      last30d?: { chatReplies?: number };
    };
  };
}

interface ConvRow {
  id: number;
  user_id?: number | null;
  customer_name?: string;
  customer_email?: string;
  customer_phone?: string;
  status: string;
  unread_admin?: number;
  pending_count?: number;
  total_messages?: number;
  is_pinned?: boolean;
  last_message?: string;
  last_sender_type?: string;
  last_message_time?: string;
  updated_at?: string;
}

interface AdminChatMsg {
  id: number;
  sender_type: string;
  sender_name?: string;
  message: string;
  needs_admin_reply?: boolean;
  escalation_resolved?: boolean;
  reply_to_preview?: string | null;
  created_at?: string;
}

function getInitials(name?: string) {
  const parts = String(name || 'KH').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return (parts[0] || 'KH').slice(0, 2).toUpperCase();
}

function renderChatMessageClean(raw: string) {
  const text = String(raw || '').replace(/\[PAYOS_CARD:([^|\]]+)[^\]]*\]/g, '[Thẻ VietQR PayOS #$1]');
  const parts = text.split(/(\*\*[^*\n]+\*\*)/g);
  return parts.map((seg, i) =>
    seg.startsWith('**') && seg.endsWith('**') ? (
      <strong key={i}>{seg.slice(2, -2)}</strong>
    ) : (
      <span key={i}>{seg}</span>
    )
  );
}

function GeminiBrandIcon() {
  return (
    <span className="ai-tier-icon is-gemini" aria-hidden="true">
      <svg viewBox="0 0 32 32" width="22" height="22" fill="none">
        <defs>
          <linearGradient id="nextGeminiGrad" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1BA1E3" />
            <stop offset="45%" stopColor="#5489D6" />
            <stop offset="80%" stopColor="#9B72CB" />
            <stop offset="100%" stopColor="#D96570" />
          </linearGradient>
        </defs>
        <path d="M16 2.5C17.3 10.2 21.8 14.7 29.5 16C21.8 17.3 17.3 21.8 16 29.5C14.7 21.8 10.2 17.3 2.5 16C10.2 14.7 14.7 10.2 16 2.5Z" fill="url(#nextGeminiGrad)" />
      </svg>
    </span>
  );
}

function GroqBrandIcon() {
  return (
    <span className="ai-tier-icon is-groq" aria-hidden="true">
      <svg viewBox="0 0 32 32" width="22" height="22" fill="none">
        <defs>
          <linearGradient id="nextGroqGrad" x1="3" y1="3" x2="29" y2="29" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F55036" />
            <stop offset="100%" stopColor="#FF8149" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="28" height="28" rx="8" fill="url(#nextGroqGrad)" />
        <path d="M16 8.2C11.7 8.2 8.2 11.7 8.2 16C8.2 20.3 11.7 23.8 16 23.8C19.8 23.8 22.9 21.1 23.6 17.5H16.2V14.7H23.8V16.2C23.8 22.2 20.3 25.5 16 25.5C10.8 25.5 6.5 21.2 6.5 16C6.5 10.8 10.8 6.5 16 6.5C18.9 6.5 21.5 7.8 23.2 9.9L20.8 11.9C19.6 10.4 17.9 9.5 16 9.5C12.4 9.5 9.5 12.4 9.5 16C9.5 19.6 12.4 22.5 16 22.5C18.8 22.5 20.9 20.9 21.6 18.6H16V15.8H24.6V16.4C24.6 21.4 20.8 24.8 16 24.8" fill="#ffffff" />
        <circle cx="16" cy="16" r="2.2" fill="#ffffff" />
      </svg>
    </span>
  );
}

function CloudflareBrandIcon() {
  return (
    <span className="ai-tier-icon is-cloudflare" aria-hidden="true">
      <svg viewBox="0 0 32 32" width="22" height="22" fill="none">
        <path d="M23.6 22.2H9.2C6.9 22.2 5 20.4 5 18.1C5 16.1 6.4 14.4 8.3 14.1C8.8 10.9 11.6 8.5 14.9 8.5C18.3 8.5 21.1 10.9 21.6 14.2C21.8 14.2 22 14.1 22.3 14.1C24.7 14.1 26.7 16 26.7 18.3C26.7 20.5 25.3 22.2 23.6 22.2Z" fill="#F38020" />
        <path d="M24.2 22.2H18.1C18.1 20.2 19.8 18.5 21.9 18.5C23.5 18.5 24.9 19.4 25.5 20.8C25.2 21.6 24.7 22.2 24.2 22.2Z" fill="#FAAE40" />
      </svg>
    </span>
  );
}

function LocalBotBrandIcon() {
  return (
    <span className="ai-tier-icon is-local" aria-hidden="true">
      <svg viewBox="0 0 36 36" width="24" height="24" fill="none">
        <line x1="18" y1="3.5" x2="18" y2="8.5" stroke="#e10600" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="18" cy="3.5" r="2.2" fill="#e10600" />
        <rect x="4" y="14" width="3.2" height="8" rx="1.6" fill="#cbd5e1" />
        <rect x="28.8" y="14" width="3.2" height="8" rx="1.6" fill="#cbd5e1" />
        <rect x="7" y="8" width="22" height="20" rx="8" fill="#ffffff" stroke="#e10600" strokeWidth="2" />
        <path d="M13 8H23V10.6C23 11.4 22.3 12 21.5 12H14.5C13.7 12 13 11.4 13 10.6V8Z" fill="#e10600" />
        <rect x="10.2" y="13.8" width="15.6" height="9.4" rx="4.2" fill="#0f172a" />
        <circle cx="14.6" cy="18.3" r="1.9" fill="#38bdf8" />
        <circle cx="21.4" cy="18.3" r="1.9" fill="#38bdf8" />
        <path d="M15.4 21.1C16.2 22 19.8 22 20.6 21.1" stroke="#38bdf8" strokeWidth="1.3" strokeLinecap="round" />
        <circle cx="10.8" cy="24.8" r="1.3" fill="#fda4af" />
        <circle cx="25.2" cy="24.8" r="1.3" fill="#fda4af" />
      </svg>
    </span>
  );
}

export default function AdminChatPanel({
  onToast,
}: {
  onToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const [aiUsage, setAiUsage] = useState<AiUsageData | null>(null);
  const [quotaExpanded, setQuotaExpanded] = useState(true);
  const [conversations, setConversations] = useState<ConvRow[]>([]);
  const [summary, setSummary] = useState<Record<string, number>>({});
  const [filterStatus, setFilterStatus] = useState<'all' | 'waiting_admin' | 'admin_joined' | 'bot_active'>('all');
  const [search, setSearch] = useState('');
  const [activeConvId, setActiveConvId] = useState<number | null>(null);
  const [messages, setMessages] = useState<AdminChatMsg[]>([]);
  const [replyText, setReplyText] = useState('');
  const [quoteMsg, setQuoteMsg] = useState<AdminChatMsg | null>(null);
  const [sending, setSending] = useState(false);

  const loadInbox = useCallback(async () => {
    try {
      const [usageRes, convRes] = await Promise.all([
        adminApi.getAiUsage().catch(() => null),
        adminApi.getChatConversations({
          status: filterStatus === 'all' ? undefined : filterStatus,
          search: search.trim() || undefined,
        }),
      ]);
      if (usageRes) setAiUsage(usageRes);
      setConversations(convRes.items || []);
      setSummary(convRes.summary || {});
      setActiveConvId((prev) => prev ?? (convRes.items?.[0]?.id ?? null));
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status !== 401) onToast(extractErrorMessage(err, 'Không tải được hộp thư AI Chat'), 'error');
    }
  }, [filterStatus, search, onToast]);

  const loadActiveThread = useCallback(async (cid: number) => {
    try {
      const res = await adminApi.getChatMessages(cid);
      setMessages(res.messages || []);
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status !== 401) onToast(extractErrorMessage(err, 'Không tải được tin nhắn'), 'error');
    }
  }, [onToast]);

  useEffect(() => {
    loadInbox();
  }, [loadInbox]);

  useEffect(() => {
    if (activeConvId) loadActiveThread(activeConvId);
  }, [activeConvId, loadActiveThread]);

  const activeConv = conversations.find((c) => c.id === activeConvId) || null;

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConvId || !replyText.trim() || sending) return;
    setSending(true);
    try {
      await adminApi.replyChat(activeConvId, replyText.trim(), quoteMsg?.id || null);
      setReplyText('');
      setQuoteMsg(null);
      await Promise.all([loadActiveThread(activeConvId), loadInbox()]);
      onToast('Đã gửi phản hồi trực tiếp tới khách hàng!', 'success');
    } catch (err) {
      onToast(extractErrorMessage(err, 'Gửi phản hồi thất bại'), 'error');
    } finally {
      setSending(false);
    }
  };

  const handleStatusChange = async (status: 'resolved' | 'bot_active') => {
    if (!activeConvId) return;
    try {
      await adminApi.updateChatStatus(activeConvId, status);
      await Promise.all([loadActiveThread(activeConvId), loadInbox()]);
      onToast(status === 'resolved' ? 'Đã đánh dấu hoàn tất hội thoại' : 'Đã bàn giao lại cho Bé Bot AI', 'success');
    } catch (err) {
      onToast(extractErrorMessage(err, 'Cập nhật trạng thái thất bại'), 'error');
    }
  };

  const handlePin = async () => {
    if (!activeConvId) return;
    try {
      const res = await adminApi.togglePinChat(activeConvId);
      await loadInbox();
      onToast(res?.isPinned ? 'Đã ghim lưu vĩnh viễn hội thoại' : 'Đã bỏ ghim hội thoại', 'success');
    } catch (err) {
      onToast(extractErrorMessage(err, 'Thao tác ghim thất bại'), 'error');
    }
  };

  const handleDelete = async () => {
    if (!activeConvId || !window.confirm('Xóa vĩnh viễn cuộc hội thoại này?')) return;
    try {
      await adminApi.deleteChat(activeConvId);
      setActiveConvId(null);
      setMessages([]);
      await loadInbox();
      onToast('Đã xóa cuộc hội thoại', 'info');
    } catch (err) {
      onToast(extractErrorMessage(err, 'Xóa hội thoại thất bại'), 'error');
    }
  };

  const gem = aiUsage?.providers?.gemini;
  const groq = aiUsage?.providers?.groq;
  const cf = aiUsage?.providers?.cloudflare;
  const local = aiUsage?.providers?.localFallback;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* 4-Tier AI Engine Quota Monitor (Matches HTML Admin Screenshot 2) */}
      <section className="panel">
        <div className="section-head" style={{ marginBottom: quotaExpanded ? 14 : 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <strong style={{ fontSize: '1rem' }}>
              <i className="fa-solid fa-sparkles" style={{ color: '#7c3aed' }} /> Bộ máy Bé Bot AI
            </strong>
            <span className="badge badge-success">
              Đang chạy: Gemini Thinking + Tool DB
            </span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={loadInbox}>
              <i className="fa-solid fa-rotate" /> Làm mới
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setQuotaExpanded((v) => !v)}>
              {quotaExpanded ? 'Thu gọn' : 'Mở rộng'}
            </button>
          </div>
        </div>

        {quotaExpanded && (
          <div className="ai-tier-grid">
            <div className="ai-tier-card tier-1">
              <div className="ai-tier-top">
                <div className="ai-tier-identity">
                  <GeminiBrandIcon />
                  <div style={{ minWidth: 0 }}>
                    <strong>Tầng 1 • Google Gemini</strong>
                    <div className="ai-tier-model">{gem?.defaultModel || 'gemini-3-flash-preview'}</div>
                  </div>
                </div>
                <span className={`badge ai-tier-badge ${gem?.configured ? 'badge-success' : 'badge-muted'}`}>
                  {gem?.cooldownSec ? `Chờ ${gem.cooldownSec}s` : gem?.configured ? 'Hoạt động' : 'Chưa cấu hình'}
                </span>
              </div>
              <div className="ai-tier-bar"><div style={{ width: `${gem?.usedPct ?? 0}%` }} /></div>
              <div className="ai-tier-stat">
                Đã dùng: <strong>{gem?.usedCalls ?? 0} / {gem?.dailyLimit ?? 500}</strong> lượt API ({gem?.usedPct ?? 0}%)
              </div>
              <div className="ai-tier-sub">
                {gem?.today?.chatReplies ?? 0} câu trả lời • {gem?.today?.toolCalls ?? 0} Tool DB • {gem?.today?.rateLimit429 ?? 0} lần 429 • TB {gem?.today?.avgLatencyMs ?? 0}ms
              </div>
            </div>

            <div className="ai-tier-card tier-2">
              <div className="ai-tier-top">
                <div className="ai-tier-identity">
                  <GroqBrandIcon />
                  <div style={{ minWidth: 0 }}>
                    <strong>Tầng 2 • Groq Dự phòng</strong>
                    <div className="ai-tier-model">{groq?.defaultModel || 'openai/gpt-oss-20b'}</div>
                  </div>
                </div>
                <span className={`badge ai-tier-badge ${groq?.configured ? 'badge-info' : 'badge-muted'}`}>
                  {groq?.configured ? 'Sẵn sàng' : 'Chưa cấu hình'}
                </span>
              </div>
              <div className="ai-tier-bar"><div style={{ width: `${groq?.usedPct ?? 0}%` }} /></div>
              <div className="ai-tier-stat">
                Đã dùng: <strong>{groq?.usedCalls ?? 0} / {groq?.dailyLimit ?? 1000}</strong> lượt API ({groq?.usedPct ?? 0}%)
              </div>
              <div className="ai-tier-sub">
                Tự động kích hoạt khi Gemini chạm hạn mức 429 hoặc phản hồi chậm.
              </div>
            </div>

            <div className="ai-tier-card tier-3">
              <div className="ai-tier-top">
                <div className="ai-tier-identity">
                  <CloudflareBrandIcon />
                  <div style={{ minWidth: 0 }}>
                    <strong>Tầng 3 • Cloudflare AI</strong>
                    <div className="ai-tier-model">{cf?.defaultModel || 'llama-3.3-70b-instruct'}</div>
                  </div>
                </div>
                <span className={`badge ai-tier-badge ${cf?.configured ? 'badge-warn' : 'badge-muted'}`}>
                  {cf?.configured ? 'Sẵn sàng' : 'Chưa có key'}
                </span>
              </div>
              <div className="ai-tier-bar"><div style={{ width: `${cf?.usedPct ?? 0}%` }} /></div>
              <div className="ai-tier-stat">
                Đã dùng: <strong>{cf?.usedCalls ?? 0} / {cf?.dailyLimit ?? 250}</strong> lượt API ({cf?.usedPct ?? 0}%)
              </div>
              <div className="ai-tier-sub">
                {cf?.configured
                  ? 'Tự động gánh khi cả Gemini và Groq hết hạn mức ngày.'
                  : 'Thiếu CLOUDFLARE_ACCOUNT_ID / API_TOKEN trong .env máy local.'}
              </div>
            </div>

            <div className="ai-tier-card tier-4">
              <div className="ai-tier-top">
                <div className="ai-tier-identity">
                  <LocalBotBrandIcon />
                  <div style={{ minWidth: 0 }}>
                    <strong>Tầng 4 • Bé Bot 1:64</strong>
                    <div className="ai-tier-model">PostgreSQL Local Engine</div>
                  </div>
                </div>
                <span className="badge badge-success ai-tier-badge">Luôn sẵn sàng</span>
              </div>
              <div className="ai-tier-stat" style={{ marginTop: 10 }}>
                Fallback hôm nay: <strong>{local?.today?.chatReplies ?? 0} câu</strong>
              </div>
              <div className="ai-tier-stat">
                30 ngày qua: <strong>{local?.last30d?.chatReplies ?? 0} câu AI</strong>
              </div>
              <div className="ai-tier-sub">
                Token hôm nay: 0 • Mini-Agent DB + FAQ tự chạy 0đ khi hết quota.
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Split Customer Chat Inbox (Matches HTML Admin Screenshot 2) */}
      <section className="admin-chat-split">
        <aside className="panel admin-inbox-col">
          <div className="section-head" style={{ marginBottom: 10 }}>
            <strong><i className="fa-solid fa-comments" style={{ color: 'var(--accent)' }} /> Hộp Thư Khách Hàng</strong>
            <button type="button" className="btn btn-outline btn-sm" onClick={loadInbox}>
              <i className="fa-solid fa-rotate" />
            </button>
          </div>

          <input
            className="input"
            style={{ marginBottom: 10, padding: '8px 11px', fontSize: '0.84rem' }}
            placeholder="Tìm tên khách, SĐT, nội dung câu hỏi..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <div className="admin-inbox-filters">
            {(
              [
                ['all', `Tất cả (${summary.total_conversations ?? conversations.length})`],
                ['waiting_admin', `Cần trả lời (${summary.waiting_conversations ?? 0})`],
                ['admin_joined', `Đang chat (${summary.active_admin_conversations ?? 0})`],
                ['bot_active', `AI tự động (${summary.bot_handled_conversations ?? 0})`],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                className={`inbox-filter-pill ${filterStatus === k ? 'active' : ''}`}
                onClick={() => setFilterStatus(k)}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="admin-conv-list">
            {conversations.length === 0 ? (
              <div style={{ textAlign: 'center', color: 'var(--muted)', fontSize: '0.84rem', padding: 20 }}>
                Không có hội thoại nào khớp bộ lọc.
              </div>
            ) : (
              conversations.map((c) => {
                const isActive = c.id === activeConvId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={`admin-conv-item ${isActive ? 'active' : ''}`}
                    onClick={() => setActiveConvId(c.id)}
                  >
                    <div className="conv-avatar">{getInitials(c.customer_name)}</div>
                    <div className="conv-meta">
                      <div className="conv-top">
                        <strong>
                          {c.is_pinned ? '📌 ' : ''}
                          {c.customer_name || 'Khách vãng lai'}
                        </strong>
                        <small>
                          {c.last_message_time
                            ? new Date(c.last_message_time).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })
                            : ''}
                        </small>
                      </div>
                      <div className="conv-preview">
                        {String(c.last_message || 'Chưa có tin nhắn').replace(/\[PAYOS_CARD:[^\]]+\]/g, '[Mã QR PayOS]').slice(0, 68)}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        <div className="panel admin-thread-col">
          {!activeConv ? (
            <div style={{ textAlign: 'center', color: 'var(--muted)', padding: 48 }}>
              Chọn một cuộc hội thoại ở bên trái để xem chi tiết &amp; phản hồi trực tiếp.
            </div>
          ) : (
            <>
              <div className="admin-thread-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div className="conv-avatar">{getInitials(activeConv.customer_name)}</div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong>{activeConv.customer_name || 'Khách vãng lai'}</strong>
                      <span className="badge badge-info">
                        {activeConv.status === 'waiting_admin'
                          ? '⏳ Chờ Admin'
                          : activeConv.status === 'admin_joined'
                          ? '👑 Admin đang chat'
                          : '✨ Bé Bot AI tự giải đáp'}
                      </span>
                    </div>
                    <small style={{ color: 'var(--muted)' }}>
                      {activeConv.user_id ? `Hội viên #${activeConv.user_id}` : 'Khách vãng lai • Tự xóa sau 7 ngày'} • Tổng {activeConv.total_messages ?? messages.length} tin nhắn
                    </small>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-outline btn-sm" onClick={handlePin}>
                    <i className="fa-solid fa-thumbtack" /> {activeConv.is_pinned ? 'Bỏ ghim' : 'Ghim'}
                  </button>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => handleStatusChange('resolved')}>
                    <i className="fa-solid fa-check" /> Hoàn tất
                  </button>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => handleStatusChange('bot_active')}>
                    <i className="fa-solid fa-robot" /> Giao Bé Bot
                  </button>
                  <button type="button" className="btn btn-outline btn-sm" style={{ color: 'var(--danger)' }} onClick={handleDelete}>
                    <i className="fa-solid fa-trash" /> Xóa
                  </button>
                </div>
              </div>

              <div className="admin-thread-messages">
                {messages.map((m) => {
                  const isUser = m.sender_type === 'user';
                  const isAdmin = m.sender_type === 'admin';
                  return (
                    <div
                      key={m.id}
                      className={`admin-msg-row ${isUser ? 'from-user' : isAdmin ? 'from-admin' : 'from-bot'}`}
                    >
                      <div className="admin-msg-sender">
                        {isUser ? (
                          <><i className="fa-solid fa-user" /> {m.sender_name || activeConv.customer_name || 'Khách hàng'}</>
                        ) : isAdmin ? (
                          <><i className="fa-solid fa-user-shield" /> {m.sender_name || 'Admin Showroom'}</>
                        ) : (
                          <><i className="fa-solid fa-wand-magic-sparkles" /> Bé Bot AI Săn Xe</>
                        )}
                        {m.created_at && (
                          <span style={{ fontWeight: 400, marginLeft: 8 }}>
                            {new Date(m.created_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        )}
                      </div>
                      {m.reply_to_preview && (
                        <div className="ai-reply-quote">
                          <span>↩ Trích dẫn:</span>
                          <em>«{m.reply_to_preview}»</em>
                        </div>
                      )}
                      <div className="admin-msg-bubble">
                        {renderChatMessageClean(m.message)}
                      </div>
                      {isUser && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ padding: '2px 6px', fontSize: '0.74rem', alignSelf: 'flex-start' }}
                          onClick={() => setQuoteMsg(m)}
                        >
                          <i className="fa-solid fa-reply" /> Trích dẫn trả lời
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {quoteMsg && (
                <div className="admin-quote-bar">
                  <span>↩ Đang trích dẫn: «{quoteMsg.message.slice(0, 80)}»</span>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setQuoteMsg(null)}>✕</button>
                </div>
              )}

              <form onSubmit={handleSendReply} className="admin-reply-form">
                <input
                  className="input"
                  placeholder="Nhập câu trả lời của Admin Showroom gửi thẳng vào khung chat khách..."
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  disabled={sending}
                />
                <button type="submit" className="btn btn-primary" disabled={sending || !replyText.trim()}>
                  <i className="fa-solid fa-paper-plane" /> Gửi
                </button>
              </form>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
