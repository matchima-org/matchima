import { z } from 'zod';
import { Id } from './common';

export const LiffLoginBody = z.object({ idToken: z.string().min(10).max(4096) });
export const DevLoginBody = z.object({ userId: Id });
export const RefreshBody = z.object({ refreshToken: z.string().min(20).max(512) });
export const AdminLoginBody = z.object({
  email: z.email().max(200),
  password: z.string().min(8).max(200),
  totp: z.string().regex(/^\d{6}$/, 'รหัส 6 หลัก'),
});
export type LiffLoginBody = z.infer<typeof LiffLoginBody>;
export type AdminLoginBody = z.infer<typeof AdminLoginBody>;

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}
export interface SessionUser {
  id: string;
  displayName: string;
  roles: { role: string; templeId: string | null }[];
  identityVerified: boolean;
}
