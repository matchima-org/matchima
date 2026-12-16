import type { ProofThumb } from '@matchima/shared';

type ProofRow = {
  kind: string;
  createdAt: Date;
  document: { key: string; bucket: string; mimeType: string } | null;
};

/**
 * Small proof pictures beside a closed Need (UI-Web-Temple, UI-M-MyGiving): the latest receipt and the latest
 * delivery photo. Proofs are append-only, so the latest row is the corrected one. Only images in the public bucket
 * are returned; a PDF receipt or a private document never becomes a thumbnail (C6).
 */
export function proofThumbs(proofs: ProofRow[], url: (key: string) => string): ProofThumb[] {
  const latest = [...proofs].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return (['RECEIPT', 'DELIVERY_PHOTO'] as const).flatMap((kind) => {
    const doc = latest.find(
      (p) =>
        p.kind === kind &&
        p.document?.bucket === 'PUBLIC' &&
        p.document.mimeType.startsWith('image/'),
    )?.document;
    return doc ? [{ kind, url: url(doc.key) }] : [];
  });
}
