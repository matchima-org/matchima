import { describe, expect, it } from 'vitest';
import {
  CreateNeedBody,
  NeedDecisionBody,
  NeedListQuery,
  isInstitutionalAccountName,
  ReceiverAccountInput,
  IdentitySubmitBody,
  RegisterTempleBody,
  ReceiverChangeBody,
  GiveIntentBody,
  SlipUploadFields,
} from './index';
import { needStatusBadge, NEED_STATUSES, DEFAULT_POLICY } from './index';

const allTrue = {
  templeRegistered: true,
  creatorAuthorized: true,
  abbotEndorsed: true,
  amountMatchesEvidence: true,
  noPublicHealthData: true,
  receiverIsInstitution: true,
};

describe('C2 receiver account name', () => {
  it.each(['วัดป่าสันติธรรม', 'บัญชีวัดหนองบัว', 'มูลนิธิเพื่อพระสงฆ์อาพาธ', 'สำนักสงฆ์ถ้ำเขา', 'ที่พักสงฆ์บ้านนา'])(
    'accepts institutional name %s',
    (n) => expect(isInstitutionalAccountName(n)).toBe(true),
  );
  it.each(['นายสมชาย ใจดี', 'นางสาวสมหญิง', 'พระมหาสมชาย', 'สามเณรเอ', 'Mr John', 'สมชาย ใจดี', ''])(
    'rejects personal name %s',
    (n) => expect(isInstitutionalAccountName(n)).toBe(false),
  );
  it('rejects phone PromptPay (personal) and accepts 13-digit tax id', () => {
    const base = { bankCode: 'KTB', accountName: 'วัดป่า', accountNumber: '1234567890' };
    expect(ReceiverAccountInput.safeParse({ ...base, promptPayTaxId: '0812345678' }).success).toBe(
      false,
    );
    expect(
      ReceiverAccountInput.safeParse({ ...base, promptPayTaxId: '0994000123456' }).success,
    ).toBe(true);
    expect(ReceiverAccountInput.safeParse({ ...base, accountName: 'นายเอ' }).success).toBe(false);
  });
});

describe('Need schemas', () => {
  const base = {
    templeId: 't1',
    type: 'FINANCIAL',
    category: 'UTILITIES',
    title: 'ค่าไฟฟ้าเดือนพฤศจิกายน',
    reason: 'ข้อเท็จจริง',
    targetSatang: 320000,
    deadline: '2026-12-31',
  };
  it('accepts a financial need and defaults arrays', () => {
    const r = CreateNeedBody.parse(base);
    expect(r.medicalDocumentIds).toEqual([]);
    expect(r.urgent).toBe(false);
  });
  it('SERVICE needs take no money', () => {
    expect(CreateNeedBody.safeParse({ ...base, type: 'SERVICE' }).success).toBe(false);
    expect(CreateNeedBody.safeParse({ ...base, type: 'SERVICE', targetSatang: 0 }).success).toBe(
      true,
    );
  });
  it('rejects float money and zero targets for money needs', () => {
    expect(CreateNeedBody.safeParse({ ...base, targetSatang: 10.5 }).success).toBe(false);
    expect(CreateNeedBody.safeParse({ ...base, targetSatang: 0 }).success).toBe(false);
  });
  it('approval requires the full 6-item checklist; reject needs a note', () => {
    expect(NeedDecisionBody.safeParse({ decision: 'APPROVE', checklist: allTrue }).success).toBe(
      true,
    );
    expect(
      NeedDecisionBody.safeParse({
        decision: 'APPROVE',
        checklist: { ...allTrue, noPublicHealthData: false },
      }).success,
    ).toBe(false);
    expect(NeedDecisionBody.safeParse({ decision: 'REJECT', checklist: allTrue }).success).toBe(
      false,
    );
    expect(
      NeedDecisionBody.safeParse({ decision: 'REJECT', checklist: allTrue, note: 'x' }).success,
    ).toBe(true);
  });
  it('list query coerces and defaults', () => {
    const q = NeedListQuery.parse({ page: '2', taxDeductible: 'true' });
    expect(q).toMatchObject({ page: 2, pageSize: 12, taxDeductible: true, sort: 'deadline' });
  });
});

describe('Identity & temple', () => {
  const id = { templeId: 't1', formerName: 'สมชาย', selfieDocumentId: 'd2', consent: true };
  it('monk needs chaya + ordination cert; steward needs appointment letter (C3)', () => {
    expect(IdentitySubmitBody.safeParse({ ...id, position: 'MONK' }).success).toBe(false);
    expect(
      IdentitySubmitBody.safeParse({
        ...id,
        position: 'MONK',
        chaya: 'ปัญญาวโร',
        ordinationDocumentId: 'd1',
      }).success,
    ).toBe(true);
    expect(IdentitySubmitBody.safeParse({ ...id, position: 'STEWARD' }).success).toBe(false);
    expect(
      IdentitySubmitBody.safeParse({ ...id, position: 'STEWARD', appointmentDocumentId: 'd3' })
        .success,
    ).toBe(true);
    expect(
      IdentitySubmitBody.safeParse({
        ...id,
        consent: false,
        position: 'NOVICE',
        ordinationDocumentId: 'd',
      }).success,
    ).toBe(false);
  });
  it('temple registration enforces C2/C3', () => {
    const t = {
      kind: 'WAT',
      name: 'วัดป่า',
      province: 'น่าน',
      district: 'เมือง',
      position: 'STEWARD',
      receiver: { bankCode: 'KTB', accountName: 'วัดป่า', accountNumber: '1234567890' },
      eDonationEnrolled: false,
      passbookDocumentId: 'p1',
    };
    expect(RegisterTempleBody.safeParse(t).success).toBe(false);
    expect(RegisterTempleBody.safeParse({ ...t, appointmentDocumentId: 'a1' }).success).toBe(true);
    expect(
      RegisterTempleBody.safeParse({ ...t, position: 'ABBOT', eDonationEnrolled: true }).success,
    ).toBe(false);
    expect(
      RegisterTempleBody.safeParse({
        ...t,
        position: 'ABBOT',
        receiver: { ...t.receiver, accountName: 'นายเอ' },
      }).success,
    ).toBe(false);
  });
  it('receiver change requires foundation id or temple account + passbook', () => {
    expect(ReceiverChangeBody.safeParse({ receiverType: 'FOUNDATION', reason: 'x' }).success).toBe(
      false,
    );
    expect(
      ReceiverChangeBody.safeParse({ receiverType: 'FOUNDATION', foundationId: 'f1', reason: 'x' })
        .success,
    ).toBe(true);
    expect(ReceiverChangeBody.safeParse({ receiverType: 'TEMPLE', reason: 'x' }).success).toBe(
      false,
    );
  });
});

describe('donations', () => {
  it('amounts are positive integer satang', () => {
    expect(GiveIntentBody.safeParse({ amountSatang: 30000 }).success).toBe(true);
    expect(GiveIntentBody.safeParse({ amountSatang: -1 }).success).toBe(false);
    expect(GiveIntentBody.safeParse({ amountSatang: 1.2 }).success).toBe(false);
    expect(SlipUploadFields.parse({ amountSatang: '30000' })).toEqual({
      amountSatang: 30000,
      anonymous: false,
    });
  });
});

describe('labels & policy', () => {
  it('every status has a badge; green only for CLOSED', () => {
    for (const s of NEED_STATUSES) {
      const b = needStatusBadge(s);
      expect(b.label.length).toBeGreaterThan(0);
      expect(b.label.length).toBeLessThanOrEqual(24);
      if (b.tone === 'verified') expect(s).toBe('CLOSED');
    }
    expect(needStatusBadge('FUNDED', { proofOverdue: true }).tone).toBe('overdue');
  });
  it('defaults follow PRD proposals and C5', () => {
    expect(DEFAULT_POLICY.platformFeeBps).toBe(0);
    expect(DEFAULT_POLICY.templeFundEnabled).toBe(false);
    expect(DEFAULT_POLICY.proofDueDays).toBe(30);
    expect(DEFAULT_POLICY.proofEscalationDays).toBe(60);
  });
});

describe('NeedListQuery', () => {
  it('parses comma-separated categories and rejects unknown ones', () => {
    expect(NeedListQuery.parse({ category: 'MEDICAL,UTILITIES' }).category).toEqual([
      'MEDICAL',
      'UTILITIES',
    ]);
    expect(NeedListQuery.parse({}).category).toBeUndefined();
    expect(NeedListQuery.safeParse({ category: 'MEDICAL,NOPE' }).success).toBe(false);
  });
});
