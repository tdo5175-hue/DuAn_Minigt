import Link from 'next/link';
import { serverFetchJson } from '@/lib/api';

export const dynamic = 'force-dynamic';

interface HealthPayload {
  success?: boolean;
  data?: {
    status?: string;
    database?: { engine?: string; connected?: boolean; latencyMs?: number };
    aiTiers?: { gemini?: boolean; groq?: boolean; cloudflare?: boolean; localFallback?: boolean };
    uptimeSeconds?: number;
    nodeVersion?: string;
  };
}

export default async function AboutArchitecturePage() {
  const health = await serverFetchJson<HealthPayload>('/api/health');
  const dbOk = Boolean(health?.data?.database?.connected);

  return (
    <div className="container">
      <section className="panel" style={{ marginBottom: 22 }}>
        <span className="badge badge-danger">HEADLESS COMMERCE ARCHITECTURE • ĐỒ ÁN BACKEND</span>
        <h1 style={{ margin: '10px 0 8px', fontSize: 'clamp(1.4rem, 2.5vw, 2rem)' }}>
          Kiến Trúc Hệ Thống MINI GT Store Biên Hòa
        </h1>
        <p style={{ marginTop: 0, color: 'var(--muted)', maxWidth: 780 }}>
          Hệ thống áp dụng mô hình <strong>Headless Multi-Frontend</strong>: một Backend Express + Supabase PostgreSQL
          duy nhất phục vụ đồng thời giao diện <strong>Next.js 15 App Router (SSR + TypeScript + Axios)</strong> và
          cổng Web HTML/Admin gốc với dữ liệu đồng bộ thời gian thực.
        </p>

        <div className="kpi-grid" style={{ marginTop: 18, marginBottom: 14 }}>
          <div className="kpi-card">
            <div className="kpi-label">Trạng thái Database</div>
            <div className="kpi-value" style={{ fontSize: '1.05rem', color: dbOk ? 'var(--success)' : 'var(--warn)' }}>
              {dbOk ? `🟢 Online (${health?.data?.database?.latencyMs ?? 0}ms)` : '⚪ Đang chờ Express :5000'}
            </div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Kiểm thử tự động</div>
            <div className="kpi-value" style={{ fontSize: '1.05rem' }}>19/19 Pass (node:test)</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Bảo mật &amp; Phân quyền</div>
            <div className="kpi-value" style={{ fontSize: '1.05rem' }}>JWT + PIN 6 số + RBAC</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">AI Fallback Engine</div>
            <div className="kpi-value" style={{ fontSize: '1.05rem' }}>4 Tầng (Gemini/Groq/CF)</div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <a href="/api-docs" target="_blank" rel="noreferrer" className="btn btn-primary btn-sm">
            📘 Mở Swagger OpenAPI 3.0 ↗
          </a>
          <a href="/api/health" target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">
            🩺 JSON /api/health ↗
          </a>
          <Link href="/admin" className="btn btn-outline btn-sm">
            🛡️ Mở Admin Portal Next.js →
          </Link>
        </div>
      </section>

      <section className="trust-grid" style={{ marginBottom: 24 }}>
        <div className="trust-card">
          <span className="trust-step">FE</span>
          <h3>Next.js 15 App Router (`web/`)</h3>
          <p>
            Server Components SSR cho trang chủ &amp; cấu hình CMS, TypeScript strict, Axios client tách JWT Khách &amp;
            Admin, rewrite proxy chống CORS, Cart Drawer, Quick View &amp; Bé Bot AI PayOS QR.
          </p>
        </div>
        <div className="trust-card">
          <span className="trust-step">BE</span>
          <h3>Modular Express REST API (`server/`)</h3>
          <p>
            Phân tách domain rõ ràng (`pin`, `system`, `products`, `orders`, `users`, `marketing`), Rate Limiting,
            CORS whitelist, Graceful Shutdown `SIGTERM/SIGINT` &amp; Swagger OpenAPI 3.0.
          </p>
        </div>
        <div className="trust-card">
          <span className="trust-step">DB</span>
          <h3>Supabase PostgreSQL &amp; Concurrency</h3>
          <p>
            Khóa dòng `FOR UPDATE` chống bán âm kho, `Idempotency-Key` chống bấm đúp đơn, `pg_advisory_xact_lock`
            chống trùng thông báo PayOS, cách ly đơn khách vãng lai khỏi tài khoản VIP.
          </p>
        </div>
        <div className="trust-card">
          <span className="trust-step">AI</span>
          <h3>PayOS 24/7 &amp; Bé Bot AI 4 Tầng</h3>
          <p>
            Xác thực chữ ký Webhook PayOS, tự hủy đơn quá 5 phút hoàn kho, hỗ trợ GDTT Showroom 7 ngày, tự động fallback
            Gemini 3.x → Groq → Cloudflare → Local Mini-Agent.
          </p>
        </div>
      </section>

      <section className="panel">
        <h3 style={{ marginTop: 0 }}>👨‍💻 Nhóm Tác Giả — Khoa Công Nghệ Thông Tin (ĐH Lạc Hồng)</h3>
        <div className="field-grid">
          <div className="kpi-card">
            <div className="kpi-label">Trưởng nhóm • Full-Stack &amp; System Architect</div>
            <div style={{ fontWeight: 800, fontSize: '1.05rem' }}>Đỗ Quốc Thịnh — MSSV: 526000409</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Thành viên • Cố vấn Nghiệp vụ &amp; Kiểm thử UAT</div>
            <div style={{ fontWeight: 800, fontSize: '1.05rem' }}>Ngô Hoàng Mạnh Chiến — MSSV: 526000364</div>
          </div>
        </div>
      </section>
    </div>
  );
}
