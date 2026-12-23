import type { DocumentBucket, DocumentPurpose, DocumentSensitivity } from '@matchima/shared';
import type { SniffedType } from './file-sniff';

/**
 * The server decides bucket and sensitivity from the purpose — never the client (C6).
 * Identity, health and financial documents always go to the PRIVATE bucket (also enforced by a DB CHECK).
 */
export const PURPOSE_RULES: Record<
  DocumentPurpose,
  { sensitivity: DocumentSensitivity; bucket: DocumentBucket; types: SniffedType[] }
> = {
  NEED_PHOTO: {
    sensitivity: 'NORMAL',
    bucket: 'PUBLIC',
    types: ['image/jpeg', 'image/png', 'image/webp'],
  },
  NEED_EVIDENCE: {
    sensitivity: 'NORMAL',
    bucket: 'PUBLIC',
    types: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
  },
  TEMPLE_PHOTO: {
    sensitivity: 'NORMAL',
    bucket: 'PUBLIC',
    types: ['image/jpeg', 'image/png', 'image/webp'],
  },
  PROOF_RECEIPT: {
    sensitivity: 'NORMAL',
    bucket: 'PUBLIC',
    types: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
  },
  PROOF_PHOTO: {
    sensitivity: 'NORMAL',
    bucket: 'PUBLIC',
    types: ['image/jpeg', 'image/png', 'image/webp'],
  },
  MEDICAL_DOC: {
    sensitivity: 'HEALTH',
    bucket: 'PRIVATE',
    types: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
  },
  ORDINATION_CERT: {
    sensitivity: 'IDENTITY',
    bucket: 'PRIVATE',
    types: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
  },
  SELFIE_WITH_CERT: {
    sensitivity: 'IDENTITY',
    bucket: 'PRIVATE',
    types: ['image/jpeg', 'image/png', 'image/webp'],
  },
  APPOINTMENT_LETTER: {
    sensitivity: 'IDENTITY',
    bucket: 'PRIVATE',
    types: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
  },
  PASSBOOK: {
    sensitivity: 'FINANCIAL',
    bucket: 'PRIVATE',
    types: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
  },
  SLIP: {
    sensitivity: 'FINANCIAL',
    bucket: 'PRIVATE',
    types: ['image/jpeg', 'image/png', 'image/webp'],
  },
  // ลานสนทนา: nothing personal by nature, but shown only after a check, so never in the public bucket.
  BOARD_IMAGE: {
    sensitivity: 'NORMAL',
    bucket: 'PRIVATE',
    types: ['image/jpeg', 'image/png', 'image/webp'],
  },
  BOARD_AUDIO: {
    sensitivity: 'NORMAL',
    bucket: 'PRIVATE',
    types: ['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav'],
  },
};

/** Files of ลานสนทนา go through the board module only (its switch, limits and checks). */
export const isBoardPurpose = (p: DocumentPurpose) => p === 'BOARD_IMAGE' || p === 'BOARD_AUDIO';

export const wrongTypeMessage = (p: DocumentPurpose) =>
  p === 'BOARD_AUDIO'
    ? 'รองรับเฉพาะไฟล์เสียง (MP3, M4A, WAV, OGG, WEBM)'
    : p === 'BOARD_IMAGE'
      ? 'รองรับเฉพาะไฟล์รูป (JPG, PNG, WEBP)'
      : 'รองรับเฉพาะไฟล์รูป (JPG, PNG, WEBP) หรือ PDF';
