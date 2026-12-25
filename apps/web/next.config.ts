import path from 'node:path';
import type { NextConfig } from 'next';
import { contentSecurityPolicy } from './src/lib/csp';
import { LEGACY_REDIRECTS } from './src/lib/legacy-redirects';

const securityHeaders = [
  { key: 'Content-Security-Policy', value: contentSecurityPolicy() },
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
  // The title and description go out in the <head> with the page, for every visitor. Next.js would send them after the
  // page where a page waits for data, and move them into place in the browser: on /giving that broke React's start in
  // about one load of five (error 418, measured on matchima.org 2026-12-25).
  htmlLimitedBots: /.*/,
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
