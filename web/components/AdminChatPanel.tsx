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
                <div>
                  <strong>Tầng 1 • Google Gemini</strong>
                  <div className="ai-tier-model">{gem?.defaultModel || 'gemini-3-flash-preview'}</div>
                </div>
                <span className={`badge ${gem?.configured ? 'badge-success' : 'badge-muted'}`}>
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
                <div>
                  <strong>Tầng 2 • Groq Dự phòng</strong>
                  <div className="ai-tier-model">{groq?.defaultModel || 'openai/gpt-oss-20b'}</div>
                </div>
                <span className={`badge ${groq?.configured ? 'badge-info' : 'badge-muted'}`}>
                  {groq?.configured ? 'Dự phòng sẵn sàng' : 'Chưa cấu hình'}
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
                <div>
                  <strong>Tầng 3 • Cloudflare AI</strong>
                  <div className="ai-tier-model">{cf?.defaultModel || 'llama-3.3-70b-instruct'}</div>
                </div>
                <span className={`badge ${cf?.configured ? 'badge-warn' : 'badge-muted'}`}>
                  {cf?.configured ? 'Dự phòng sẵn sàng' : 'Chưa cấu hình'}
                </span>
              </div>
              <div className="ai-tier-bar"><div style={{ width: `${cf?.usedPct ?? 0}%` }} /></div>
              <div className="ai-tier-stat">
                Đã dùng: <strong>{cf?.usedCalls ?? 0} / {cf?.dailyLimit ?? 250}</strong> lượt API ({cf?.usedPct ?? 0}%)
              </div>
              <div className="ai-tier-sub">
                Tự động gánh khi cả Gemini và Groq hết hạn mức ngày.
              </div>
            </div>

            <div className="ai-tier-card tier-4">
              <div className="ai-tier-top">
                <div>
                  <strong>Tầng 4 • Bé Bot AI 1:64</strong>
                  <div className="ai-tier-model">PostgreSQL Local Engine</div>
                </div>
                <span className="badge badge-success">Luôn sẵn sàng</span>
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
                        {String(m.message || '').replace(/\[PAYOS_CARD:([^|\]]+)[^\]]*\]/g, '[Thẻ VietQR PayOS #$1]')}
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
