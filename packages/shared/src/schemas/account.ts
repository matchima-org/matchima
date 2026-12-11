import { z } from 'zod';

/** Version of the sign-up consent texts (MC-Signup). The texts wait for the lawyer; bump when they change. */
export const CONSENT_VERSION = 'v0-draft-2026-12';
export const CONSENT_KINDS = ['TERMS', 'PRIVACY', 'AGE'] as const;

export const ConsentInput = z.object({
  version: z.literal(CONSENT_VERSION),
  accepted: z.array(z.enum(CONSENT_KINDS)).length(CONSENT_KINDS.length),
});
export type ConsentInput = z.infer<typeof ConsentInput>;

export const AccountUpdateInput = z
  .object({
    displayName: z.string().trim().min(1).max(60).optional(),
    notifyLessons: z.boolean().optional(),
    notifyGivingReports: z.boolean().optional(),
    notifyNews: z.boolean().optional(),
    onboarded: z.literal(true).optional(),
  })
  .strict();
export type AccountUpdateInput = z.infer<typeof AccountUpdateInput>;

/** Requests the person sends from /me/account. They are queued for the team; nothing is deleted here. */
export const DataRequestInput = z.object({ kind: z.enum(['EXPORT', 'DELETE']) }).strict();
export type DataRequestInput = z.infer<typeof DataRequestInput>;

export interface AccountView {
  displayName: string;
  lineLinked: boolean;
  createdAt: string;
  locale: string;
  onboarded: boolean;
  notify: { lessons: boolean; givingReports: boolean; news: boolean };
  roles: string[];
  roleIntent: string | null;
  consents: { kind: string; version: string; acceptedAt: string }[];
  requests: { id: string; kind: 'EXPORT' | 'DELETE'; status: string; createdAt: string }[];
}

/** /admin/members (work order step 7). */
export interface AdminMemberRequestRow {
  id: string;
  userId: string;
  displayName: string;
  kind: 'EXPORT' | 'DELETE';
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt: string;
  completedAt: string | null;
}

export interface AdminMemberView {
  id: string;
  displayName: string;
  status: string;
  lineLinked: boolean;
  createdAt: string;
  roles: string[];
  notify: { lessons: boolean; givingReports: boolean; news: boolean };
  consents: { kind: string; version: string; acceptedAt: string }[];
  requests: {
    id: string;
    kind: 'EXPORT' | 'DELETE';
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    createdAt: string;
  }[];
}
