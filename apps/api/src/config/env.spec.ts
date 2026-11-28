import { loadEnv, policyFromEnv } from './env';

const base = {
  DATABASE_URL: 'postgresql://x',
  JWT_SECRET: 'a'.repeat(40),
  ADMIN_JWT_SECRET: 'b'.repeat(40),
};

describe('env', () => {
  it('applies PRD defaults for open decisions D3/D4/D5', () => {
    const p = policyFromEnv(loadEnv(base));
    expect(p).toMatchObject({
      templeFundEnabled: false,
      expiredPolicy: 'USE_FOR_SAME_PURPOSE',
      platformFeeBps: 0,
      proofDueDays: 30,
      proofEscalationDays: 60,
    });
    expect(p.proofReminderDays).toEqual([23, 27, 30]);
  });
  it('refuses any platform fee (C5/D5)', () => {
    expect(() => loadEnv({ ...base, POLICY_PLATFORM_FEE_BPS: '100' })).toThrow(/C5/);
  });
  it('refuses fake providers and placeholder secrets in production', () => {
    expect(() => loadEnv({ ...base, NODE_ENV: 'production' })).toThrow(/fake auth/);
    expect(() =>
      loadEnv({
        ...base,
        NODE_ENV: 'production',
        AUTH_PROVIDER: 'line',
        NOTIFIER: 'line',
        JWT_SECRET: 'change-me' + 'x'.repeat(40),
      }),
    ).toThrow(/real secret/);
  });
  it('requires escalation after due date', () => {
    expect(() =>
      loadEnv({ ...base, POLICY_PROOF_DUE_DAYS: '60', POLICY_PROOF_ESCALATION_DAYS: '30' }),
    ).toThrow();
  });
});
