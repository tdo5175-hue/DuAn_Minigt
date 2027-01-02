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
  const { pushToast, openAiChat } = useStore();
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
      {/* Collector 1:64 Scale Guide & Box vs Card Comparison Hub (Khớp HTML gốc) */}
      <section className="collector-hub-section" id="collector-hub">
        <div className="section-kicker">CHUẨN MỰC DÀNH RIÊNG CHO NGƯỜI CHƠI 1:64</div>
        <h2 className="section-title">Cẩm Nang Tỉ Lệ 1:64 &amp; Chọn Bản Box / Vỉ Card</h2>

        <div className="collector-hub-grid">
          <div className="collector-tool-card">
            <div className="hub-card-head">
              <div className="hub-icon-box"><i className="fa-solid fa-ruler-combined" /></div>
              <div>
                <span>CHUẨN KÍCH THƯỚC DIE-CAST</span>
                <h3>Tỉ Lệ 1:64 Thực Tế (~7.3 cm)</h3>
              </div>
            </div>
            <div className="scale-visual-ruler">
              <div className="ruler-sub">Nằm gọn trong lòng bàn tay • Thân đúc hợp kim Zinc Alloy</div>
              <div className="ruler-bar">
                <span>0 cm</span>
                <div className="ruler-car-pill"><i className="fa-solid fa-car-side" /> ~7.0 – 7.5 cm</div>
                <span>7.5 cm</span>
              </div>
              <div className="ruler-specs">
                <span><i className="fa-solid fa-circle-dot" /> Lốp cao su thật</span>
                <span><i className="fa-solid fa-cubes" /> Gầm kim loại chi tiết</span>
                <span><i className="fa-solid fa-mirror" /> Kính chiếu hậu rời</span>
              </div>
            </div>
          </div>

          <div className="collector-tool-card">
            <div className="hub-card-head">
              <div className="hub-icon-box is-sky"><i className="fa-solid fa-box-open" /></div>
              <div>
                <span>SO SÁNH ĐÓNG GÓI</span>
                <h3>Hộp Giấy (Box) vs Vỉ Nhựa (Card)</h3>
              </div>
            </div>
            <div className="pack-compare-grid">
              <div className="pack-compare-box">
                <strong><i className="fa-solid fa-box" /> Bản Hộp Box Seal</strong>
                <ul>
                  <li>Tiết kiệm 40.000đ – 100.000đ/xe</li>
                  <li>Gọn gàng, dễ mở chụp ảnh diorama</li>
                  <li>Kèm hộp giấy in số hiệu MINI GT</li>
                </ul>
              </div>
              <div className="pack-compare-box is-card">
                <strong><i className="fa-solid fa-shield-halved" /> Bản Vỉ Blister Card</strong>
                <ul>
                  <li>Vỉ nhựa cứng + Card Art treo tường</li>
                  <li>Có hộp giấy nhỏ tặng kèm bên trong</li>
                  <li>Giữ giá sưu tầm cực tốt nguyên seal</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="collector-tool-card">
            <div className="hub-card-head">
              <div className="hub-icon-box is-green"><i className="fa-solid fa-store" /></div>
              <div>
                <span>SHOWROOM BIÊN HÒA &amp; BÉ BOT AI</span>
                <h3>GDTT 0đ Ship &amp; Tư Vấn 24/7</h3>
              </div>
            </div>
            <p className="hub-p">
              Ghé xem và kiểm tra xe trực tiếp tại <strong>38/2 Võ Thị Sáu, P. Quyết Thắng, TP. Biên Hòa</strong> (giữ đơn tới 7 ngày, phí ship 0đ) hoặc nhờ <strong>Bé Bot AI 1:64</strong> check kho, báo giá và lên đơn tự động trong 30 giây.
            </p>
            <button type="button" className="btn btn-primary btn-sm" onClick={openAiChat}>
              <i className="fa-solid fa-robot" /> Chat với Bé Bot AI 1:64 ngay
            </button>
          </div>
        </div>
      </section>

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
            <h3>Đóng Gói 4 Lớp Hoặc GDTT 0đ</h3>
            <p>
              Giao toàn quốc qua SPX Express bọc chống sốc 4 lớp, hoặc ghé Showroom 38/2 Võ Thị Sáu, Biên Hòa lấy trực tiếp trong 7 ngày.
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
