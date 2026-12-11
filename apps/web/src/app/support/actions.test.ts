import { afterEach, describe, expect, it, vi } from 'vitest';

const me = vi.hoisted(() => ({ user: null as null | { id: string } }));
vi.mock('@/lib/me', () => ({ currentUser: async () => me.user }));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));

import { sendSupportSlip } from './actions';

const form = (amount: string, file?: File) => {
  const f = new FormData();
  f.set('amount', amount);
  if (file) f.set('file', file);
  return f;
};
const png = new File([new Uint8Array(16)], 'slip.png', { type: 'image/png' });

describe('sendSupportSlip', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    me.user = null;
  });

  it('is a 404 while the flag is off (default)', async () => {
    vi.stubEnv('SUPPORT_ENABLED', '');
    await expect(sendSupportSlip(null, form('500', png))).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('needs sign-in, then validates amount and file on the server', async () => {
    vi.stubEnv('SUPPORT_ENABLED', 'true');
    expect(await sendSupportSlip(null, form('500', png))).toEqual({ ok: false, error: 'login' });
    me.user = { id: 'u1' };
    expect(await sendSupportSlip(null, form('abc', png))).toEqual({ ok: false, error: 'amount' });
    expect(await sendSupportSlip(null, form('500'))).toEqual({ ok: false, error: 'file' });
    expect(await sendSupportSlip(null, form('1,500.50', png))).toEqual({
      ok: true,
      status: 'received',
      amountSatang: 150_050,
    });
  });
});
