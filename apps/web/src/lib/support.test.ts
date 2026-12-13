import { FakeInProductionError } from '@matchima/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FakeSupportReceiver, FOUNDATION_ACCOUNT, supportEnabled } from './support';

const png = { type: 'image/png', size: 2048 };

describe('/support', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('is off unless SUPPORT_ENABLED is exactly "true"', () => {
    expect(supportEnabled({})).toBe(false);
    expect(supportEnabled({ SUPPORT_ENABLED: '1' })).toBe(false);
    expect(supportEnabled({ SUPPORT_ENABLED: 'false' })).toBe(false);
    expect(supportEnabled({ SUPPORT_ENABLED: 'true' })).toBe(true);
    expect(supportEnabled({ SUPPORT_ENABLED: 'true', SITE_MODE: 'live' })).toBe(true);
  });
  it('is always off in preview mode', () => {
    expect(supportEnabled({ SUPPORT_ENABLED: 'true', SITE_MODE: 'preview' })).toBe(false);
  });

  it('foundation account fields stay blank', () => {
    for (const v of Object.values(FOUNDATION_ACCOUNT)) expect(v).toMatch(/^\[.+\]$/);
  });

  it('fake receiver: validates amount and file, stores nothing', async () => {
    const f = new FakeSupportReceiver();
    expect(await f.receive({ amountSatang: 50_000, file: png })).toEqual({
      ok: true,
      status: 'received',
      amountSatang: 50_000,
    });
    expect(await f.receive({ amountSatang: 0, file: png })).toEqual({ ok: false, error: 'amount' });
    expect(await f.receive({ amountSatang: 50.5, file: png })).toEqual({
      ok: false,
      error: 'amount',
    });
    expect(
      await f.receive({ amountSatang: 50_000, file: { type: 'application/pdf', size: 10 } }),
    ).toEqual({
      ok: false,
      error: 'file',
    });
    expect(
      await f.receive({ amountSatang: 50_000, file: { type: 'image/png', size: 6 * 1024 * 1024 } }),
    ).toEqual({ ok: false, error: 'file' });
  });

  it('fake refuses in production', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    await expect(
      new FakeSupportReceiver().receive({ amountSatang: 100, file: png }),
    ).rejects.toBeInstanceOf(FakeInProductionError);
  });
});
