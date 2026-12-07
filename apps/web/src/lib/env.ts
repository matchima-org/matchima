/** Server-only configuration. The web app never talks to the database (CLAUDE.md §7): it only calls the api. */
export const API_URL = (process.env.API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(
  /\/$/,
  '',
);
export const LINE_OA_URL = process.env.NEXT_PUBLIC_LINE_OA_URL ?? '#';
/** Fake auth (dev login page) is impossible in production builds. */
export const FAKE_AUTH =
  process.env.NEXT_PUBLIC_AUTH_MODE === 'fake' && process.env.NODE_ENV !== 'production';
