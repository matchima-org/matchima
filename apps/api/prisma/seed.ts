/**
 * Local/demo seed. Every name is prefixed [ตัวอย่าง] — this is not real data (docs/design/README.md).
 * Deterministic ids (seed-*) so the dev login page and tests can refer to them.
 * Run: pnpm db:seed  (or pnpm db:reset to migrate + seed)
 */
import { PrismaClient, type NeedStatus, type Prisma } from '@prisma/client';
import { createHash } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { seedBoard } from './seed-board';
import { seedLive } from './seed-live';

const prisma = new PrismaClient();
const T = '[ตัวอย่าง]';
const DAY = 86_400_000;
const now = Date.now();
const daysAgo = (d: number) => new Date(now - d * DAY);
const daysAhead = (d: number) => new Date(now + d * DAY);
const baht = (b: number) => b * 100;

/** Dev-only TOTP secret for both seeded Verifiers (base32). Printed at the end of the seed. */
export const DEV_TOTP_SECRET = 'KVKFKRCPNZQUYMLXOVYDSQKJKZDTSRLD';
export const DEV_ADMIN_PASSWORD = 'local-dev-only-password';

async function main() {
  if (await prisma.user.findUnique({ where: { id: 'seed-verifier-a' } })) {
    console.info('seed: already seeded — run `pnpm db:reset` for a fresh database');
    return;
  }
  const hash = await bcrypt.hash(DEV_ADMIN_PASSWORD, 10);

  // ---- users -------------------------------------------------------------
  const users: Prisma.UserCreateManyInput[] = [
    {
      id: 'seed-verifier-a',
      displayName: `${T} ผู้ตรวจ A`,
      email: 'verifier-a@example.test',
      passwordHash: hash,
      totpSecret: DEV_TOTP_SECRET,
    },
    {
      id: 'seed-verifier-b',
      displayName: `${T} ผู้ตรวจ B`,
      email: 'verifier-b@example.test',
      passwordHash: hash,
      totpSecret: DEV_TOTP_SECRET,
    },
    { id: 'seed-donor-1', displayName: `${T} คุณสมใจ`, lineUserId: 'Udev-donor-1' },
    { id: 'seed-donor-2', displayName: `${T} คุณบุญมา`, lineUserId: 'Udev-donor-2' },
    { id: 'seed-donor-3', displayName: `${T} คุณศรัทธา`, lineUserId: 'Udev-donor-3' },
    { id: 'seed-t1-abbot', displayName: `${T} พระครูสันติธรรมโกวิท`, lineUserId: 'Udev-t1-abbot' },
    { id: 'seed-t1-monk', displayName: `${T} พระปัญญาวโร`, lineUserId: 'Udev-t1-monk' },
    { id: 'seed-t1-steward', displayName: `${T} ไวยาวัจกรสมศักดิ์`, lineUserId: 'Udev-t1-steward' },
    { id: 'seed-t2-abbot', displayName: `${T} พระอาจารย์ธีรปัญโญ`, lineUserId: 'Udev-t2-abbot' },
    { id: 'seed-t2-steward', displayName: `${T} ไวยาวัจกรประยูร`, lineUserId: 'Udev-t2-steward' },
    { id: 'seed-t3-abbot', displayName: `${T} พระครูหนองบัวคุณ`, lineUserId: 'Udev-t3-abbot' },
    { id: 'seed-t3-steward', displayName: `${T} ไวยาวัจกรสมพร`, lineUserId: 'Udev-t3-steward' },
    { id: 'seed-pending-monk', displayName: `${T} พระใหม่ รอตรวจ`, lineUserId: 'Udev-pending-monk' },
    {
      id: 'seed-pending-abbot',
      displayName: `${T} เจ้าอาวาส รอผู้ตรวจ 2 คน`,
      lineUserId: 'Udev-pending-abbot',
    },
    { id: 'seed-new-user', displayName: `${T} ผู้ใช้ใหม่`, lineUserId: 'Udev-new-user' },
  ];
  await prisma.user.createMany({ data: users });

  // ---- foundation + temples + receivers ---------------------------------
  await prisma.foundation.create({
    data: {
      id: 'seed-foundation',
      name: `${T} มูลนิธิเพื่อพระสงฆ์อาพาธ`,
      registrationNo: 'กท 0000',
      eDonationEnrolled: true,
      verifiedAt: daysAgo(400),
    },
  });
  const temples = [
    {
      id: 'seed-temple-1',
      kind: 'WAT',
      name: `${T} วัดป่าสันติธรรม`,
      province: 'น่าน',
      district: 'ปัว',
      status: 'VERIFIED',
      verifiedAt: daysAgo(420),
    },
    {
      id: 'seed-temple-2',
      kind: 'SAMNAK_SONG',
      name: `${T} สำนักสงฆ์ถ้ำเขาแก้ว`,
      province: 'น่าน',
      district: 'บ่อเกลือ',
      status: 'VERIFIED',
      verifiedAt: daysAgo(200),
    },
    {
      id: 'seed-temple-3',
      kind: 'WAT',
      name: `${T} วัดหนองบัว`,
      province: 'แพร่',
      district: 'ร้องกวาง',
      status: 'SUSPENDED',
      verifiedAt: daysAgo(300),
      suspendedAt: daysAgo(4),
      suspendReason: 'หลักฐานเกิน 30 วัน',
    },
    {
      id: 'seed-temple-4',
      kind: 'THI_PHAK_SONG',
      name: `${T} ที่พักสงฆ์บ้านห้วยใหม่`,
      province: 'น่าน',
      district: 'เฉลิมพระเกียรติ',
      status: 'PENDING',
    },
  ] as const;
  for (const t of temples)
    await prisma.temple.create({ data: { ...t, registryNo: `${T}-${t.id.slice(-1)}` } });

  await prisma.receiver.createMany({
    data: [
      {
        id: 'seed-recv-t1',
        type: 'TEMPLE',
        templeId: 'seed-temple-1',
        accountName: `${T} วัดป่าสันติธรรม`,
        bankCode: 'KTB',
        accountNumber: '0000000001',
        promptPayTaxId: '0000000000001',
        eDonationEnrolled: true,
        eDonationUnitNo: `${T}-ED-1`,
        verifiedAt: daysAgo(420),
      },
      {
        id: 'seed-recv-foundation',
        type: 'FOUNDATION',
        foundationId: 'seed-foundation',
        accountName: `${T} มูลนิธิเพื่อพระสงฆ์อาพาธ`,
        bankCode: 'SCB',
        accountNumber: '0000000002',
        promptPayTaxId: '0000000000002',
        eDonationEnrolled: true,
        eDonationUnitNo: `${T}-ED-F`,
        verifiedAt: daysAgo(400),
      },
      {
        id: 'seed-recv-t3',
        type: 'TEMPLE',
        templeId: 'seed-temple-3',
        accountName: `${T} วัดหนองบัว`,
        bankCode: 'BAAC',
        accountNumber: '0000000003',
        eDonationEnrolled: false,
        verifiedAt: daysAgo(300),
      },
      {
        id: 'seed-recv-t4',
        type: 'TEMPLE',
        templeId: 'seed-temple-4',
        accountName: `${T} ที่พักสงฆ์บ้านห้วยใหม่`,
        bankCode: 'GSB',
        accountNumber: '0000000004',
        eDonationEnrolled: false,
      },
    ],
  });
  await prisma.temple.update({
    where: { id: 'seed-temple-1' },
    data: { receiverId: 'seed-recv-t1' },
  });
  await prisma.temple.update({
    where: { id: 'seed-temple-2' },
    data: { receiverId: 'seed-recv-foundation' },
  });
  await prisma.temple.update({
    where: { id: 'seed-temple-3' },
    data: { receiverId: 'seed-recv-t3' },
  });
  await prisma.temple.update({
    where: { id: 'seed-temple-4' },
    data: { receiverId: 'seed-recv-t4' },
  });

  // ---- roles, memberships, identities -----------------------------------
  const sangha: [string, string, 'ABBOT' | 'MONK' | 'STEWARD'][] = [
    ['seed-t1-abbot', 'seed-temple-1', 'ABBOT'],
    ['seed-t1-monk', 'seed-temple-1', 'MONK'],
    ['seed-t1-steward', 'seed-temple-1', 'STEWARD'],
    ['seed-t2-abbot', 'seed-temple-2', 'ABBOT'],
    ['seed-t2-steward', 'seed-temple-2', 'STEWARD'],
    ['seed-t3-abbot', 'seed-temple-3', 'ABBOT'],
    ['seed-t3-steward', 'seed-temple-3', 'STEWARD'],
  ];
  await prisma.roleAssignment.createMany({
    data: [
      ...users
        .filter((u) => !u.id!.startsWith('seed-verifier'))
        .map((u) => ({ userId: u.id!, role: 'DONOR' as const })),
      { userId: 'seed-verifier-a', role: 'VERIFIER' },
      { userId: 'seed-verifier-b', role: 'VERIFIER' },
      ...sangha.map(([userId, templeId, role]) => ({
        userId,
        templeId,
        role,
        grantedById: 'seed-verifier-a',
      })),
    ],
  });
  for (const [userId, templeId, position] of sangha) {
    await prisma.templeMember.create({
      data: {
        userId,
        templeId,
        position,
        status: 'APPROVED',
        approvedAt: daysAgo(150),
        approvedById: 'seed-verifier-a',
      },
    });
  }

  const doc = async (
    id: string,
    purpose: Prisma.DocumentCreateInput['purpose'],
    ownerId: string,
    extra: Partial<Prisma.DocumentUncheckedCreateInput> = {},
  ) => {
    const sensitivity =
      purpose === 'MEDICAL_DOC'
        ? 'HEALTH'
        : ['ORDINATION_CERT', 'SELFIE_WITH_CERT', 'APPOINTMENT_LETTER'].includes(purpose)
          ? 'IDENTITY'
          : ['PASSBOOK', 'SLIP'].includes(purpose)
            ? 'FINANCIAL'
            : 'NORMAL';
    return prisma.document.create({
      data: {
        id,
        purpose,
        sensitivity,
        bucket: sensitivity === 'NORMAL' ? 'PUBLIC' : 'PRIVATE',
        key: `seed/${id}.png`,
        mimeType: 'image/png',
        sizeBytes: 0,
        sha256: createHash('sha256').update(id).digest('hex'),
        ownerId,
        ...extra,
      },
    });
  };

  for (const [userId, templeId, position] of sangha) {
    const cert = await doc(
      `seed-doc-cert-${userId}`,
      position === 'STEWARD' ? 'APPOINTMENT_LETTER' : 'ORDINATION_CERT',
      userId,
    );
    const selfie = await doc(`seed-doc-selfie-${userId}`, 'SELFIE_WITH_CERT', userId);
    await prisma.identityVerification.create({
      data: {
        userId,
        templeId,
        position,
        formerName: `${T} ชื่อเดิม`,
        chaya: position === 'STEWARD' ? null : `${T} ฉายา`,
        pansa: position === 'STEWARD' ? null : 12,
        ordinationDocumentId: position === 'STEWARD' ? null : cert.id,
        appointmentDocumentId: position === 'STEWARD' ? cert.id : null,
        selfieDocumentId: selfie.id,
        consentAt: daysAgo(160),
        status: 'APPROVED',
        requiredApprovals: position === 'ABBOT' ? 2 : 1,
        approvedAt: daysAgo(150),
        endorsedById:
          position === 'ABBOT'
            ? null
            : sangha.find((s) => s[1] === templeId && s[2] === 'ABBOT')![0],
        endorsedAt: daysAgo(155),
      },
    });
  }
  // A monk waiting for the abbot, and an abbot waiting for the 2nd Verifier (2P).
  await prisma.templeMember.create({
    data: {
      userId: 'seed-pending-monk',
      templeId: 'seed-temple-1',
      position: 'MONK',
      status: 'PENDING',
    },
  });
  await doc('seed-doc-cert-pending-monk', 'ORDINATION_CERT', 'seed-pending-monk');
  await doc('seed-doc-selfie-pending-monk', 'SELFIE_WITH_CERT', 'seed-pending-monk');
  await prisma.identityVerification.create({
    data: {
      id: 'seed-idv-pending-monk',
      userId: 'seed-pending-monk',
      templeId: 'seed-temple-1',
      position: 'MONK',
      chaya: `${T} ฉายาใหม่`,
      formerName: `${T} ชื่อเดิม`,
      pansa: 2,
      ordinationDocumentId: 'seed-doc-cert-pending-monk',
      selfieDocumentId: 'seed-doc-selfie-pending-monk',
      consentAt: daysAgo(1),
      status: 'ENDORSED',
      endorsedById: 'seed-t1-abbot',
      endorsedAt: daysAgo(1),
    },
  });
  await prisma.templeMember.create({
    data: {
      userId: 'seed-pending-abbot',
      templeId: 'seed-temple-4',
      position: 'ABBOT',
      status: 'PENDING',
    },
  });
  await doc('seed-doc-cert-pending-abbot', 'ORDINATION_CERT', 'seed-pending-abbot');
  await doc('seed-doc-selfie-pending-abbot', 'SELFIE_WITH_CERT', 'seed-pending-abbot');
  await prisma.identityVerification.create({
    data: {
      id: 'seed-idv-pending-abbot',
      userId: 'seed-pending-abbot',
      templeId: 'seed-temple-4',
      position: 'ABBOT',
      chaya: `${T} ฉายาเจ้าอาวาส`,
      formerName: `${T} ชื่อเดิม`,
      pansa: 25,
      ordinationDocumentId: 'seed-doc-cert-pending-abbot',
      selfieDocumentId: 'seed-doc-selfie-pending-abbot',
      consentAt: daysAgo(2),
      status: 'SUBMITTED',
      requiredApprovals: 2,
    },
  });
  await prisma.verificationDecision.create({
    data: {
      targetType: 'IDENTITY',
      targetId: 'seed-idv-pending-abbot',
      verifierId: 'seed-verifier-a',
      decision: 'APPROVE',
      note: `${T} ผู้ตรวจคนที่ 1 ผ่าน · รอผู้ตรวจคนที่ 2`,
      checklist: {
        chayaMatches: true,
        faceMatches: true,
        templeVerified: true,
        abbotEndorsed: true,
        phoneConfirmed: true,
        notDuplicate: true,
      },
    },
  });
  await prisma.inviteCode.create({
    data: {
      code: '246810',
      templeId: 'seed-temple-1',
      position: 'MONK',
      createdById: 'seed-t1-abbot',
      expiresAt: daysAhead(7),
    },
  });

  // ---- needs in every state ---------------------------------------------
  type N = {
    id: string;
    templeId: string;
    createdById: string;
    type: 'FINANCIAL' | 'MATERIAL' | 'SERVICE';
    category: 'MEDICAL' | 'UTILITIES' | 'SUPPLIES' | 'OTHER';
    title: string;
    reason: string;
    target: number;
    status: NeedStatus;
    deadline: Date;
    urgent?: boolean;
    ts?: Partial<
      Record<
        | 'submittedAt'
        | 'endorsedAt'
        | 'verifiedAt'
        | 'fundedAt'
        | 'expiredAt'
        | 'fulfilledAt'
        | 'closedAt'
        | 'rejectedAt'
        | 'proofOverdueAt'
        | 'escalatedAt',
        Date
      >
    >;
    note?: string;
  };
  const recv = (templeId: string) =>
    ({
      'seed-temple-1': 'seed-recv-t1',
      'seed-temple-2': 'seed-recv-foundation',
      'seed-temple-3': 'seed-recv-t3',
    })[templeId]!;
  const R = 'ข้อมูลตัวอย่างสำหรับทดสอบระบบ ไม่ใช่รายการจริง';
  const needs: N[] = [
    {
      id: 'seed-need-open-electric',
      templeId: 'seed-temple-1',
      createdById: 'seed-t1-steward',
      type: 'FINANCIAL',
      category: 'UTILITIES',
      title: `${T} ค่าไฟฟ้าเดือนพฤศจิกายน 3,200 บาท`,
      reason: `${R} · พระจำพรรษา 6 รูป ใช้ไฟฟ้าศาลาและหอฉัน`,
      target: baht(3200),
      status: 'OPEN',
      deadline: daysAhead(12),
      ts: { submittedAt: daysAgo(6), endorsedAt: daysAgo(5), verifiedAt: daysAgo(4) },
    },
    {
      id: 'seed-need-open-medical',
      templeId: 'seed-temple-2',
      createdById: 'seed-t2-steward',
      type: 'FINANCIAL',
      category: 'MEDICAL',
      title: `${T} ค่ายาและค่าเดินทางไปโรงพยาบาล ของพระอาพาธ 1 รูป`,
      reason: `${R} · ค่าเดินทางไป-กลับโรงพยาบาลจังหวัด 4 ครั้ง`,
      target: baht(4500),
      status: 'OPEN',
      deadline: daysAhead(5),
      urgent: true,
      ts: { submittedAt: daysAgo(3), endorsedAt: daysAgo(3), verifiedAt: daysAgo(2) },
    },
    {
      id: 'seed-need-open-robes',
      templeId: 'seed-temple-1',
      createdById: 'seed-t1-monk',
      type: 'MATERIAL',
      category: 'SUPPLIES',
      title: `${T} ผ้าไตรจีวร 5 ชุด สำหรับพระบวชใหม่`,
      reason: `${R} · ผ้าไตรสำหรับพระบวชใหม่ 5 รูป`,
      target: baht(7500),
      status: 'OPEN',
      deadline: daysAhead(14),
      ts: { submittedAt: daysAgo(8), endorsedAt: daysAgo(7), verifiedAt: daysAgo(6) },
    },
    {
      id: 'seed-need-open-soap',
      templeId: 'seed-temple-1',
      createdById: 'seed-t1-steward',
      type: 'MATERIAL',
      category: 'SUPPLIES',
      title: `${T} สบู่และยาสีฟัน 10 ชุด`,
      reason: R,
      target: baht(1200),
      status: 'OPEN',
      deadline: daysAhead(20),
      ts: { submittedAt: daysAgo(4), endorsedAt: daysAgo(4), verifiedAt: daysAgo(3) },
    },
    {
      id: 'seed-need-open-roof',
      templeId: 'seed-temple-2',
      createdById: 'seed-t2-steward',
      type: 'FINANCIAL',
      category: 'OTHER',
      title: `${T} ค่าซ่อมหลังคาหอฉัน`,
      reason: R,
      target: baht(18000),
      status: 'OPEN',
      deadline: daysAhead(40),
      ts: { submittedAt: daysAgo(10), endorsedAt: daysAgo(9), verifiedAt: daysAgo(9) },
    },
    {
      id: 'seed-need-service',
      templeId: 'seed-temple-2',
      createdById: 'seed-t2-steward',
      type: 'SERVICE',
      category: 'MEDICAL',
      title: `${T} อาสาพาพระไปโรงพยาบาลเดือนละ 1 ครั้ง`,
      reason: R,
      target: 0,
      status: 'OPEN',
      deadline: daysAhead(30),
      ts: { submittedAt: daysAgo(5), endorsedAt: daysAgo(5), verifiedAt: daysAgo(4) },
    },
    {
      id: 'seed-need-draft',
      templeId: 'seed-temple-1',
      createdById: 'seed-t1-monk',
      type: 'MATERIAL',
      category: 'SUPPLIES',
      title: `${T} ยาสามัญประจำวัด 1 ชุด`,
      reason: R,
      target: baht(900),
      status: 'DRAFT',
      deadline: daysAhead(30),
      ts: { submittedAt: daysAgo(1) },
    },
    {
      id: 'seed-need-endorsed',
      templeId: 'seed-temple-1',
      createdById: 'seed-t1-steward',
      type: 'FINANCIAL',
      category: 'UTILITIES',
      title: `${T} ค่าน้ำประปา`,
      reason: R,
      target: baht(800),
      status: 'ENDORSED',
      deadline: daysAhead(25),
      ts: { submittedAt: daysAgo(2), endorsedAt: daysAgo(1) },
    },
    {
      id: 'seed-need-endorsed-medical',
      templeId: 'seed-temple-2',
      createdById: 'seed-t2-steward',
      type: 'FINANCIAL',
      category: 'MEDICAL',
      title: `${T} ค่าเดินทางไปโรงพยาบาล`,
      reason: R,
      target: baht(1500),
      status: 'ENDORSED',
      deadline: daysAhead(10),
      ts: { submittedAt: daysAgo(3), endorsedAt: daysAgo(2) },
    },
    {
      id: 'seed-need-changes',
      templeId: 'seed-temple-1',
      createdById: 'seed-t1-monk',
      type: 'FINANCIAL',
      category: 'MEDICAL',
      title: `${T} ค่าเดินทางไปโรงพยาบาล (ขอข้อมูลเพิ่ม)`,
      reason: R,
      target: baht(1200),
      status: 'CHANGES_REQUESTED',
      deadline: daysAhead(15),
      note: 'กรุณาแนบใบนัดแพทย์ เอกสารนี้เห็นเฉพาะทีมตรวจ',
      ts: { submittedAt: daysAgo(5), endorsedAt: daysAgo(4) },
    },
    {
      id: 'seed-need-rejected',
      templeId: 'seed-temple-1',
      createdById: 'seed-t1-steward',
      type: 'FINANCIAL',
      category: 'OTHER',
      title: `${T} รายการที่ไม่ผ่านการตรวจ`,
      reason: R,
      target: baht(50000),
      status: 'REJECTED',
      deadline: daysAhead(10),
      note: 'ยอดไม่ตรงกับใบเสนอราคา',
      ts: { submittedAt: daysAgo(9), endorsedAt: daysAgo(8), rejectedAt: daysAgo(7) },
    },
    {
      id: 'seed-need-funded',
      templeId: 'seed-temple-1',
      createdById: 'seed-t1-steward',
      type: 'FINANCIAL',
      category: 'MEDICAL',
      title: `${T} ค่ายาพระอาพาธ`,
      reason: R,
      target: baht(2000),
      status: 'FUNDED',
      deadline: daysAhead(3),
      ts: {
        submittedAt: daysAgo(30),
        endorsedAt: daysAgo(29),
        verifiedAt: daysAgo(28),
        fundedAt: daysAgo(21),
      },
    },
    {
      id: 'seed-need-funded-overdue',
      templeId: 'seed-temple-3',
      createdById: 'seed-t3-steward',
      type: 'MATERIAL',
      category: 'SUPPLIES',
      title: `${T} ผ้าอาบน้ำฝน 10 ผืน (ค้างหลักฐาน)`,
      reason: R,
      target: baht(3000),
      status: 'FUNDED',
      deadline: daysAgo(30),
      ts: {
        submittedAt: daysAgo(60),
        endorsedAt: daysAgo(59),
        verifiedAt: daysAgo(58),
        fundedAt: daysAgo(34),
        proofOverdueAt: daysAgo(4),
      },
    },
    {
      id: 'seed-need-funded-escalated',
      templeId: 'seed-temple-3',
      createdById: 'seed-t3-steward',
      type: 'FINANCIAL',
      category: 'UTILITIES',
      title: `${T} ค่าไฟฟ้าเดือนตุลาคม (เกิน 60 วัน)`,
      reason: R,
      target: baht(2500),
      status: 'FUNDED',
      deadline: daysAgo(70),
      ts: {
        submittedAt: daysAgo(95),
        endorsedAt: daysAgo(94),
        verifiedAt: daysAgo(93),
        fundedAt: daysAgo(62),
        proofOverdueAt: daysAgo(32),
        escalatedAt: daysAgo(2),
      },
    },
    {
      id: 'seed-need-fulfilled',
      templeId: 'seed-temple-2',
      createdById: 'seed-t2-steward',
      type: 'MATERIAL',
      category: 'SUPPLIES',
      title: `${T} อุปกรณ์พยุงเดินสำหรับพระชรา`,
      reason: R,
      target: baht(2400),
      status: 'FULFILLED',
      deadline: daysAgo(2),
      ts: {
        submittedAt: daysAgo(25),
        endorsedAt: daysAgo(24),
        verifiedAt: daysAgo(23),
        fundedAt: daysAgo(12),
        fulfilledAt: daysAgo(1),
      },
    },
    {
      id: 'seed-need-closed-1',
      templeId: 'seed-temple-1',
      createdById: 'seed-t1-steward',
      type: 'FINANCIAL',
      category: 'UTILITIES',
      title: `${T} ค่าไฟฟ้าเดือนตุลาคม`,
      reason: R,
      target: baht(2900),
      status: 'CLOSED',
      deadline: daysAgo(30),
      ts: {
        submittedAt: daysAgo(60),
        endorsedAt: daysAgo(59),
        verifiedAt: daysAgo(58),
        fundedAt: daysAgo(45),
        fulfilledAt: daysAgo(42),
        closedAt: daysAgo(40),
      },
    },
    {
      id: 'seed-need-closed-2',
      templeId: 'seed-temple-1',
      createdById: 'seed-t1-steward',
      type: 'FINANCIAL',
      category: 'MEDICAL',
      title: `${T} ค่ายาพระอาพาธ (ส่งมอบแล้ว)`,
      reason: R,
      target: baht(1800),
      status: 'CLOSED',
      deadline: daysAgo(50),
      ts: {
        submittedAt: daysAgo(90),
        endorsedAt: daysAgo(89),
        verifiedAt: daysAgo(88),
        fundedAt: daysAgo(70),
        fulfilledAt: daysAgo(64),
        closedAt: daysAgo(62),
      },
    },
    {
      id: 'seed-need-closed-3',
      templeId: 'seed-temple-1',
      createdById: 'seed-t1-steward',
      type: 'MATERIAL',
      category: 'SUPPLIES',
      title: `${T} ผ้าอาบน้ำฝน 10 ผืน`,
      reason: R,
      target: baht(2200),
      status: 'CLOSED',
      deadline: daysAgo(80),
      ts: {
        submittedAt: daysAgo(120),
        endorsedAt: daysAgo(119),
        verifiedAt: daysAgo(118),
        fundedAt: daysAgo(100),
        fulfilledAt: daysAgo(88),
        closedAt: daysAgo(86),
      },
    },
    {
      id: 'seed-need-expired',
      templeId: 'seed-temple-2',
      createdById: 'seed-t2-steward',
      type: 'FINANCIAL',
      category: 'OTHER',
      title: `${T} ค่าอุปกรณ์เรียนพระเณร (หมดเวลา)`,
      reason: R,
      target: baht(6000),
      status: 'EXPIRED',
      deadline: daysAgo(3),
      ts: {
        submittedAt: daysAgo(40),
        endorsedAt: daysAgo(39),
        verifiedAt: daysAgo(38),
        expiredAt: daysAgo(3),
      },
    },
  ];
  for (const n of needs) {
    await prisma.need.create({
      data: {
        id: n.id,
        templeId: n.templeId,
        createdById: n.createdById,
        type: n.type,
        category: n.category,
        title: n.title,
        reason: n.reason,
        targetSatang: n.target,
        status: n.status,
        deadline: n.deadline,
        urgent: n.urgent ?? false,
        lastVerifierNote: n.note ?? null,
        receiverId: n.ts?.verifiedAt ? recv(n.templeId) : null,
        ...n.ts,
      },
    });
  }
  await doc('seed-doc-medical-1', 'MEDICAL_DOC', 'seed-t2-steward', {
    needId: 'seed-need-endorsed-medical',
  });
  await doc('seed-doc-evidence-1', 'NEED_EVIDENCE', 'seed-t1-steward', {
    needId: 'seed-need-open-electric',
  });
  await doc('seed-doc-evidence-2', 'NEED_EVIDENCE', 'seed-t1-steward', {
    needId: 'seed-need-endorsed',
  });

  // ---- slips + donations (records of direct transfers to the receiver) ---
  let slipN = 0;
  const give = async (
    needId: string,
    donorId: string,
    amount: number,
    at: Date,
    opts: {
      status?: 'CONFIRMED' | 'NEEDS_REVIEW';
      slipAmount?: number | null;
      issues?: string[];
      anonymous?: boolean;
    } = {},
  ) => {
    const need = needs.find((n) => n.id === needId)!;
    const id = `seed-slip-${++slipN}`;
    const d = await doc(`seed-doc-${id}`, 'SLIP', donorId, { needId });
    const status = opts.status ?? 'CONFIRMED';
    await prisma.slip.create({
      data: {
        id,
        needId,
        donorId,
        receiverId: recv(need.templeId),
        documentId: d.id,
        claimedSatang: amount,
        slipSatang: opts.slipAmount === undefined ? amount : opts.slipAmount,
        sha256: d.sha256,
        transRef: opts.slipAmount === null ? null : `SEEDREF${slipN}`,
        receiverOnSlip: `${T} บัญชีผู้รับ`,
        transferredAt: at,
        status,
        issues: opts.issues ?? [],
        anonymous: opts.anonymous ?? false,
        createdAt: at,
        reviewedAt: status === 'CONFIRMED' ? at : null,
      },
    });
    if (status === 'CONFIRMED')
      await prisma.donation.create({
        data: {
          needId,
          donorId,
          receiverId: recv(need.templeId),
          slipId: id,
          amountSatang: amount,
          confirmedBy: 'SYSTEM',
          anonymous: opts.anonymous ?? false,
          createdAt: at,
        },
      });
  };
  await give('seed-need-open-electric', 'seed-donor-1', baht(300), daysAgo(3));
  await give('seed-need-open-electric', 'seed-donor-2', baht(500), daysAgo(2), { anonymous: true });
  await give('seed-need-open-electric', 'seed-donor-3', baht(320), daysAgo(1));
  await give('seed-need-open-electric', 'seed-donor-1', baht(300), daysAgo(0.2), {
    status: 'NEEDS_REVIEW',
    slipAmount: baht(30),
    issues: ['AMOUNT_MISMATCH'],
  });
  await give('seed-need-open-medical', 'seed-donor-2', baht(1500), daysAgo(1));
  await give('seed-need-open-medical', 'seed-donor-3', baht(1290), daysAgo(1));
  await give('seed-need-open-medical', 'seed-donor-1', baht(1000), daysAgo(0.1), {
    status: 'NEEDS_REVIEW',
    slipAmount: null,
    issues: ['UNREADABLE'],
  });
  await give('seed-need-open-robes', 'seed-donor-1', baht(6000), daysAgo(4));
  await give('seed-need-open-robes', 'seed-donor-3', baht(500), daysAgo(0.3), {
    status: 'NEEDS_REVIEW',
    issues: ['WRONG_RECEIVER'],
  });
  await give('seed-need-open-soap', 'seed-donor-2', baht(540), daysAgo(2));
  await give('seed-need-open-roof', 'seed-donor-3', baht(1800), daysAgo(5));
  await give('seed-need-funded', 'seed-donor-1', baht(1000), daysAgo(25));
  await give('seed-need-funded', 'seed-donor-2', baht(1000), daysAgo(21));
  await give('seed-need-funded-overdue', 'seed-donor-3', baht(3000), daysAgo(34));
  await give('seed-need-funded-escalated', 'seed-donor-1', baht(2500), daysAgo(62));
  await give('seed-need-fulfilled', 'seed-donor-2', baht(2400), daysAgo(12));
  await give('seed-need-closed-1', 'seed-donor-1', baht(1000), daysAgo(50));
  await give('seed-need-closed-1', 'seed-donor-2', baht(1900), daysAgo(45));
  await give('seed-need-closed-2', 'seed-donor-1', baht(1800), daysAgo(70));
  await give('seed-need-closed-3', 'seed-donor-3', baht(2200), daysAgo(100));
  await give('seed-need-expired', 'seed-donor-2', baht(2000), daysAgo(20));

  // ---- proofs (append-only) ----------------------------------------------
  for (const [needId, uploader, at] of [
    ['seed-need-fulfilled', 'seed-t2-steward', daysAgo(1)],
    ['seed-need-closed-1', 'seed-t1-steward', daysAgo(42)],
    ['seed-need-closed-2', 'seed-t1-steward', daysAgo(64)],
    ['seed-need-closed-3', 'seed-t1-steward', daysAgo(88)],
  ] as const) {
    const r = await doc(`seed-doc-receipt-${needId}`, 'PROOF_RECEIPT', uploader, { needId });
    const p = await doc(`seed-doc-photo-${needId}`, 'PROOF_PHOTO', uploader, { needId });
    const need = needs.find((n) => n.id === needId)!;
    await prisma.proof.create({
      data: {
        needId,
        uploadedById: uploader,
        kind: 'RECEIPT',
        documentId: r.id,
        spentSatang: need.target,
        messageToDonors: 'อนุโมทนาบุญกับทุกท่าน',
        createdAt: at,
      },
    });
    await prisma.proof.create({
      data: {
        needId,
        uploadedById: uploader,
        kind: 'DELIVERY_PHOTO',
        documentId: p.id,
        createdAt: at,
      },
    });
  }

  // ---- decisions + audit history ------------------------------------------
  const checklistAll = {
    templeRegistered: true,
    creatorAuthorized: true,
    abbotEndorsed: true,
    amountMatchesEvidence: true,
    noPublicHealthData: true,
    receiverIsInstitution: true,
  };
  const audit: Prisma.AuditLogCreateManyInput[] = [];
  for (const n of needs) {
    const creator = n.createdById;
    const abbot = sangha.find((s) => s[1] === n.templeId && s[2] === 'ABBOT')![0];
    if (n.ts?.endorsedAt) {
      await prisma.needEndorsement.create({
        data: {
          needId: n.id,
          abbotId: abbot,
          decision: 'ENDORSE',
          statementVersion: 'v1-draft',
          createdAt: n.ts.endorsedAt,
        },
      });
      audit.push({
        actorKind: 'USER',
        actorId: abbot,
        actorRole: 'ABBOT',
        action: 'need.endorse',
        entityType: 'Need',
        entityId: n.id,
        before: { status: 'DRAFT' },
        after: { status: 'ENDORSED' },
        meta: { via: 'LINE' },
        createdAt: n.ts.endorsedAt,
      });
    }
    if (n.ts?.submittedAt)
      audit.push({
        actorKind: 'USER',
        actorId: creator,
        actorRole: n.createdById.includes('monk') ? 'MONK' : 'STEWARD',
        action: 'need.submit',
        entityType: 'Need',
        entityId: n.id,
        meta: { seed: true },
        createdAt: n.ts.submittedAt,
      });
    if (n.ts?.verifiedAt) {
      await prisma.verificationDecision.create({
        data: {
          targetType: 'NEED',
          targetId: n.id,
          verifierId: 'seed-verifier-a',
          decision: 'APPROVE',
          checklist: checklistAll,
          createdAt: n.ts.verifiedAt,
        },
      });
      audit.push({
        actorKind: 'VERIFIER',
        actorId: 'seed-verifier-a',
        actorRole: 'VERIFIER',
        action: 'need.approve',
        entityType: 'Need',
        entityId: n.id,
        before: { status: 'ENDORSED' },
        after: { status: 'OPEN' },
        meta: { checklist: '6/6' },
        createdAt: n.ts.verifiedAt,
      });
    }
    if (n.status === 'CHANGES_REQUESTED' || n.status === 'REJECTED') {
      const decision = n.status === 'REJECTED' ? 'REJECT' : 'REQUEST_CHANGES';
      await prisma.verificationDecision.create({
        data: {
          targetType: 'NEED',
          targetId: n.id,
          verifierId: 'seed-verifier-b',
          decision,
          note: n.note,
          checklist: { ...checklistAll, amountMatchesEvidence: false },
        },
      });
      audit.push({
        actorKind: 'VERIFIER',
        actorId: 'seed-verifier-b',
        actorRole: 'VERIFIER',
        action: decision === 'REJECT' ? 'need.reject' : 'need.request_changes',
        entityType: 'Need',
        entityId: n.id,
        before: { status: 'ENDORSED' },
        after: { status: n.status },
      });
    }
    if (n.ts?.fundedAt)
      audit.push({
        actorKind: 'SYSTEM',
        action: 'need.funded',
        entityType: 'Need',
        entityId: n.id,
        before: { status: 'OPEN' },
        after: { status: 'FUNDED' },
        createdAt: n.ts.fundedAt,
      });
    if (n.ts?.closedAt) {
      await prisma.verificationDecision.create({
        data: {
          targetType: 'PROOF',
          targetId: n.id,
          verifierId: 'seed-verifier-a',
          decision: 'APPROVE',
          createdAt: n.ts.closedAt,
        },
      });
      audit.push({
        actorKind: 'VERIFIER',
        actorId: 'seed-verifier-a',
        actorRole: 'VERIFIER',
        action: 'need.close',
        entityType: 'Need',
        entityId: n.id,
        before: { status: 'FULFILLED' },
        after: { status: 'CLOSED' },
        createdAt: n.ts.closedAt,
      });
    }
  }
  audit.push({
    actorKind: 'SYSTEM',
    action: 'temple.blocked_overdue_proof',
    entityType: 'Temple',
    entityId: 'seed-temple-3',
    meta: { reason: 'หลักฐานเกิน 30 วัน' },
    createdAt: daysAgo(4),
  });
  await prisma.auditLog.createMany({ data: audit });

  await prisma.needFollowUp.create({
    data: {
      needId: 'seed-need-funded-overdue',
      verifierId: 'seed-verifier-a',
      channel: 'PHONE',
      note: `${T} โทรแจ้งวัดแล้ว รอส่งใบเสร็จ`,
      createdAt: daysAgo(2),
    },
  });
  await prisma.report.create({
    data: {
      reporterId: 'seed-donor-3',
      targetType: 'NEED',
      targetId: 'seed-need-open-roof',
      reason: 'OTHER',
      detail: `${T} ขอให้ตรวจสอบใบเสนอราคา`,
    },
  });
  await prisma.templeFollow.create({ data: { userId: 'seed-donor-1', templeId: 'seed-temple-1' } });

  console.info(`seed: done (${needs.length} needs, ${slipN} slips, 4 temples, 1 foundation).`);
  console.info(
    `seed: admin login verifier-a@example.test / verifier-b@example.test, password "${DEV_ADMIN_PASSWORD}", TOTP secret ${DEV_TOTP_SECRET} (local only)`,
  );
}

/** ลานสนทนา and ห้องสนทนาสด, each only when its switch is on. */
async function pativedha() {
  const { BOARD_ENABLED, LIVE_ENABLED } = process.env;
  if (BOARD_ENABLED !== 'true' && LIVE_ENABLED !== 'true') return;
  const passwordHash = await bcrypt.hash(DEV_ADMIN_PASSWORD, 10);
  const admin = { passwordHash, totpSecret: DEV_TOTP_SECRET };
  if (BOARD_ENABLED === 'true') await seedBoard(prisma, admin);
  if (LIVE_ENABLED === 'true') await seedLive(prisma, admin);
}

main()
  .then(pativedha)
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
