import { currentSiteMode } from '@matchima/shared';

/**
 * Preview mode for the web (DECISIONS MO-9-2). Read at request time (middleware, dynamic pages) and at build time
 * (static pages): the Docker image is built with the same SITE_MODE it runs with (apps/web/Dockerfile).
 */
export const isPreview = (): boolean => currentSiteMode() === 'preview';

/** Where a closed page is shown instead (rewritten, so the address bar keeps the URL the visitor asked for). */
export const PREVIEW_CLOSED_PATH = '/preview-closed';

/**
 * Pages closed in preview: everything that signs someone in, shows an account, or writes (giving, slips, reports,
 * support, LIFF, admin, the dev login). Reading pages (หอไตร, learning, ถาม AI on sample data, giving lists) stay open.
 */
const CLOSED_PREFIXES = [
  '/login',
  '/signup',
  '/welcome',
  '/me',
  '/admin',
  '/liff',
  '/dev',
  '/auth',
  '/support',
  '/giving/report',
] as const;

const startsWithSegment = (path: string, prefix: string) =>
  path === prefix || path.startsWith(`${prefix}/`);

export function closedInPreview(pathname: string): boolean {
  // ลานสนทนา and ห้องสนทนาสด are always off in preview; their pages answer 404 by themselves, like /pativedha/board.
  if (['/me/board', '/admin/board', '/admin/live'].some((p) => startsWithSegment(pathname, p)))
    return false;
  if (CLOSED_PREFIXES.some((p) => startsWithSegment(pathname, p))) return true;
  // the give flow (QR + slip upload) of any Need
  return /^\/giving\/needs\/[^/]+\/give(\/|$)/.test(pathname);
}

/** The browser → api proxies. In preview only GET/HEAD pass; every write is refused before it reaches the api. */
export function isProxyPath(pathname: string): boolean {
  return startsWithSegment(pathname, '/bff') || startsWithSegment(pathname, '/bff-admin');
}

export const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export const ROBOTS_NOINDEX = 'noindex, nofollow';
