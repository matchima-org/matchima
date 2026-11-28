import { DEFAULT_POLICY } from '@sahadhammika/shared';
import type { Actor } from './actor';
import { activePosition, actorId, actorRoleLabel } from './actor';
import { addDays, daysBetween, FakeClock, systemClock } from './clock';
import { DomainError, forbid } from './errors';
import { assertCanGive, donorCount, isFullyFunded, netRaised } from './funding';
import {
  assertAbbotOf,
  assertCanApproveMember,
  assertCanCreateNeed,
  assertIsCreator,
  assertStewardOf,
  assertTempleManager,
  assertVerifier,
  canViewPrivateDocuments,
} from './permissions';
import {
  isTempleBlocked,
  proofClockStart,
  proofDays,
  proofState,
  remindersDue,
} from './proof-deadline';
import { crc16, promptPayPayload } from './promptpay';
import {
  evaluateSlip,
  receiverMatches,
  type SlipExpectation,
  type SlipReading,
} from './slip-checks';
import { identityApproval, receiverChangeApproval } from './two-person';

const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    if (e instanceof DomainError) return e.code;
    throw e;
  }
  return 'OK';
};
const T = 't1';
const member = (
  userId: string,
  position: 'ABBOT' | 'MONK' | 'NOVICE' | 'STEWARD',
  active = true,
): Actor => ({
  kind: 'USER',
  userId,
  memberships: [{ templeId: T, position, active }],
});
const VERIFIER: Actor = { kind: 'VERIFIER', userId: 'v1' };
const DONOR: Actor = { kind: 'USER', userId: 'd', memberships: [] };

describe('actor helpers', () => {
  it('resolves positions and labels', () => {
    expect(activePosition(member('a', 'ABBOT'), T)).toBe('ABBOT');
    expect(activePosition(member('a', 'ABBOT', false), T)).toBeNull();
    expect(activePosition(VERIFIER, T)).toBeNull();
    expect(actorId({ kind: 'SYSTEM' })).toBeNull();
    expect(actorId(VERIFIER)).toBe('v1');
    expect(actorRoleLabel({ kind: 'SYSTEM' })).toBe('SYSTEM');
    expect(actorRoleLabel(VERIFIER)).toBe('VERIFIER');
    expect(actorRoleLabel(member('a', 'STEWARD'), T)).toBe('STEWARD');
    expect(actorRoleLabel(DONOR, T)).toBe('DONOR');
    expect(actorRoleLabel(DONOR)).toBe('DONOR');
  });
  it('clock helpers', () => {
    const c = new FakeClock(new Date('2026-01-01T00:00:00Z'));
    c.advanceDays(2);
    expect(c.now().toISOString()).toBe('2026-01-03T00:00:00.000Z');
    c.set(new Date('2026-02-01T00:00:00Z'));
    expect(daysBetween(new Date('2026-01-01'), c.now())).toBe(31);
    expect(addDays(new Date('2026-01-01T00:00:00Z'), 1).toISOString()).toBe(
      '2026-01-02T00:00:00.000Z',
    );
    expect(systemClock.now()).toBeInstanceOf(Date);
    expect(code(() => forbid())).toBe('FORBIDDEN');
  });
});

describe('permissions — separation of duties', () => {
  const temple = { id: T, status: 'VERIFIED' as const };
  it('monk, novice and steward may create Needs; abbot, donor and verifier may not', () => {
    expect(code(() => assertCanCreateNeed(member('m', 'MONK'), temple, false))).toBe('OK');
    expect(code(() => assertCanCreateNeed(member('n', 'NOVICE'), temple, false))).toBe('OK');
    expect(code(() => assertCanCreateNeed(member('s', 'STEWARD'), temple, false))).toBe('OK');
    expect(code(() => assertCanCreateNeed(member('a', 'ABBOT'), temple, false))).toBe('FORBIDDEN');
    expect(code(() => assertCanCreateNeed(DONOR, temple, false))).toBe('FORBIDDEN');
    expect(code(() => assertCanCreateNeed(VERIFIER, temple, false))).toBe('FORBIDDEN');
  });
  it('unverified members (role chosen in L0 only) get nothing', () => {
    expect(code(() => assertCanCreateNeed(member('m', 'MONK', false), temple, false))).toBe(
      'FORBIDDEN',
    );
  });
  it('suspended / pending temples and overdue proof block creation', () => {
    expect(
      code(() => assertCanCreateNeed(member('m', 'MONK'), { id: T, status: 'SUSPENDED' }, false)),
    ).toBe('FORBIDDEN');
    expect(
      code(() => assertCanCreateNeed(member('m', 'MONK'), { id: T, status: 'PENDING' }, false)),
    ).toBe('FORBIDDEN');
    expect(code(() => assertCanCreateNeed(member('m', 'MONK'), temple, true))).toBe(
      'TEMPLE_BLOCKED',
    );
  });
  it('role checks', () => {
    expect(code(() => assertIsCreator(member('m', 'MONK'), { createdById: 'm' }))).toBe('OK');
    expect(code(() => assertIsCreator(member('x', 'MONK'), { createdById: 'm' }))).toBe(
      'FORBIDDEN',
    );
    expect(code(() => assertIsCreator(VERIFIER, { createdById: 'v1' }))).toBe('FORBIDDEN');
    expect(code(() => assertAbbotOf(member('a', 'ABBOT'), T))).toBe('OK');
    expect(code(() => assertAbbotOf(member('a', 'ABBOT'), 'other'))).toBe('FORBIDDEN');
    expect(code(() => assertStewardOf(member('s', 'STEWARD'), T))).toBe('OK');
    expect(code(() => assertStewardOf(member('m', 'MONK'), T))).toBe('FORBIDDEN');
    expect(code(() => assertTempleManager(member('a', 'ABBOT'), T))).toBe('OK');
    expect(code(() => assertTempleManager(member('s', 'STEWARD'), T))).toBe('OK');
    expect(code(() => assertTempleManager(member('m', 'MONK'), T))).toBe('FORBIDDEN');
    expect(code(() => assertVerifier(VERIFIER))).toBe('OK');
    expect(code(() => assertVerifier(member('a', 'ABBOT')))).toBe('FORBIDDEN');
  });
  it('abbot approves members, never another abbot and never themself; health docs are Verifier-only', () => {
    expect(
      code(() =>
        assertCanApproveMember(member('a', 'ABBOT'), {
          templeId: T,
          userId: 'm',
          position: 'MONK',
        }),
      ),
    ).toBe('OK');
    expect(
      code(() =>
        assertCanApproveMember(member('a', 'ABBOT'), {
          templeId: T,
          userId: 'b',
          position: 'ABBOT',
        }),
      ),
    ).toBe('FORBIDDEN');
    expect(
      code(() =>
        assertCanApproveMember(member('a', 'ABBOT'), {
          templeId: T,
          userId: 'a',
          position: 'STEWARD',
        }),
      ),
    ).toBe('FORBIDDEN');
    expect(
      code(() =>
        assertCanApproveMember(member('s', 'STEWARD'), {
          templeId: T,
          userId: 'm',
          position: 'MONK',
        }),
      ),
    ).toBe('FORBIDDEN');
    expect(canViewPrivateDocuments(VERIFIER)).toBe(true);
    expect(canViewPrivateDocuments(member('a', 'ABBOT'))).toBe(false);
    expect(canViewPrivateDocuments({ kind: 'SYSTEM' })).toBe(false);
  });
});

describe('funding totals', () => {
  it('sums contributions and signed adjustments in integer satang', () => {
    const rows = [
      { donorId: 'a', amountSatang: 30000 },
      { donorId: 'b', amountSatang: 50000 },
      { donorId: 'a', amountSatang: -27000 },
    ];
    expect(netRaised(rows)).toBe(53000);
    expect(netRaised([])).toBe(0);
    expect(() => netRaised([{ donorId: 'a', amountSatang: 1.5 }])).toThrow();
  });
  it('counts donors with a positive net only', () => {
    expect(
      donorCount([
        { donorId: 'a', amountSatang: 100 },
        { donorId: 'a', amountSatang: 200 },
        { donorId: 'b', amountSatang: 100 },
        { donorId: 'b', amountSatang: -100 },
      ]),
    ).toBe(1);
  });
  it('fully funded at or above target; SERVICE never', () => {
    expect(isFullyFunded({ type: 'FINANCIAL', targetSatang: 100 }, 100)).toBe(true);
    expect(isFullyFunded({ type: 'FINANCIAL', targetSatang: 100 }, 99)).toBe(false);
    expect(isFullyFunded({ type: 'SERVICE', targetSatang: 0 }, 0)).toBe(false);
  });
  const now = new Date('2026-12-01');
  const open = {
    status: 'OPEN' as const,
    type: 'FINANCIAL' as const,
    targetSatang: 320000,
    pausedAt: null,
    deadline: new Date('2026-12-20'),
    templeStatus: 'VERIFIED',
  };
  it('accepts up to the remaining amount', () => {
    expect(code(() => assertCanGive(open, 300000, 20000, DEFAULT_POLICY, now))).toBe('OK');
  });
  it('refuses over-target with a friendly message stating what is left', () => {
    try {
      assertCanGive(open, 300000, 30000, DEFAULT_POLICY, now);
      throw new Error('no');
    } catch (e) {
      expect((e as DomainError).code).toBe('OVER_TARGET');
      expect((e as DomainError).message).toContain('200');
      expect((e as DomainError).details).toEqual({ remainingSatang: 20000 });
    }
    expect(
      code(() =>
        assertCanGive(open, 300000, 30000, { ...DEFAULT_POLICY, stopAtTarget: false }, now),
      ),
    ).toBe('OK');
  });
  it('refuses donations after funding, when closed, paused, suspended, SERVICE or invalid', () => {
    expect(
      code(() => assertCanGive({ ...open, status: 'FUNDED' }, 320000, 100, DEFAULT_POLICY, now)),
    ).toBe('DONATIONS_CLOSED');
    expect(
      code(() => assertCanGive({ ...open, status: 'CLOSED' }, 320000, 100, DEFAULT_POLICY, now)),
    ).toBe('DONATIONS_CLOSED');
    expect(
      code(() => assertCanGive({ ...open, status: 'EXPIRED' }, 0, 100, DEFAULT_POLICY, now)),
    ).toBe('DONATIONS_CLOSED');
    expect(
      code(() => assertCanGive({ ...open, status: 'ENDORSED' }, 0, 100, DEFAULT_POLICY, now)),
    ).toBe('DONATIONS_CLOSED');
    expect(
      code(() =>
        assertCanGive({ ...open, deadline: new Date('2026-11-30') }, 0, 100, DEFAULT_POLICY, now),
      ),
    ).toBe('DONATIONS_CLOSED');
    expect(code(() => assertCanGive({ ...open, pausedAt: now }, 0, 100, DEFAULT_POLICY, now))).toBe(
      'DONATIONS_CLOSED',
    );
    expect(
      code(() =>
        assertCanGive({ ...open, templeStatus: 'SUSPENDED' }, 0, 100, DEFAULT_POLICY, now),
      ),
    ).toBe('DONATIONS_CLOSED');
    expect(
      code(() => assertCanGive({ ...open, type: 'SERVICE' }, 0, 100, DEFAULT_POLICY, now)),
    ).toBe('DONATIONS_CLOSED');
    expect(code(() => assertCanGive(open, 0, 0, DEFAULT_POLICY, now))).toBe('VALIDATION');
    expect(code(() => assertCanGive(open, 0, 1.5, DEFAULT_POLICY, now))).toBe('VALIDATION');
  });
});

describe('proof deadline', () => {
  const funded = (daysAgo: number) => ({
    status: 'FUNDED' as const,
    fundedAt: new Date(Date.UTC(2026, 11, 31) - daysAgo * 86400000),
    expiredAt: null,
    raisedSatang: 100,
  });
  const now = new Date(Date.UTC(2026, 11, 31));
  it('starts at FUNDED, or at EXPIRED when money was received', () => {
    expect(proofClockStart(funded(1))).toEqual(funded(1).fundedAt);
    expect(
      proofClockStart({ status: 'EXPIRED', fundedAt: null, expiredAt: now, raisedSatang: 10 }),
    ).toEqual(now);
    expect(
      proofClockStart({ status: 'EXPIRED', fundedAt: null, expiredAt: now, raisedSatang: 0 }),
    ).toBeNull();
    expect(
      proofClockStart({ status: 'OPEN', fundedAt: null, expiredAt: null, raisedSatang: 0 }),
    ).toBeNull();
    expect(
      proofClockStart({ status: 'FULFILLED', fundedAt: now, expiredAt: null, raisedSatang: 10 }),
    ).toBeNull();
  });
  it('30 days → overdue, 60 days → escalate', () => {
    expect(proofState(funded(29), now, DEFAULT_POLICY)).toMatchObject({
      overdue: false,
      escalate: false,
      daysLeft: 1,
      awaitingProof: true,
    });
    expect(proofState(funded(30), now, DEFAULT_POLICY)).toMatchObject({
      overdue: true,
      escalate: false,
      daysLeft: 0,
    });
    expect(proofState(funded(59), now, DEFAULT_POLICY)).toMatchObject({
      overdue: true,
      escalate: false,
    });
    expect(proofState(funded(60), now, DEFAULT_POLICY)).toMatchObject({
      overdue: true,
      escalate: true,
      daysLeft: -30,
    });
    expect(
      proofState(
        { status: 'CLOSED', fundedAt: now, expiredAt: null, raisedSatang: 1 },
        now,
        DEFAULT_POLICY,
      ).awaitingProof,
    ).toBe(false);
  });
  it('is configurable', () => {
    expect(
      proofState(funded(10), now, { ...DEFAULT_POLICY, proofDueDays: 7, proofEscalationDays: 14 })
        .overdue,
    ).toBe(true);
  });
  it('blocks the temple when any Need is overdue', () => {
    expect(isTempleBlocked([funded(5), funded(31)], now, DEFAULT_POLICY)).toBe(true);
    expect(isTempleBlocked([funded(5)], now, DEFAULT_POLICY)).toBe(false);
    expect(isTempleBlocked([], now, DEFAULT_POLICY)).toBe(false);
  });
  it('reminders at 23, 27, 30 days', () => {
    const start = funded(0).fundedAt!;
    expect(remindersDue(start, addDays(start, 22), DEFAULT_POLICY)).toEqual([]);
    expect(remindersDue(start, addDays(start, 23), DEFAULT_POLICY)).toEqual([23]);
    expect(remindersDue(start, addDays(start, 24), DEFAULT_POLICY)).toEqual([23]);
    // older than the 2-day catch-up window → not sent again (and no work for the hourly job)
    expect(remindersDue(start, addDays(start, 25), DEFAULT_POLICY)).toEqual([]);
    expect(remindersDue(start, addDays(start, 27), DEFAULT_POLICY)).toEqual([27]);
    expect(remindersDue(start, addDays(start, 31), DEFAULT_POLICY)).toEqual([30]);
    expect(remindersDue(start, addDays(start, 40), DEFAULT_POLICY)).toEqual([]);
  });
  it('proof days', () => {
    expect(proofDays(new Date('2026-01-01'), new Date('2026-01-07'))).toBe(6);
    expect(proofDays(null, new Date())).toBeNull();
    expect(proofDays(new Date('2026-01-02'), new Date('2026-01-01'))).toBe(0);
  });
});

describe('two-person rule (2P)', () => {
  it('receiver change needs two different Verifiers, neither the requester', () => {
    expect(
      receiverChangeApproval(
        { status: 'PENDING', requestedById: 's', firstApproverId: null },
        'v1',
      ),
    ).toBe('FIRST');
    expect(
      receiverChangeApproval(
        { status: 'PENDING', requestedById: 's', firstApproverId: 'v1' },
        'v2',
      ),
    ).toBe('SECOND');
    expect(
      code(() =>
        receiverChangeApproval(
          { status: 'PENDING', requestedById: 's', firstApproverId: 'v1' },
          'v1',
        ),
      ),
    ).toBe('TWO_PERSON_REQUIRED');
    expect(
      code(() =>
        receiverChangeApproval(
          { status: 'PENDING', requestedById: 'v1', firstApproverId: null },
          'v1',
        ),
      ),
    ).toBe('FORBIDDEN');
    expect(
      code(() =>
        receiverChangeApproval(
          { status: 'APPROVED', requestedById: 's', firstApproverId: 'v1' },
          'v2',
        ),
      ),
    ).toBe('CONFLICT');
  });
  it('abbot identity needs 2 distinct approvals; others 1', () => {
    expect(identityApproval(2, [], 'v1', 'abbot')).toBe(false);
    expect(identityApproval(2, ['v1'], 'v2', 'abbot')).toBe(true);
    expect(code(() => identityApproval(2, ['v1'], 'v1', 'abbot'))).toBe('TWO_PERSON_REQUIRED');
    expect(code(() => identityApproval(1, [], 'abbot', 'abbot'))).toBe('FORBIDDEN');
    expect(identityApproval(1, [], 'v1', 'monk')).toBe(true);
  });
});

describe('slip checks', () => {
  const exp: SlipExpectation = {
    claimedSatang: 30000,
    receiverAccountNumber: '1234567890',
    receiverPromptPayTaxId: '0994000123456',
    needVerifiedAt: new Date('2026-11-01'),
    now: new Date('2026-12-01T10:00:00Z'),
    remainingSatang: 100000,
    duplicateRef: false,
  };
  const ok: SlipReading = {
    readable: true,
    amountSatang: 30000,
    receiverAccount: 'xxx-x-x7890-x',
    receiverName: 'วัด',
    transRef: 'R1',
    transferredAt: new Date('2026-12-01T09:00:00Z'),
  };
  it('all checks pass → CONFIRMED', () => {
    expect(evaluateSlip(ok, exp)).toEqual({ status: 'CONFIRMED', issues: [] });
    expect(receiverMatches({ ...ok, receiverAccount: '0994000123456' }, exp)).toBe(true);
    expect(receiverMatches({ ...ok, receiverAccount: '1234567890' }, exp)).toBe(true);
  });
  it('flags each issue for manual review', () => {
    expect(evaluateSlip({ ...ok, amountSatang: 3000 }, exp).issues).toEqual(['AMOUNT_MISMATCH']);
    expect(evaluateSlip({ ...ok, receiverAccount: 'xxx-x-x1111-x' }, exp).issues).toEqual([
      'WRONG_RECEIVER',
    ]);
    expect(evaluateSlip({ ...ok, receiverAccount: null }, exp).issues).toEqual(['WRONG_RECEIVER']);
    expect(evaluateSlip({ ...ok, receiverAccount: '12' }, exp).issues).toEqual(['WRONG_RECEIVER']);
    expect(evaluateSlip(ok, { ...exp, duplicateRef: true }).issues).toEqual(['DUPLICATE_REF']);
    expect(evaluateSlip({ ...ok, readable: false, amountSatang: null }, exp)).toEqual({
      status: 'NEEDS_REVIEW',
      issues: ['UNREADABLE'],
    });
    expect(evaluateSlip(ok, { ...exp, remainingSatang: 20000 }).issues).toEqual(['OVER_TARGET']);
    expect(evaluateSlip({ ...ok, transferredAt: new Date('2026-10-01') }, exp).issues).toEqual([
      'DATE_OUT_OF_RANGE',
    ]);
    expect(evaluateSlip({ ...ok, transferredAt: new Date('2026-12-02') }, exp).issues).toEqual([
      'DATE_OUT_OF_RANGE',
    ]);
    expect(
      evaluateSlip({ ...ok, transferredAt: null }, { ...exp, needVerifiedAt: null }).status,
    ).toBe('CONFIRMED');
  });
});

describe('PromptPay payload', () => {
  it('CRC16/CCITT-FALSE matches the standard check value', () => {
    expect(crc16('123456789')).toBe('29B1');
  });
  it('builds a juristic-id payload with amount and valid CRC', () => {
    const p = promptPayPayload('0994000123456', 30050);
    expect(p).toContain('0016A000000677010111');
    expect(p).toContain('02130994000123456');
    expect(p).toContain('5406300.50');
    expect(p.startsWith('000201010212')).toBe(true);
    expect(p.slice(-4)).toBe(crc16(p.slice(0, -4)));
    expect(promptPayPayload('0994000123456').startsWith('000201010211')).toBe(true);
  });
  it('refuses phone numbers (personal PromptPay, C2) and bad amounts', () => {
    expect(() => promptPayPayload('0812345678')).toThrow();
    expect(() => promptPayPayload('0994000123456', -1)).toThrow();
    expect(() => promptPayPayload('0994000123456', 1.5)).toThrow();
  });
});
