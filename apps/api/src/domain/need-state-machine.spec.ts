import { NEED_STATUSES, type NeedStatus } from '@sahadhammika/shared';
import type { Actor } from './actor';
import { DomainError } from './errors';
import {
  eventsFrom,
  transition,
  TRANSITIONS,
  type NeedEvent,
  type NeedSnapshot,
  type TransitionContext,
} from './need-state-machine';

const NOW = new Date('2026-12-01T00:00:00Z');
const T = 'temple-1';
const user = (
  userId: string,
  position: 'ABBOT' | 'MONK' | 'STEWARD' | 'NOVICE',
  active = true,
): Actor => ({
  kind: 'USER',
  userId,
  memberships: [{ templeId: T, position, active }],
});
const ABBOT = user('abbot', 'ABBOT');
const MONK = user('monk', 'MONK');
const STEWARD = user('steward', 'STEWARD');
const VERIFIER: Actor = { kind: 'VERIFIER', userId: 'verifier' };
const SYSTEM: Actor = { kind: 'SYSTEM' };

const need = (status: NeedStatus, over: Partial<NeedSnapshot> = {}): NeedSnapshot => ({
  id: 'n1',
  templeId: T,
  status,
  type: 'FINANCIAL',
  createdById: 'monk',
  submittedAt: new Date('2026-11-20'),
  deadline: new Date('2026-12-20'),
  targetSatang: 320000,
  endorsedById: 'abbot',
  ...over,
});
const ctx = (over: Partial<TransitionContext> = {}): TransitionContext => ({
  now: NOW,
  raisedSatang: 0,
  expiredPolicy: 'USE_FOR_SAME_PURPOSE',
  proof: { receipts: 1, deliveryPhotos: 1, reports: 1 },
  ...over,
});

/** For each event, an actor + context that satisfies every guard — so only the status table decides. */
function ideal(
  event: NeedEvent,
  status: NeedStatus,
): { actor: Actor; n: NeedSnapshot; c: TransitionContext } {
  switch (event) {
    case 'ENDORSE':
      return { actor: ABBOT, n: need(status), c: ctx() };
    case 'APPROVE':
    case 'REJECT':
    case 'REQUEST_CHANGES':
    case 'CLOSE':
      return { actor: VERIFIER, n: need(status), c: ctx() };
    case 'REVISE':
      return { actor: MONK, n: need(status), c: ctx() };
    case 'FUND':
      return { actor: SYSTEM, n: need(status), c: ctx({ raisedSatang: 320000 }) };
    case 'EXPIRE':
      return {
        actor: SYSTEM,
        n: need(status, { deadline: new Date('2026-11-30') }),
        c: ctx({ raisedSatang: 1000 }),
      };
    case 'FULFILL':
      return {
        actor: STEWARD,
        n: need(status, {
          type: status === 'OPEN' ? 'SERVICE' : 'FINANCIAL',
          targetSatang: status === 'OPEN' ? 0 : 320000,
        }),
        c: ctx({ raisedSatang: 1000 }),
      };
  }
}

const EVENTS: NeedEvent[] = [
  'ENDORSE',
  'APPROVE',
  'REJECT',
  'REQUEST_CHANGES',
  'REVISE',
  'FUND',
  'EXPIRE',
  'FULFILL',
  'CLOSE',
];
const allowed = new Set(TRANSITIONS.map((t) => `${t.from}:${t.event}`));

describe('NeedStateMachine — every status × event', () => {
  const cases = NEED_STATUSES.flatMap((s) => EVENTS.map((e) => [s, e] as const));
  it.each(cases)('%s + %s', (status, event) => {
    const { actor, n, c } = ideal(event, status);
    if (allowed.has(`${status}:${event}`)) {
      const r = transition(n, event, actor, c);
      const rule = TRANSITIONS.find((t) => t.from === status && t.event === event)!;
      expect(r).toEqual({ from: status, to: rule.to, event, stamp: rule.stamp });
    } else {
      expect(() => transition(n, event, actor, c)).toThrow(
        expect.objectContaining({ code: 'INVALID_TRANSITION' }),
      );
    }
  });

  it('matches the documented lifecycle exactly', () => {
    expect(TRANSITIONS.map((t) => `${t.from}→${t.to}`)).toEqual([
      'DRAFT→ENDORSED',
      'ENDORSED→OPEN',
      'ENDORSED→REJECTED',
      'ENDORSED→CHANGES_REQUESTED',
      'CHANGES_REQUESTED→DRAFT',
      'OPEN→FUNDED',
      'OPEN→EXPIRED',
      'FUNDED→FULFILLED',
      'EXPIRED→FULFILLED',
      'OPEN→FULFILLED',
      'FULFILLED→CLOSED',
    ]);
    expect(eventsFrom('CLOSED')).toEqual([]);
    expect(eventsFrom('REJECTED')).toEqual([]);
  });
});

describe('guards', () => {
  const expectCode = (fn: () => unknown, code: string) => {
    try {
      fn();
      throw new Error('expected DomainError');
    } catch (e) {
      expect(e).toBeInstanceOf(DomainError);
      expect((e as DomainError).code).toBe(code);
    }
  };

  it('ENDORSE: only the active abbot of this temple, not the creator, only after submission', () => {
    expectCode(() => transition(need('DRAFT'), 'ENDORSE', STEWARD, ctx()), 'FORBIDDEN');
    expectCode(() => transition(need('DRAFT'), 'ENDORSE', VERIFIER, ctx()), 'FORBIDDEN');
    expectCode(
      () => transition(need('DRAFT'), 'ENDORSE', user('abbot', 'ABBOT', false), ctx()),
      'FORBIDDEN',
    );
    const otherTempleAbbot: Actor = {
      kind: 'USER',
      userId: 'x',
      memberships: [{ templeId: 'other', position: 'ABBOT', active: true }],
    };
    expectCode(() => transition(need('DRAFT'), 'ENDORSE', otherTempleAbbot, ctx()), 'FORBIDDEN');
    expectCode(
      () => transition(need('DRAFT', { createdById: 'abbot' }), 'ENDORSE', ABBOT, ctx()),
      'FORBIDDEN',
    );
    expectCode(
      () => transition(need('DRAFT', { submittedAt: null }), 'ENDORSE', ABBOT, ctx()),
      'INVALID_TRANSITION',
    );
  });

  it('APPROVE/REJECT/REQUEST_CHANGES/CLOSE: Verifier only, never the creator or endorser', () => {
    for (const ev of ['APPROVE', 'REJECT', 'REQUEST_CHANGES'] as const) {
      expectCode(() => transition(need('ENDORSED'), ev, ABBOT, ctx()), 'FORBIDDEN');
      expectCode(() => transition(need('ENDORSED'), ev, SYSTEM, ctx()), 'FORBIDDEN');
      expectCode(
        () => transition(need('ENDORSED', { createdById: 'verifier' }), ev, VERIFIER, ctx()),
        'FORBIDDEN',
      );
      expectCode(
        () => transition(need('ENDORSED', { endorsedById: 'verifier' }), ev, VERIFIER, ctx()),
        'FORBIDDEN',
      );
    }
    expectCode(() => transition(need('FULFILLED'), 'CLOSE', STEWARD, ctx()), 'FORBIDDEN');
  });

  it('APPROVE refuses a need whose deadline already passed', () => {
    expectCode(
      () =>
        transition(
          need('ENDORSED', { deadline: new Date('2026-11-01') }),
          'APPROVE',
          VERIFIER,
          ctx(),
        ),
      'INVALID_TRANSITION',
    );
  });

  it('REVISE: creator only', () => {
    expectCode(() => transition(need('CHANGES_REQUESTED'), 'REVISE', STEWARD, ctx()), 'FORBIDDEN');
    expectCode(() => transition(need('CHANGES_REQUESTED'), 'REVISE', VERIFIER, ctx()), 'FORBIDDEN');
  });

  it('FUND: system only, at or above target, never SERVICE', () => {
    expectCode(
      () => transition(need('OPEN'), 'FUND', VERIFIER, ctx({ raisedSatang: 320000 })),
      'FORBIDDEN',
    );
    expectCode(
      () => transition(need('OPEN'), 'FUND', SYSTEM, ctx({ raisedSatang: 319999 })),
      'INVALID_TRANSITION',
    );
    expect(transition(need('OPEN'), 'FUND', SYSTEM, ctx({ raisedSatang: 330000 })).to).toBe(
      'FUNDED',
    );
    expectCode(
      () => transition(need('OPEN', { type: 'SERVICE', targetSatang: 0 }), 'FUND', SYSTEM, ctx()),
      'INVALID_TRANSITION',
    );
  });

  it('EXPIRE: system only, after deadline, not when fully funded', () => {
    expectCode(
      () =>
        transition(need('OPEN', { deadline: new Date('2026-11-30') }), 'EXPIRE', VERIFIER, ctx()),
      'FORBIDDEN',
    );
    expectCode(() => transition(need('OPEN'), 'EXPIRE', SYSTEM, ctx()), 'INVALID_TRANSITION');
    expectCode(
      () =>
        transition(
          need('OPEN', { deadline: new Date('2026-11-30') }),
          'EXPIRE',
          SYSTEM,
          ctx({ raisedSatang: 320000 }),
        ),
      'INVALID_TRANSITION',
    );
    expect(
      transition(
        need('OPEN', { type: 'SERVICE', targetSatang: 0, deadline: new Date('2026-11-30') }),
        'EXPIRE',
        SYSTEM,
        ctx(),
      ).to,
    ).toBe('EXPIRED');
  });

  it('FULFILL: steward only; receipt mandatory; delivery photo mandatory for MATERIAL', () => {
    expectCode(() => transition(need('FUNDED'), 'FULFILL', MONK, ctx()), 'FORBIDDEN');
    expectCode(() => transition(need('FUNDED'), 'FULFILL', ABBOT, ctx()), 'FORBIDDEN');
    expectCode(
      () =>
        transition(
          need('FUNDED'),
          'FULFILL',
          STEWARD,
          ctx({ proof: { receipts: 0, deliveryPhotos: 1, reports: 0 } }),
        ),
      'INVALID_TRANSITION',
    );
    expectCode(
      () =>
        transition(
          need('FUNDED', { type: 'MATERIAL' }),
          'FULFILL',
          STEWARD,
          ctx({ proof: { receipts: 1, deliveryPhotos: 0, reports: 0 } }),
        ),
      'INVALID_TRANSITION',
    );
    expect(transition(need('FUNDED', { type: 'MATERIAL' }), 'FULFILL', STEWARD, ctx()).to).toBe(
      'FULFILLED',
    );
    expect(
      transition(
        need('FUNDED'),
        'FULFILL',
        STEWARD,
        ctx({ proof: { receipts: 1, deliveryPhotos: 0, reports: 0 } }),
      ).to,
    ).toBe('FULFILLED');
    expectCode(
      () => transition(need('FUNDED'), 'FULFILL', STEWARD, ctx({ proof: undefined })),
      'INVALID_TRANSITION',
    );
  });

  it('FULFILL from OPEN only for SERVICE with a report', () => {
    expectCode(() => transition(need('OPEN'), 'FULFILL', STEWARD, ctx()), 'INVALID_TRANSITION');
    const svc = need('OPEN', { type: 'SERVICE', targetSatang: 0 });
    expectCode(
      () =>
        transition(
          svc,
          'FULFILL',
          STEWARD,
          ctx({ proof: { receipts: 0, deliveryPhotos: 0, reports: 0 } }),
        ),
      'INVALID_TRANSITION',
    );
    expect(transition(svc, 'FULFILL', STEWARD, ctx()).to).toBe('FULFILLED');
  });

  it('FULFILL from EXPIRED follows D4 and needs money received', () => {
    expect(transition(need('EXPIRED'), 'FULFILL', STEWARD, ctx({ raisedSatang: 1 })).to).toBe(
      'FULFILLED',
    );
    expectCode(
      () => transition(need('EXPIRED'), 'FULFILL', STEWARD, ctx({ raisedSatang: 0 })),
      'INVALID_TRANSITION',
    );
    expectCode(
      () =>
        transition(
          need('EXPIRED'),
          'FULFILL',
          STEWARD,
          ctx({ raisedSatang: 100, expiredPolicy: 'HOLD_FOR_REVIEW' }),
        ),
      'INVALID_TRANSITION',
    );
  });

  it('CLOSE: never without proof', () => {
    expectCode(
      () =>
        transition(
          need('FULFILLED'),
          'CLOSE',
          VERIFIER,
          ctx({ proof: { receipts: 0, deliveryPhotos: 0, reports: 0 } }),
        ),
      'INVALID_TRANSITION',
    );
    expectCode(
      () => transition(need('FULFILLED'), 'CLOSE', VERIFIER, ctx({ proof: undefined })),
      'INVALID_TRANSITION',
    );
    expectCode(
      () =>
        transition(
          need('FULFILLED', { type: 'MATERIAL' }),
          'CLOSE',
          VERIFIER,
          ctx({ proof: { receipts: 1, deliveryPhotos: 0, reports: 0 } }),
        ),
      'INVALID_TRANSITION',
    );
    expect(
      transition(
        need('FULFILLED', { type: 'SERVICE', targetSatang: 0 }),
        'CLOSE',
        VERIFIER,
        ctx({ proof: { receipts: 0, deliveryPhotos: 0, reports: 1 } }),
      ).to,
    ).toBe('CLOSED');
  });
});
