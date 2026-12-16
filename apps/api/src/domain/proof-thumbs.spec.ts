import { proofThumbs } from './proof-thumbs';

const row = (kind: string, key: string, day: number, over: Record<string, string> = {}) => ({
  kind,
  createdAt: new Date(Date.UTC(2026, 0, day)),
  document: { key, bucket: 'PUBLIC', mimeType: 'image/jpeg', ...over },
});
const url = (k: string) => `https://cdn.test/${k}`;

describe('proofThumbs', () => {
  it('returns the latest receipt then the latest delivery photo', () => {
    expect(
      proofThumbs(
        [row('DELIVERY_PHOTO', 'd1', 1), row('RECEIPT', 'r1', 1), row('RECEIPT', 'r2', 2)],
        url,
      ),
    ).toEqual([
      { kind: 'RECEIPT', url: 'https://cdn.test/r2' },
      { kind: 'DELIVERY_PHOTO', url: 'https://cdn.test/d1' },
    ]);
  });

  it('never exposes a private document or a PDF (C6)', () => {
    expect(
      proofThumbs(
        [
          row('RECEIPT', 'private', 1, { bucket: 'PRIVATE' }),
          row('DELIVERY_PHOTO', 'pdf', 1, { mimeType: 'application/pdf' }),
          { kind: 'REPORT', createdAt: new Date(), document: null },
        ],
        url,
      ),
    ).toEqual([]);
  });
});
