import type { DocumentBucket, DocumentPurpose, DocumentSensitivity } from '@sahadhammika/shared';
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
};
