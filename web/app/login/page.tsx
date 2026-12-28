'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { authApi, extractErrorMessage } from '@/lib/api';
import { formatVND } from '@/lib/types';
import { useStore } from '@/components/StoreProvider';

export default function LoginPage() {
  const router = useRouter();
  const { user, loginUser, logoutUser, pushToast } = useStore();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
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
    return (
      <div className="container">
        <div className="panel" style={{ maxWidth: 520, margin: '0 auto' }}>
          <span className="badge badge-success">ĐÃ ĐĂNG NHẬP HỘI VIÊN</span>
          <h2 style={{ margin: '10px 0 4px' }}>{user.fullName}</h2>
          <p style={{ marginTop: 0, color: 'var(--muted)' }}>{user.email}</p>

          <div className="kpi-grid" style={{ marginTop: 14 }}>
            <div className="kpi-card">
              <div className="kpi-label">Hạng VIP</div>
              <div className="kpi-value" style={{ fontSize: '1.1rem' }}>{user.vipTier || 'Thành viên'}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Tổng chi tiêu</div>
              <div className="kpi-value" style={{ fontSize: '1.1rem' }}>{formatVND(user.totalSpent || 0)}</div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link href="/orders" className="btn btn-primary">
              Xem đơn hàng của tôi
            </Link>
            <button type="button" className="btn btn-outline" onClick={logoutUser}>
              Đăng xuất
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="panel" style={{ maxWidth: 460, margin: '0 auto' }}>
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
                <input className="input" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </div>
              <div className="field">
                <label>Số điện thoại</label>
                <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />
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
            />
          </div>

          <div className="field">
            <label>Mật khẩu *</label>
            <input
              className="input"
              required
              type="password"
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
            {loading ? 'Đang xử lý...' : mode === 'login' ? 'Đăng nhập ngay' : 'Tạo tài khoản hội viên'}
          </button>
        </form>
      </div>
    </div>
  );
}
