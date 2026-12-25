/**
 * CSP of every page. Next.js writes inline scripts into each page. With a `nonce` only the scripts that carry it run;
 * without one script-src needs 'unsafe-inline', which is left to the pages of `inline-scripts.ts` (docs/SECURITY.md A05).
 * LIFF (inside LINE) talks to *.line.me / *.line-scdn.net / *.line-apps.com.
 * `sound`: the server of ห้องสนทนาสด, allowed only while the rooms are on (middleware.ts); nowhere else may be reached.
 */
export const contentSecurityPolicy = (
  sound: { ws: string; http: string } | null = null,
  nonce: string | null = null,
): string => {
  if (nonce !== null && !/^[A-Za-z0-9+/_-]+={0,2}$/.test(nonce)) throw new Error('not a nonce');
  const dev = process.env.NODE_ENV !== 'production';
  return [
    "default-src 'self'",
    `script-src 'self' ${nonce ? `'nonce-${nonce}'` : "'unsafe-inline'"}${dev ? " 'unsafe-eval'" : ''} https://static.line-scdn.net`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:" + (dev ? ' http://localhost:9100' : ''),
    // blob: = a sound just recorded on the form of ลานสนทนา, before it is sent
    "media-src 'self' blob:",
    "font-src 'self' data:",
    "connect-src 'self' https://*.line.me https://*.line-scdn.net https://*.line-apps.com" +
      (sound ? ` ${sound.ws} ${sound.http}` : '') +
      (dev ? ' ws:' : ''),
    "frame-ancestors 'none'",
    "form-action 'self'",
    "base-uri 'self'",
    "object-src 'none'",
  ].join('; ');
};

/** A new nonce for one request (Web Crypto: the middleware has no Buffer). */
export const newNonce = (): string =>
  btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
