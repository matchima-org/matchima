import { createHash } from 'node:crypto';
import { Logger } from '@nestjs/common';

export const NOTIFIER = Symbol('NOTIFIER');

/** A message failed in a way a retry cannot fix (blocked bot, bad request). The outbox marks it DEAD at once. */
export class PermanentNotifyError extends Error {}

/**
 * Delivery port for LINE. Swappable: the fake keeps messages in memory (dev, tests); the LINE one calls the Messaging API.
 * `retryKey` is stable per outbox row so a retried push is delivered at most once.
 */
export interface Notifier {
  push(lineUserId: string, text: string, retryKey: string): Promise<void>;
  linkRichMenu(lineUserId: string, richMenuId: string): Promise<void>;
}

export type FakeSent =
  | { kind: 'push'; to: string; text: string; retryKey: string }
  | { kind: 'richmenu'; to: string; richMenuId: string };

/** Dev/test notifier. Logs only the kind and a short key: message text can hold amounts and names (PII minimisation). */
export class FakeNotifier implements Notifier {
  private readonly log = new Logger('Notifier:fake');
  readonly sent: FakeSent[] = [];
  private readonly delivered = new Set<string>();
  /** tests: make the next n calls fail with a transient error */
  failNext = 0;

  async push(to: string, text: string, retryKey: string) {
    if (this.failNext > 0) {
      this.failNext--;
      throw new Error('fake transient failure');
    }
    if (this.delivered.has(retryKey)) return; // same semantics as LINE's X-Line-Retry-Key
    this.delivered.add(retryKey);
    this.sent.push({ kind: 'push', to, text, retryKey });
    this.log.log(`push ${retryKey.slice(0, 8)}`);
  }

  async linkRichMenu(to: string, richMenuId: string) {
    this.sent.push({ kind: 'richmenu', to, richMenuId });
    this.log.log(`richmenu ${richMenuId}`);
  }

  messagesTo(to: string) {
    return this.sent
      .filter((s): s is Extract<FakeSent, { kind: 'push' }> => s.kind === 'push' && s.to === to)
      .map((s) => s.text);
  }
}

/** UUID derived from the outbox id: LINE requires X-Line-Retry-Key to be a UUID. */
export const retryUuid = (id: string) => {
  const h = createHash('sha256').update(id).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
};

/** LINE Messaging API. 409 on a retry key means LINE already accepted that push. */
export class LineNotifier implements Notifier {
  constructor(
    private readonly token: string,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  private async call(url: string, init: RequestInit) {
    const r = await this.fetchFn(url, {
      ...init,
      headers: { authorization: `Bearer ${this.token}`, ...(init.headers ?? {}) },
      signal: AbortSignal.timeout(10_000),
    });
    if (r.ok || r.status === 409) return;
    const msg = `LINE ${r.status}`; // body may echo the message: not logged or stored
    if (r.status === 429 || r.status >= 500) throw new Error(msg);
    throw new PermanentNotifyError(msg);
  }

  push(to: string, text: string, retryKey: string) {
    return this.call('https://api.line.me/v2/bot/message/push', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-line-retry-key': retryKey },
      body: JSON.stringify({ to, messages: [{ type: 'text', text: text.slice(0, 5000) }] }),
    });
  }

  linkRichMenu(to: string, richMenuId: string) {
    return this.call(
      `https://api.line.me/v2/bot/user/${encodeURIComponent(to)}/richmenu/${encodeURIComponent(richMenuId)}`,
      {
        method: 'POST',
      },
    );
  }
}
