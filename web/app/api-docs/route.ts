import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const API_ORIGIN = (
  process.env.API_ORIGIN ||
  process.env.NEXT_PUBLIC_API_ORIGIN ||
  'http://127.0.0.1:5000'
).replace(/\/+$/, '');

// Proxy trực tiếp Swagger UI HTML từ Express để tránh vòng lặp trailing-slash 301 <-> 308 của Next.js
export async function GET() {
  try {
    const res = await fetch(`${API_ORIGIN}/api-docs/`, {
      cache: 'no-store',
      redirect: 'follow',
    });
    const html = (await res.text()).replace(/(href|src)=["']\.\/([^"']+)["']/g, '$1="/api-docs/$2"');
    return new NextResponse(html, {
      status: res.status,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return new NextResponse('<h1>Backend Express chưa chạy tại cổng 5000</h1>', {
      status: 502,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
  }
}
