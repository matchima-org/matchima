import { boardEnabled, liveEnabled } from '@matchima/shared';

/** The pages for reading and about the site: nobody has to sign in for them, and no member's text stands on them. */
const READING = [
  '/about',
  '/changelog',
  '/contact',
  '/knowledge',
  '/library',
  '/methodology',
  '/pariyatti',
  '/patipatti',
  '/search',
  '/terms',
] as const;

const under = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

/**
 * The pages whose script-src keeps 'unsafe-inline' (PO 2026-12-25, MO-14; why: docs/SECURITY.md A05). Every other address
 * gets a nonce, so a new page is on the strict side until someone puts it here. Two reading pages change sides with the
 * switches: `/pativedha` names the live rooms, and the reading room lists the threads of ลานสนทนา that cite a text.
 */
export function inlineScripts(pathname: string): boolean {
  let path: string;
  try {
    // the router reads the address decoded, so the same page must not have a second, laxer spelling
    path = decodeURIComponent(pathname);
  } catch {
    return false;
  }
  if (path === '/pativedha') return !boardEnabled() && !liveEnabled();
  if (under(path, '/knowledge/tipitaka') && boardEnabled()) return false;
  return path === '/' || READING.some((p) => under(path, p));
}
