'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { authApi, extractErrorMessage } from '@/lib/api';
import { formatVND } from '@/lib/types';
import { useStore } from '@/components/StoreProvider';

const VIP_TIERS = [
  { name: 'Thành viên', min: 0, color: '#64748b' },
  { name: 'Bạc (Silver)', min: 2_000_000, color: '#0284c7' },
  { name: 'Vàng (Gold)', min: 5_000_000, color: '#d97706' },
  { name: 'Kim Cương (VIP)', min: 12_000_000, color: '#7c3aed' },
];

export default function LoginPage() {
  const router = useRouter();
  const { user, loginUser, logoutUser, pushToast, wishlistCount, openWishlist, openAiChat } = useStore();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await authApi.login(email.trim(), password);
        loginUser(res.token, res.user);
        pushToast(res.message, 'success');
        router.push('/');
      } else {
        const res = await authApi.register({
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim() || undefined,
          password,
        });
        loginUser(res.token, res.user);
        pushToast(res.message, 'success');
        router.push('/');
      }
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Xác thực thất bại'), 'error');
    } finally {
      setLoading(false);
    }
  };

  if (user) {
    const spent = Number(user.totalSpent || 0);
    const nextTier = VIP_TIERS.find((t) => t.min > spent) || null;
    const progressPct = nextTier ? Math.min(100, Math.round((spent / nextTier.min) * 100)) : 100;
    const initials = (user.fullName || 'TV')
      .split(' ')
      .filter(Boolean)
      .slice(-2)
      .map((w) => w[0]?.toUpperCase())
      .join('');

    return (
      <div className="container">
        <div className="vip-profile-shell">
          <div className="vip-member-card">
            <div className="vip-card-head">
              <div className="vip-avatar">{initials}</div>
              <div>
                <span className="vip-pill">
                  <i className="fa-solid fa-crown" /> {user.vipTier || 'Thành viên 1:64'}
                </span>
                <h2>{user.fullName}</h2>
                <p>{user.email}{user.phone ? ` • ${user.phone}` : ''}</p>
              </div>
            </div>

            <div className="vip-progress-box">
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: 6 }}>
                <span>Tiến độ thăng hạng VIP Collector</span>
                <strong>
                  {nextTier
                    ? `Còn ${formatVND(nextTier.min - spent)} lên ${nextTier.name}`
                    : '🏆 Đã đạt hạng VIP cao nhất'}
                </strong>
              </div>
              <div className="vip-bar-track">
                <div className="vip-bar-fill" style={{ width: `${progressPct}%` }} />
              </div>
            </div>

            <div className="vip-stats-row">
              <div>
                <span>Tổng chi tiêu</span>
                <strong>{formatVND(spent)}</strong>
              </div>
              <div>
                <span>Điểm tích lũy</span>
                <strong>{Number(user.loyaltyPoints || 0).toLocaleString('vi-VN')} điểm</strong>
              </div>
              <div>
                <span>Xe yêu thích</span>
                <strong>{wishlistCount} mẫu</strong>
              </div>
            </div>
          </div>

          <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h3 style={{ margin: 0 }}>Tiện ích nhanh cho Hội viên</h3>
            <div className="vip-quick-grid">
              <Link href="/orders" className="vip-quick-btn">
                <i className="fa-solid fa-truck-fast" style={{ color: '#0284c7' }} />
                <div>
                  <strong>Đơn hàng &amp; SPX</strong>
                  <span>Xem tiến độ cọc và lịch sử mua</span>
                </div>
              </Link>
              <button type="button" className="vip-quick-btn" onClick={openWishlist}>
                <i className="fa-solid fa-heart" style={{ color: '#e10600' }} />
                <div>
                  <strong>Xe mơ ước ({wishlistCount})</strong>
                  <span>Mở danh sách mô hình đã thả tim</span>
                </div>
              </button>
              <button type="button" className="vip-quick-btn" onClick={openAiChat}>
                <i className="fa-solid fa-robot" style={{ color: '#7c3aed' }} />
                <div>
                  <strong>Bé Bot AI 1:64</strong>
                  <span>Đồng bộ lịch sử chat &amp; hạng VIP</span>
                </div>
              </button>
              <Link href="/checkout" className="vip-quick-btn">
                <i className="fa-solid fa-cart-shopping" style={{ color: '#059669' }} />
                <div>
                  <strong>Giỏ hàng &amp; PayOS</strong>
                  <span>Chốt đơn nhanh với thông tin đã lưu</span>
                </div>
              </Link>
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 6, flexWrap: 'wrap' }}>
              <Link href="/" className="btn btn-primary btn-sm">
                Tiếp tục săn xe 1:64 →
              </Link>
              <button type="button" className="btn btn-outline btn-sm" onClick={logoutUser}>
                <i className="fa-solid fa-right-from-bracket" /> Đăng xuất
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="auth-two-col">
        {/* Left: Collector VIP Perks */}
        <div className="auth-perks-card">
          <span className="hero-kicker"><i className="fa-solid fa-crown" /> HỘI VIÊN SĂN XE BIÊN HÒA</span>
          <h2>Đăng Nhập Để Nhận Đặc Quyền Collector 1:64</h2>
          <p>
            Đồng bộ trọn vẹn dữ liệu giữa trang chủ, Bé Bot AI 1:64 và đơn hàng trên hệ thống Supabase PostgreSQL.
          </p>
          <ul className="auth-perks-list">
            <li><i className="fa-solid fa-circle-check" /> Tích điểm &amp; tự động thăng hạng VIP (áp dụng cả đơn lên qua Bé Bot AI)</li>
            <li><i className="fa-solid fa-circle-check" /> Gộp lịch sử trò chuyện từ khách vãng lai sang tài khoản chính (Phương án A)</li>
            <li><i className="fa-solid fa-circle-check" /> Nhận thông báo realtime khi duyệt cọc PayOS và khi Admin gán mã vận đơn SPX</li>
            <li><i className="fa-solid fa-circle-check" /> Tự động điền sẵn họ tên, SĐT và địa chỉ khi đặt hàng nhanh</li>
          </ul>
        </div>

        {/* Right: Auth Form */}
        <div className="panel">
          <div style={{ display: 'flex', gap: 8, marginBottom: 18 }}>
            <button
              type="button"
              className={`btn btn-sm ${mode === 'login' ? 'btn-primary' : 'btn-outline'}`}
              style={{ flex: 1 }}
              onClick={() => setMode('login')}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              className={`btn btn-sm ${mode === 'register' ? 'btn-primary' : 'btn-outline'}`}
              style={{ flex: 1 }}
              onClick={() => setMode('register')}
            >
              Đăng ký hội viên
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            {mode === 'register' && (
              <>
                <div className="field">
                  <label>Họ và tên *</label>
                  <input className="input" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="VD: Nguyễn Văn A" />
                </div>
                <div className="field">
                  <label>Số điện thoại</label>
                  <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="09xx.xxx.xxx" />
                </div>
              </>
            )}

            <div className="field">
              <label>{mode === 'login' ? 'Email hoặc SĐT *' : 'Email *'}</label>
              <input
                className="input"
                required
                type={mode === 'register' ? 'email' : 'text'}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={mode === 'login' ? 'email@domain.com hoặc SĐT' : 'email@domain.com'}
              />
            </div>

            <div className="field">
              <label>Mật khẩu *</label>
              <div style={{ position: 'relative' }}>
                <input
                  className="input"
                  style={{ paddingRight: 42 }}
                  required
                  type={showPass ? 'text' : 'password'}
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Tối thiểu 6 ký tự"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label="Ẩn/hiện mật khẩu"
                  style={{
                    position: 'absolute',
                    right: 8,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--muted)',
                    cursor: 'pointer',
                  }}
                >
                  <i className={`fa-regular ${showPass ? 'fa-eye-slash' : 'fa-eye'}`} />
                </button>
              </div>
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
              {loading ? 'Đang xử lý...' : mode === 'login' ? 'Đăng nhập ngay' : 'Tạo tài khoản hội viên'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
