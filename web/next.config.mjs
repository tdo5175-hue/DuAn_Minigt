import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const API_ORIGIN = (
  process.env.API_ORIGIN ||
  process.env.NEXT_PUBLIC_API_ORIGIN ||
  'http://127.0.0.1:5000'
).replace(/\/+$/, '');

const nextConfig = {
  outputFileTracingRoot: __dirname,
  poweredByHeader: false,
  images: {
    unoptimized: true
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' }
        ]
      }
    ];
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${API_ORIGIN}/api/:path*`
      },
      {
        source: '/api-docs.json',
        destination: `${API_ORIGIN}/api-docs.json`
      },
      {
        source: '/api-docs/:path*',
        destination: `${API_ORIGIN}/api-docs/:path*`
      },
      {
        source: '/image/:path*',
        destination: `${API_ORIGIN}/image/:path*`
      },
      {
        source: '/data/:path*',
        destination: `${API_ORIGIN}/data/:path*`
      }
    ];
  }
};

export default nextConfig;
