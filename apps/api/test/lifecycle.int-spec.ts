import { Test } from '@nestjs/testing';
import { DEFAULT_POLICY } from '@sahadhammika/shared';
import { AuditService } from '../src/common/audit.service';
import { PrismaService } from '../src/common/prisma.service';
import { ENV, POLICY } from '../src/config/config.module';
import type { Actor } from '../src/domain/actor';
import { CLOCK, FakeClock, addDays } from '../src/domain/clock';
import { ProofDeadlineJob } from '../src/modules/jobs/proof-deadline.job';
import { NeedLifecycleService } from '../src/modules/needs/need-lifecycle.service';
import { makeDocument, makeWorld, uid } from './factory';

const clock = new FakeClock(new Date('2026-12-01T03:00:00Z'));
let prisma: PrismaService;
let lifecycle: NeedLifecycleService;
let job: ProofDeadlineJob;
let audit: AuditService;

beforeAll(async () => {
  const mod = await Test.createTestingModule({
    providers: [
      PrismaService,
      AuditService,
      NeedLifecycleService,
      ProofDeadlineJob,
      { provide: CLOCK, useValue: clock },
      { provide: POLICY, useValue: DEFAULT_POLICY },
      { provide: ENV, useValue: { JOBS_ENABLED: true } },
    ],
  }).compile();
  prisma = mod.get(PrismaService);
  lifecycle = mod.get(NeedLifecycleService);
  job = mod.get(ProofDeadlineJob);
  audit = mod.get(AuditService);
  await prisma.$connect();
});
afterAll(() => prisma.$disconnect());

const user = (userId: string, templeId: string, position: 'ABBOT' | 'MONK' | 'STEWARD'): Actor => ({
  kind: 'USER',
  userId,
  memberships: [{ templeId, position, active: true }],
});

async function setup(status: 'DRAFT' | 'OPEN' = 'DRAFT', over: Record<string, unknown> = {}) {
  const w = await makeWorld(prisma);
  const need = await prisma.need.create({
    data: {
      id: uid('need'),
      templeId: w.templeId,
      createdById: w.monk,
      type: 'FINANCIAL',
      category: 'UTILITIES',
      title: 'ค่าไฟ',
      reason: 'r',
      targetSatang: 100000,
      deadline: addDays(clock.now(), 10),
      status,
      submittedAt: clock.now(),
      receiverId: w.receiverId,
      verifiedAt: status === 'OPEN' ? clock.now() : null,
      ...over,
    },
  });
  return { w, need };
}

async function donate(
  w: Awaited<ReturnType<typeof makeWorld>>,
  needId: string,
  amountSatang: number,
) {
  return prisma.$transaction(async (tx) => {
    await tx.donation.create({
      data: {
        needId,
        donorId: w.donor,
        receiverId: w.receiverId,
        amountSatang,
        confirmedBy: 'SYSTEM',
      },
    });
    return lifecycle.autoFundIfComplete(tx, needId);
  });
}

describe('NeedLifecycleService', () => {
  it('full happy path writes one AuditLog row per transition, with KPI timestamps', async () => {
    const { w, need } = await setup();
    await prisma.needEndorsement.create({
      data: { needId: need.id, abbotId: w.abbot, decision: 'ENDORSE', statementVersion: 'v1' },
    });
    await lifecycle.apply(need.id, 'ENDORSE', user(w.abbot, w.templeId, 'ABBOT'));
    await lifecycle.apply(need.id, 'APPROVE', { kind: 'VERIFIER', userId: w.verifierA });
    expect(await donate(w, need.id, 60000)).toBe(false);
    expect(await donate(w, need.id, 40000)).toBe(true);
    const rec = await makeDocument(prisma, w.steward);
    await prisma.proof.create({
      data: { needId: need.id, uploadedById: w.steward, kind: 'RECEIPT', documentId: rec.id },
    });
    await lifecycle.apply(need.id, 'FULFILL', user(w.steward, w.templeId, 'STEWARD'));
    const closed = await lifecycle.apply(need.id, 'CLOSE', {
      kind: 'VERIFIER',
      userId: w.verifierB,
    });
    expect(closed.status).toBe('CLOSED');
    for (const f of ['endorsedAt', 'verifiedAt', 'fundedAt', 'fulfilledAt', 'closedAt'] as const)
      expect(closed[f]).toBeInstanceOf(Date);
    const logs = await prisma.auditLog.findMany({
      where: { entityId: need.id },
      orderBy: { createdAt: 'asc' },
    });
    expect(
      logs.map(
        (l) =>
          `${l.action}:${(l.before as { status: string }).status}→${(l.after as { status: string }).status}`,
      ),
    ).toEqual([
      'need.endorse:DRAFT→ENDORSED',
      'need.approve:ENDORSED→OPEN',
      'need.fund:OPEN→FUNDED',
      'need.fulfill:FUNDED→FULFILLED',
      'need.close:FULFILLED→CLOSED',
    ]);
    expect(logs[2]!.actorKind).toBe('SYSTEM');
    expect(logs[1]!.actorId).toBe(w.verifierA);
  });

  it('status change and audit row are atomic: if the audit write fails nothing changes', async () => {
    const { w, need } = await setup();
    const spy = jest.spyOn(audit, 'record').mockRejectedValueOnce(new Error('audit down'));
    await expect(
      lifecycle.apply(need.id, 'ENDORSE', user(w.abbot, w.templeId, 'ABBOT')),
    ).rejects.toThrow('audit down');
    spy.mockRestore();
    expect((await prisma.need.findUniqueOrThrow({ where: { id: need.id } })).status).toBe('DRAFT');
  });

  it('refuses a forbidden transition and leaves no trace', async () => {
    const { w, need } = await setup();
    await expect(
      lifecycle.apply(need.id, 'APPROVE', { kind: 'VERIFIER', userId: w.verifierA }),
    ).rejects.toMatchObject({ code: 'INVALID_TRANSITION' });
    await expect(
      lifecycle.apply(need.id, 'ENDORSE', user(w.monk, w.templeId, 'MONK')),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(await prisma.auditLog.count({ where: { entityId: need.id } })).toBe(0);
  });

  it('verifier who endorsed (impossible role mix) or created cannot approve', async () => {
    const { w, need } = await setup('DRAFT', { status: 'ENDORSED' });
    await prisma.needEndorsement.create({
      data: { needId: need.id, abbotId: w.verifierA, decision: 'ENDORSE', statementVersion: 'v1' },
    });
    await expect(
      lifecycle.apply(need.id, 'APPROVE', { kind: 'VERIFIER', userId: w.verifierA }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('concurrent transitions: only one wins', async () => {
    const { w, need } = await setup();
    const abbot = user(w.abbot, w.templeId, 'ABBOT');
    const results = await Promise.allSettled([
      lifecycle.apply(need.id, 'ENDORSE', abbot),
      lifecycle.apply(need.id, 'ENDORSE', abbot),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(await prisma.auditLog.count({ where: { entityId: need.id } })).toBe(1);
  });
});

describe('ProofDeadlineJob (fake clock, idempotent)', () => {
  it('expires underfunded OPEN needs past deadline, once', async () => {
    const { w, need } = await setup('OPEN', { deadline: addDays(clock.now(), -1) });
    await prisma.donation.create({
      data: {
        needId: need.id,
        donorId: w.donor,
        receiverId: w.receiverId,
        amountSatang: 5000,
        confirmedBy: 'SYSTEM',
      },
    });
    const r1 = await job.run();
    expect(r1.expired).toContain(need.id);
    const r2 = await job.run();
    expect(r2.expired).not.toContain(need.id);
    expect((await prisma.need.findUniqueOrThrow({ where: { id: need.id } })).status).toBe(
      'EXPIRED',
    );
  });

  it('30 days → overdue (temple blocked), 60 days → escalation; each written exactly once', async () => {
    const start = clock.now();
    const { w, need } = await setup('OPEN', {
      status: 'FUNDED',
      fundedAt: start,
      deadline: addDays(start, 100),
    });
    await prisma.donation.create({
      data: {
        needId: need.id,
        donorId: w.donor,
        receiverId: w.receiverId,
        amountSatang: 100000,
        confirmedBy: 'SYSTEM',
      },
    });
    const at = async (d: number) => {
      clock.set(addDays(start, d));
      return job.run();
    };
    try {
      expect((await at(22)).reminders.filter((r) => r.needId === need.id)).toEqual([]);
      expect(
        (await at(23)).reminders.filter((r) => r.needId === need.id).map((r) => r.day),
      ).toEqual([23]);
      expect((await at(29)).overdue).not.toContain(need.id);
      expect((await at(30)).overdue).toContain(need.id);
      expect((await at(30)).overdue).not.toContain(need.id);
      expect((await at(45)).overdue).not.toContain(need.id);
      expect((await at(59)).escalated).not.toContain(need.id);
      expect((await at(60)).escalated).toContain(need.id);
      expect((await at(61)).escalated).not.toContain(need.id);
      const n = await prisma.need.findUniqueOrThrow({ where: { id: need.id } });
      expect(n.proofOverdueAt).toEqual(addDays(start, 30));
      expect(n.escalatedAt).toEqual(addDays(start, 60));
      const actions = (
        await prisma.auditLog.findMany({
          where: { OR: [{ entityId: need.id }, { entityId: w.templeId }] },
        })
      )
        .map((l) => l.action)
        .sort();
      expect(actions).toEqual([
        'need.proof_escalated',
        'need.proof_overdue',
        'temple.blocked_overdue_proof',
      ]);
    } finally {
      clock.set(start);
    }
  });
});
