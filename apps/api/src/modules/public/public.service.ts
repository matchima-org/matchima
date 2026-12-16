import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  POSITION_LABEL,
  type NeedDetailView,
  type NeedListQuery,
  type Page,
  type NeedCardView,
  type PolicyConfig,
  type TempleStats,
  type TemplePublicView,
  type TransparencyStats,
} from '@matchima/shared';
import { POLICY } from '../../config/config.module';
import { PrismaService } from '../../common/prisma.service';
import { CLOCK, addDays, type Clock } from '../../domain/clock';
import { DomainError } from '../../domain/errors';
import { netRaised } from '../../domain/funding';
import { PUBLIC_STATUSES } from '../../domain/need-state-machine';
import { proofDays, proofState } from '../../domain/proof-deadline';
import { proofThumbs } from '../../domain/proof-thumbs';
import { STORAGE, type StorageDriver } from '../documents/storage.service';
import { bankName, cardInclude, toCard } from '../needs/need-views';

/** Read-only public data. Only Needs that passed abbot + Verifier (C1) and only non-sensitive fields (C6). */
@Injectable()
export class PublicService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(POLICY) private readonly policy: PolicyConfig,
    @Inject(STORAGE) private readonly storage: StorageDriver,
  ) {}

  private url = (key: string) => this.storage.publicUrl(key);

  /** OPEN needs of verified temples, not paused. Sorted in memory: the pilot has tens of Needs (see DECISIONS_PENDING P4-3). */
  async listNeeds(q: NeedListQuery): Promise<Page<NeedCardView>> {
    const now = this.clock.now();
    const where: Prisma.NeedWhereInput = {
      status: 'OPEN',
      pausedAt: null,
      deadline: { gt: now },
      temple: { status: 'VERIFIED', ...(q.province ? { province: q.province } : {}) },
      ...(q.category?.length ? { category: { in: q.category } } : {}),
      ...(q.templeId ? { templeId: q.templeId } : {}),
      ...(q.closingSoon ? { deadline: { gt: now, lte: addDays(now, 7) } } : {}),
      ...(q.q
        ? {
            OR: [
              { title: { contains: q.q, mode: 'insensitive' } },
              { temple: { name: { contains: q.q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };
    const rows = await this.prisma.need.findMany({ where, include: cardInclude, take: 500 });
    let cards = rows.map((n) => toCard(n, now, this.policy, this.url));
    if (q.taxDeductible) cards = cards.filter((c) => c.taxDeductible);
    const published = new Map(rows.map((r) => [r.id, (r.verifiedAt ?? r.createdAt).getTime()]));
    const remaining = (c: NeedCardView) => c.targetSatang - c.raisedSatang;
    const compare: Record<NeedListQuery['sort'], (a: NeedCardView, b: NeedCardView) => number> = {
      // "ใกล้ครบกำหนด": urgent first, then nearest deadline
      deadline: (a, b) =>
        Number(b.urgent) - Number(a.urgent) || a.deadline.localeCompare(b.deadline),
      // "ขาดยอดมากที่สุด"
      remaining: (a, b) => remaining(b) - remaining(a),
      // "ล่าสุด": most recently published
      newest: (a, b) => published.get(b.id)! - published.get(a.id)!,
    };
    cards.sort(compare[q.sort]);
    const start = (q.page - 1) * q.pageSize;
    return {
      items: cards.slice(start, start + q.pageSize),
      total: cards.length,
      page: q.page,
      pageSize: q.pageSize,
    };
  }

  async provinces(): Promise<string[]> {
    const rows = await this.prisma.temple.findMany({
      where: { status: 'VERIFIED' },
      select: { province: true },
      distinct: ['province'],
      orderBy: { province: 'asc' },
    });
    return rows.map((r) => r.province);
  }

  async categoryCounts() {
    const now = this.clock.now();
    const rows = await this.prisma.need.groupBy({
      by: ['category'],
      where: {
        status: 'OPEN',
        pausedAt: null,
        deadline: { gt: now },
        temple: { status: 'VERIFIED' },
      },
      _count: { _all: true },
    });
    return Object.fromEntries(rows.map((r) => [r.category, r._count._all]));
  }

  async needDetail(id: string): Promise<NeedDetailView> {
    const now = this.clock.now();
    const n = await this.prisma.need.findUnique({
      where: { id },
      include: {
        ...cardInclude,
        documents: {
          where: { bucket: 'PUBLIC', purpose: { in: ['NEED_PHOTO', 'NEED_EVIDENCE'] } },
          select: { key: true, bucket: true, purpose: true },
          orderBy: { createdAt: 'asc' },
        },
        createdBy: { select: { displayName: true } },
        endorsements: {
          where: { decision: 'ENDORSE' },
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: { abbot: { select: { id: true, displayName: true } } },
        },
        proofs: {
          include: { document: { select: { key: true, bucket: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
    if (
      !n ||
      !PUBLIC_STATUSES.includes(n.status) ||
      n.temple.status === 'REJECTED' ||
      n.temple.status === 'PENDING'
    )
      throw new DomainError('NOT_FOUND', 'ไม่พบรายการ');
    const card = toCard(
      { ...n, documents: n.documents.filter((d) => d.purpose === 'NEED_PHOTO') },
      now,
      this.policy,
      this.url,
    );
    const raised = card.raisedSatang;
    const names = await this.displayNames(
      [n.createdById, n.endorsements[0]?.abbot.id].filter((x): x is string => !!x),
      n.templeId,
    );
    const creatorMember = await this.prisma.templeMember.findUnique({
      where: { templeId_userId: { templeId: n.templeId, userId: n.createdById } },
    });
    const receiver =
      n.receiver ??
      (await this.prisma.receiver.findFirstOrThrow({
        where: { currentFor: { some: { id: n.templeId } } },
      }));
    const donors = await this.prisma.donation.findMany({
      where: { needId: n.id, kind: 'CONTRIBUTION' },
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: { donor: { select: { displayName: true } } },
    });
    const ps = proofState(
      { status: n.status, fundedAt: n.fundedAt, expiredAt: n.expiredAt, raisedSatang: raised },
      now,
      this.policy,
    );
    return {
      ...card,
      reason: n.reason,
      district: n.temple.district,
      creator: {
        position: creatorMember?.position ?? null,
        displayName: names.get(n.createdById) ?? n.createdBy.displayName,
      },
      endorsedBy: n.endorsements[0]
        ? {
            displayName:
              names.get(n.endorsements[0].abbot.id) ?? n.endorsements[0].abbot.displayName,
            at: n.endorsements[0].createdAt.toISOString(),
          }
        : null,
      verifiedAt: n.verifiedAt?.toISOString() ?? null,
      fundedAt: n.fundedAt?.toISOString() ?? null,
      closedAt: n.closedAt?.toISOString() ?? null,
      receiver: {
        type: receiver.type,
        accountName: receiver.accountName,
        bankName: bankName(receiver.bankCode),
        taxDeductible: receiver.eDonationEnrolled,
      },
      photos: n.documents.filter((d) => d.purpose === 'NEED_PHOTO').map((d) => this.url(d.key)),
      evidence: n.documents
        .filter((d) => d.purpose === 'NEED_EVIDENCE')
        .map((d) => ({ url: this.url(d.key), label: 'หลักฐานประกอบ' })),
      proofs: n.proofs.map((p) => ({
        kind: p.kind,
        url: p.document?.bucket === 'PUBLIC' ? this.url(p.document.key) : null,
        text: p.text ?? p.messageToDonors ?? null,
        createdAt: p.createdAt.toISOString(),
      })),
      proofDueAt: ps.dueAt?.toISOString() ?? null,
      templeStats: await this.templeStats(n.templeId),
      donors: donors.map((d) => ({
        name: d.anonymous ? 'ผู้ร่วมบุญไม่ประสงค์ออกนาม' : d.donor.displayName,
        amountSatang: d.amountSatang,
        at: d.createdAt.toISOString(),
      })),
    };
  }

  /** Monks are shown by ฉายา (from the verified identity), others by display name. */
  private async displayNames(userIds: string[], templeId: string) {
    const ids = await this.prisma.identityVerification.findMany({
      where: { userId: { in: userIds }, templeId, status: 'APPROVED' },
      select: { userId: true, chaya: true },
    });
    const users = await this.prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, displayName: true },
    });
    const m = new Map<string, string>();
    for (const u of users) m.set(u.id, ids.find((i) => i.userId === u.id)?.chaya ?? u.displayName);
    return m;
  }

  async templeStats(templeId: string): Promise<TempleStats> {
    const needs = await this.prisma.need.findMany({
      where: { templeId, status: { in: ['FUNDED', 'FULFILLED', 'CLOSED', 'EXPIRED'] } },
      select: { status: true, fundedAt: true, fulfilledAt: true },
    });
    const withProof = needs.filter((n) => n.fundedAt && n.fulfilledAt);
    const onTime = withProof.filter(
      (n) => (proofDays(n.fundedAt, n.fulfilledAt) ?? 99) <= this.policy.proofDueDays,
    ).length;
    const dueOrDone = needs.filter((n) => n.fundedAt).length;
    const total = await this.prisma.donation.aggregate({
      where: { need: { templeId } },
      _sum: { amountSatang: true },
    });
    const t = await this.prisma.temple.findUnique({
      where: { id: templeId },
      select: { verifiedAt: true },
    });
    return {
      closedCount: needs.filter((n) => n.status === 'CLOSED').length,
      onTimeProofPercent: dueOrDone ? Math.round((onTime * 100) / dueOrDone) : null,
      totalRaisedSatang: total._sum.amountSatang ?? 0,
      memberSince: t?.verifiedAt?.toISOString() ?? null,
    };
  }

  async temple(id: string): Promise<TemplePublicView> {
    const t = await this.prisma.temple.findUnique({
      where: { id },
      include: {
        members: { where: { status: 'APPROVED' }, select: { userId: true, position: true } },
      },
    });
    if (!t || t.status === 'PENDING' || t.status === 'REJECTED')
      throw new DomainError('NOT_FOUND', 'ไม่พบวัด');
    const abbot = t.members.find((m) => m.position === 'ABBOT');
    const names = abbot ? await this.displayNames([abbot.userId], id) : new Map<string, string>();
    const open =
      t.status === 'VERIFIED'
        ? (await this.listNeeds({ templeId: id, page: 1, pageSize: 50, sort: 'deadline' })).items
        : [];
    const closed = await this.prisma.need.findMany({
      where: { templeId: id, status: 'CLOSED' },
      orderBy: { closedAt: 'desc' },
      take: 20,
      include: {
        donations: { select: { donorId: true, amountSatang: true } },
        proofs: {
          include: { document: { select: { key: true, bucket: true, mimeType: true } } },
        },
      },
    });
    const photo = t.photoDocumentId
      ? await this.prisma.document.findUnique({ where: { id: t.photoDocumentId } })
      : null;
    return {
      id: t.id,
      name: t.name,
      kind: t.kind,
      province: t.province,
      district: t.district,
      verifiedAt: t.verifiedAt?.toISOString() ?? null,
      abbotName: abbot ? (names.get(abbot.userId) ?? null) : null,
      monkCount: t.members.filter(
        (m) => m.position === 'ABBOT' || m.position === 'MONK' || m.position === 'NOVICE',
      ).length,
      photoUrl: photo?.bucket === 'PUBLIC' ? this.url(photo.key) : null,
      stats: await this.templeStats(id),
      open,
      delivered: closed.map((n) => ({
        id: n.id,
        title: n.title,
        closedAt: n.closedAt!.toISOString(),
        donorCount: new Set(n.donations.map((d) => d.donorId)).size,
        proofDays: proofDays(n.fundedAt, n.fulfilledAt),
        thumbs: proofThumbs(n.proofs, this.url),
      })),
    };
  }

  async temples(q?: string) {
    const rows = await this.prisma.temple.findMany({
      where: {
        status: 'VERIFIED',
        ...(q
          ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { province: { contains: q } }] }
          : {}),
      },
      select: {
        id: true,
        name: true,
        kind: true,
        province: true,
        district: true,
        verifiedAt: true,
        _count: { select: { needs: { where: { status: 'OPEN' } } } },
      },
      orderBy: { name: 'asc' },
      take: 100,
    });
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      kind: r.kind,
      province: r.province,
      district: r.district,
      verifiedAt: r.verifiedAt?.toISOString() ?? null,
      openNeeds: r._count.needs,
    }));
  }

  async transparency(): Promise<TransparencyStats> {
    const [verifiedTemples, closedWithProof, openNeeds, funded] = await Promise.all([
      this.prisma.temple.count({ where: { status: 'VERIFIED' } }),
      this.prisma.need.count({ where: { status: 'CLOSED', proofs: { some: {} } } }),
      this.prisma.need.count({ where: { status: 'OPEN', temple: { status: 'VERIFIED' } } }),
      this.prisma.need.findMany({
        where: { fundedAt: { not: null } },
        select: { fundedAt: true, fulfilledAt: true },
      }),
    ]);
    const onTime = funded.filter(
      (n) =>
        n.fulfilledAt && (proofDays(n.fundedAt, n.fulfilledAt) ?? 99) <= this.policy.proofDueDays,
    ).length;
    // C5: the platform never holds money. This is a constant, not a computed balance.
    return {
      verifiedTemples,
      closedWithProof,
      onTimeProofPercent: funded.length ? Math.round((onTime * 100) / funded.length) : null,
      platformHeldSatang: 0,
      openNeeds,
    };
  }

  positionLabel = POSITION_LABEL;
  raised = netRaised;
}
