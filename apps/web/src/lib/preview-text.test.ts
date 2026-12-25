import { describe, expect, it } from 'vitest';
import { preview } from '@/i18n/th-preview';
import { makeConnector, sampleCorpus } from '@/lib/corpus/select';
import { previewText } from './preview-text';

/** PO 2026-12-25 (MO-14-1): the preview notice follows the corpus the site really reads. */
describe('previewText', () => {
  it('sample corpus: the first wording, on the banner and on the closed page', () => {
    for (const env of [{}, { CORPUS_PROVIDER: '' }, { CORPUS_PROVIDER: 'fake' }])
      expect(previewText(env)).toEqual({ banner: preview.banner, closedBody: preview.closed.body });
    expect(preview.banner).toContain('เนื้อหาในเว็บนี้เป็นข้อมูลตัวอย่าง');
    expect(preview.closed.body).toContain('อ่านข้อมูลตัวอย่างเท่านั้น');
  });

  it('real corpus: neither text calls the whole site sample data', () => {
    const real = previewText({
      CORPUS_PROVIDER: 'arnon',
      KNOWLEDGE_API_URL: 'https://corpus.example',
    });
    expect(real).toEqual({
      banner:
        'ฉบับทดลองแสดงผล · ตัวบทพระไตรปิฎกเป็นของจริง ส่วนอื่นยังเป็นข้อมูลตัวอย่าง · ยังไม่เปิดเข้าสู่ระบบและร่วมบุญ',
      closedBody: 'ฉบับนี้เปิดให้ดูหน้าตาและอ่านเท่านั้น ยังไม่เปิดเข้าสู่ระบบ บันทึกข้อมูล หรือรับร่วมบุญ',
    });
    expect(real.banner).not.toContain('เนื้อหาในเว็บนี้');
    expect(real.closedBody).not.toContain('ตัวอย่าง');
  });

  it('follows the same rule as the connector the pages read from', () => {
    const real = { CORPUS_PROVIDER: 'arnon', KNOWLEDGE_API_URL: 'https://corpus.example' };
    expect(sampleCorpus(real)).toBe(false);
    expect(makeConnector(real).name).not.toBe('fake');
    for (const env of [{}, { CORPUS_PROVIDER: 'fake' }, { CORPUS_PROVIDER: 'other' }]) {
      expect(sampleCorpus(env)).toBe(true);
      expect(makeConnector(env).name).toBe('fake');
    }
  });
});
