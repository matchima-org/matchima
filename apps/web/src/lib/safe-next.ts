/** Only same-site relative paths are allowed as post-login redirects (no open redirect). */
export function safeNext(n: string | null | undefined): string {
  if (!n) return '/';
  return n.startsWith('/') && !n.startsWith('//') && !n.startsWith('/\\') ? n : '/';
}
