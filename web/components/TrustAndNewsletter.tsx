'use client';

import { useState } from 'react';
import { extractErrorMessage, newsletterApi } from '@/lib/api';
import { useStore } from './StoreProvider';

const TOPICS = [
  { key: 'preorder', label: 'Pre-Order Đợt Mới' },
  { key: 'lbwk', label: 'Liberty Walk LBWK' },
  { key: 'f1', label: 'Formula 1' },
  { key: 'ao_racing', label: 'AO Racing / GT3' },
  { key: 'promo', label: 'Ưu Đãi & Voucher' },
];

export default function TrustAndNewsletter() {
  const { pushToast } = useStore();
  const [email, setEmail] = useState('');
  const [topics, setTopics] = useState<string[]>(['preorder']);
  const [submitting, setSubmitting] = useState(false);
  const [doneMsg, setDoneMsg] = useState('');

  const toggleTopic = (key: string) => {
    setTopics((prev) => {
      if (prev.includes(key)) {
        return prev.length > 1 ? prev.filter((k) => k !== key) : prev;
      }
      return [...prev, key];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    setDoneMsg('');
    try {
      const res = await newsletterApi.subscribe(email.trim(), topics);
      setDoneMsg(res.message);
      setEmail('');
      pushToast(res.message, 'success');
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Không thể đăng ký email lúc này'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <section className="trust-section" id="preorder-workflow">
        <div className="section-kicker">MINH BẠCH &amp; AN TÂM TUYỆT ĐỐI</div>
        <h2 className="section-title">Quy Trình &amp; Cam Kết Đặt Cọc Chính Hãng 1:64</h2>
        <div className="trust-grid">
          <div className="trust-card">
            <span className="trust-step">01</span>
            <h3>Chọn Bản Box / Vỉ Card &amp; Cọc 30%</h3>
            <p>
              Chọn mẫu yêu thích, áp mã thành viên VIP và quét mã VietQR PayOS trực tiếp trên web hoặc qua Bé Bot AI.
            </p>
          </div>
          <div className="trust-card">
            <span className="trust-step">02</span>
            <h3>Duyệt Tự Động Trong 30 Giây</h3>
            <p>
              Cổng PayOS tự động đối soát 24/7, khóa giữ tồn kho ngay lập tức. Quá 5 phút chưa chuyển hệ thống tự hủy minh bạch.
            </p>
          </div>
          <div className="trust-card">
            <span className="trust-step">03</span>
            <h3>Đóng Gói 3 Lớp Hoặc GDTT 0đ</h3>
            <p>
              Giao toàn quốc qua SPX Express bọc chống sốc 3 lớp, hoặc ghé Showroom 38/2 Võ Thị Sáu, Biên Hòa lấy trực tiếp trong 7 ngày.
            </p>
          </div>
          <div className="trust-card">
            <span className="trust-step">04</span>
            <h3>Cam Kết Chính Hãng &amp; Bảo Hành Hộp</h3>
            <p>
              100% mô hình bản quyền TSM-Model, Pop Race, Kaido House nguyên seal. Đổi mới nếu lỗi nhà sản xuất hoặc móp nặng do vận chuyển.
            </p>
          </div>
        </div>
      </section>

      <section className="newsletter-banner">
        <div className="newsletter-copy">
          <span className="hero-kicker">KHÔNG BỎ LỠ MẪU HIẾM</span>
          <h2>Đăng Ký Nhận Thông Báo Mở Cọc Đợt Kế Tiếp</h2>
          <p>
            Chọn nhóm dòng xe bạn sưu tầm để nhận lịch mở cọc, giá Box/Card và ưu đãi VIP sớm nhất qua email. Không spam.
          </p>
          <div className="newsletter-topics">
            {TOPICS.map((t) => {
              const active = topics.includes(t.key);
              return (
                <button
                  key={t.key}
                  type="button"
                  className={`nl-topic-btn ${active ? 'active' : ''}`}
                  onClick={() => toggleTopic(t.key)}
                >
                  {active ? '✓ ' : '+ '}
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="newsletter-form">
          <input
            type="email"
            required
            className="input"
            placeholder="Nhập địa chỉ email nhận tin..."
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Đang gửi...' : 'Đăng ký ngay →'}
          </button>
          {doneMsg && <div className="nl-success-msg">✅ {doneMsg}</div>}
        </form>
      </section>
    </>
  );
}
