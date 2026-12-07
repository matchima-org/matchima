import { NEED_CATEGORIES, NEED_SORTS, type NeedCategory } from '@sahadhammika/shared';

/** URL ⇄ filter state for /needs. Kept in the URL so lists are shareable and work without JavaScript. */
export interface NeedFilters {
  q?: string;
  category: NeedCategory[];
  province?: string;
  taxDeductible: boolean;
  closingSoon: boolean;
  sort: (typeof NEED_SORTS)[number];
  page: number;
}

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export function parseFilters(sp: SP): NeedFilters {
  // `category` may come as repeated checkboxes (?category=A&category=B) or comma-joined (?category=A,B).
  const rawCats = Array.isArray(sp.category) ? sp.category.join(',') : (sp.category ?? '');
  const cats = rawCats
    .split(',')
    .filter((c): c is NeedCategory => (NEED_CATEGORIES as readonly string[]).includes(c));
  const sort = one(sp.sort);
  const page = Number(one(sp.page) ?? 1);
  return {
    q: one(sp.q)?.trim().slice(0, 100) || undefined,
    category: cats,
    province: one(sp.province)?.slice(0, 80) || undefined,
    taxDeductible: one(sp.tax) === '1',
    closingSoon: one(sp.soon) === '1',
    sort: (NEED_SORTS as readonly string[]).includes(sort ?? '')
      ? (sort as NeedFilters['sort'])
      : 'deadline',
    page: Number.isInteger(page) && page > 0 && page < 1000 ? page : 1,
  };
}

/** Query string for the web URL. */
export function filtersToSearch(f: Partial<NeedFilters>): string {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  if (f.category?.length) p.set('category', f.category.join(','));
  if (f.province) p.set('province', f.province);
  if (f.taxDeductible) p.set('tax', '1');
  if (f.closingSoon) p.set('soon', '1');
  if (f.sort && f.sort !== 'deadline') p.set('sort', f.sort);
  if (f.page && f.page > 1) p.set('page', String(f.page));
  const s = p.toString();
  return s ? `?${s}` : '';
}

/** Query string for the api (/v1/needs). */
export function filtersToApi(f: NeedFilters, pageSize: number): string {
  const p = new URLSearchParams({ page: String(f.page), pageSize: String(pageSize), sort: f.sort });
  if (f.q) p.set('q', f.q);
  if (f.category.length) p.set('category', f.category.join(','));
  if (f.province) p.set('province', f.province);
  if (f.taxDeductible) p.set('taxDeductible', 'true');
  if (f.closingSoon) p.set('closingSoon', 'true');
  return p.toString();
}
