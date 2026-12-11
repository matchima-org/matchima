import { FAKE_AUTH } from './env';

/**
 * Where "เข้าสู่ระบบด้วย LINE" goes. Real: LINE Login through Matchima's own LIFF app (channel set by env,
 * NEXT_PUBLIC_LIFF_ID / LINE_LOGIN_CHANNEL_ID — nothing shared with any other site). Dev/e2e: the fake user picker.
 */
export function lineLoginHref(next: string): string {
  return `${FAKE_AUTH ? '/dev/login' : '/liff/login'}?next=${encodeURIComponent(next)}`;
}
