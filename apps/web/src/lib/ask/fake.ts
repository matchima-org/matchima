import { assertContentFakeAllowed } from '@matchima/shared';
import { FakeCorpusConnector } from '../corpus/fake';
import type { AskProvider, ProviderResult } from './types';

/**
 * Stand-in AI. Answers only questions containing "ตัวอย่าง", from the fake corpus, with a citation; everything
 * else gets "no evidence". The answer says plainly that it is sample text. No network, no keys. Refuses in production unless SITE_MODE=preview (sample content only).
 */
export const FAKE_ANSWER = '[คำตอบตัวอย่างจากตัวเชื่อมจำลอง ไม่ใช่คำอธิบายหลักธรรม]';

export class FakeAskProvider implements AskProvider {
  readonly name = 'fake';
  constructor(private readonly corpus = new FakeCorpusConnector()) {}

  async answer(question: string): Promise<ProviderResult> {
    assertContentFakeAllowed('FakeAskProvider');
    if (!question.includes('ตัวอย่าง')) return { kind: 'no_evidence' };
    const r = await this.corpus.read('sutta/s1/s1-1');
    if (!r.ok) return { kind: 'no_evidence' };
    const d = r.value;
    return {
      kind: 'answer',
      text: FAKE_ANSWER,
      citations: [
        {
          title: d.title,
          volume: d.volume,
          para: d.paragraphs[0]!.n,
          edition: d.source.edition.name,
          corpus: 'arnon.online',
          path: 'sutta/s1/s1-1',
          quote: d.paragraphs[0]!.text,
        },
      ],
    };
  }
}
