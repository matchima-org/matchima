import path from 'node:path';
import type { NextConfig } from 'next';
import { LEGACY_REDIRECTS } from './src/lib/legacy-redirects';

const dev = process.env.NODE_ENV !== 'production';
/**
 * CSP. Next.js App Router emits inline bootstrap scripts, so script-src needs 'unsafe-inline' until nonces are added
 * (DECISIONS_PENDING P10-2). LIFF (inside LINE) talks to *.line.me / *.line-scdn.net / *.line-apps.com.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''} https://static.line-scdn.net`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:" + (dev ? ' http://localhost:9100' : ''),
  // blob: = a sound just recorded on the form of ลานสนทนา, before it is sent
  "media-src 'self' blob:",
  "font-src 'self' data:",
  "connect-src 'self' https://*.line.me https://*.line-scdn.net https://*.line-apps.com" +
    (dev ? ' ws:' : ''),
  "frame-ancestors 'none'",
  "form-action 'self'",
  "base-uri 'self'",
  "object-src 'none'",
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self)' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
];

const config: NextConfig = {
  // Docker image only (apps/web/Dockerfile sets NEXT_OUTPUT=standalone); `next build` / `next start` stay as before.
  ...(process.env.NEXT_OUTPUT === 'standalone'
    ? { output: 'standalone' as const, outputFileTracingRoot: path.join(__dirname, '../..') }
    : {}),
  // e2e:preview runs a second dev server (SITE_MODE=preview) next to the normal one, so it needs its own build dir
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  transpilePackages: ['@matchima/shared'],
  images: {
    remotePatterns: [
      { protocol: 'http', hostname: 'localhost', port: '9100' },
      { protocol: 'https', hostname: '**.r2.dev' },
      { protocol: 'https', hostname: '**.r2.cloudflarestorage.com' },
    ],
  },
  async redirects() {
    return LEGACY_REDIRECTS;
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      // Admin must never be framed; LIFF pages are opened inside LINE (not framed either).
      { source: '/:path*', headers: [{ key: 'X-Frame-Options', value: 'DENY' }] },
    ];
  },
};
export default config;
