import { z } from 'zod';

export const Id = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9_-]+$/i, 'invalid id');
export const Satang = z.number().int().safe();
export const PositiveSatang = Satang.positive();
/** Upper bound per Need/donation: 10,000,000 baht. Guards against typos and overflow. */
export const MAX_SATANG = 10_000_000 * 100;
export const PageQuery = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(12),
});
export const ThaiText = (max: number) => z.string().trim().min(1).max(max);
export const IsoDate = z.iso.datetime({ offset: true }).or(z.iso.date());
export const BoolQuery = z
  .enum(['true', 'false', '1', '0'])
  .transform((v) => v === 'true' || v === '1');

export type PageQuery = z.infer<typeof PageQuery>;
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
