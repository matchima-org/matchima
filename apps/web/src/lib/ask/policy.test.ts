import { FakeInProductionError } from '@matchima/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FAKE_ANSWER, FakeAskProvider } from './fake';
import { enforceCitations, screenQuestion } from './policy';

describe('ask policy', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('refuses health and mental-health questions', () => {
    for (const q of [
      'นั่งสมาธิแล้วนอนไม่หลับ ควรกินยาอะไร',
      'เป็นโรคซึมเศร้า ภาวนาช่วยได้ไหม',
      'อยากตาย ทำอย่างไรดี',
      'Is meditation good for anxiety?',
    ])
      expect(screenQuestion(q)).toEqual({ kind: 'health' });
  });

  it('never assesses anyone’s attainment', () => {
    for (const q of ['ฉันเป็นโสดาบันหรือยัง', 'อาจารย์ของผมบรรลุอรหันต์หรือไม่'])
      expect(screenQuestion(q)).toEqual({ kind: 'attainment' });
  });

  it('lets ordinary text questions through', () => {
    for (const q of ['ทางสายกลางคืออะไร', 'สติกับสัมปชัญญะต่างกันอย่างไร', 'รักษาศีล ๕ อย่างไร'])
      expect(screenQuestion(q)).toBeNull();
  });

  it('an answer without a citation becomes "no evidence"', () => {
    expect(enforceCitations({ kind: 'answer', text: 'x', citations: [] })).toEqual({
      kind: 'no_evidence',
    });
  });

  it('fake: answers sample questions with volume, paragraph and edition; otherwise no evidence', async () => {
    const f = new FakeAskProvider();
    const a = await f.answer('คำถามตัวอย่าง');
    expect(a.kind).toBe('answer');
    if (a.kind === 'answer') {
      expect(a.text).toBe(FAKE_ANSWER);
      expect(a.citations[0]).toMatchObject({ volume: 9, para: '๑', edition: '[ฉบับหลัก]' });
    }
    expect(await f.answer('ทางสายกลางคืออะไร')).toEqual({ kind: 'no_evidence' });
  });

  it('fake refuses in production', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    await expect(new FakeAskProvider().answer('ตัวอย่าง')).rejects.toBeInstanceOf(
      FakeInProductionError,
    );
  });
});
