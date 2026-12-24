/**
 * CSP of every page. Next.js App Router emits inline bootstrap scripts, so script-src needs 'unsafe-inline' until nonces
 * are added (DECISIONS_PENDING P10-2). LIFF (inside LINE) talks to *.line.me / *.line-scdn.net / *.line-apps.com.
 * `sound`: the server of ห้องสนทนาสด, allowed only while the rooms are on (middleware.ts); nowhere else may be reached.
 */
export const contentSecurityPolicy = (
  sound: { ws: string; http: string } | null = null,
): string => {
  const dev = process.env.NODE_ENV !== 'production';
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''} https://static.line-scdn.net`,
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
