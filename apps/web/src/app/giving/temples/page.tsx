import { TEMPLE_KIND_LABEL, type TempleKind } from '@matchima/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { GivingNav } from '@/components/giving/giving-nav';
import { Shell } from '@/components/site/shell';
import { Badge } from '@/components/ui/badge';
import { IconSearch } from '@/components/ui/icons';
import { th } from '@/i18n/th';
import { api } from '@/lib/api';

export const metadata: Metadata = { title: th.temple.listTitle };
export const dynamic = 'force-dynamic';

type Row = {
  id: string;
  name: string;
  kind: TempleKind;
  province: string;
  district: string;
  verifiedAt: string | null;
  openNeeds: number;
};

/** "วัดในเครือข่าย" — no hi-fi screen exists; built from Design System parts (logged in DECISIONS_PENDING P5-6). */
export default async function TemplesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const rows = await api<Row[]>(`/temples${q ? `?q=${encodeURIComponent(q.slice(0, 80))}` : ''}`);
  return (
    <Shell sub={<GivingNav />}>
      <div className="mx-auto flex max-w-content flex-col gap-5 px-4 pb-[72px] pt-4 sm:max-w-tablet lg:max-w-content lg:px-6 lg:pt-10">
        <div className="flex flex-col gap-[6px]">
          <h1 className="text-[24px] lg:text-[36px]">{th.temple.listTitle}</h1>
          <span className="text-ink-muted">{th.temple.listSub}</span>
        </div>
        <form
          action="/giving/temples"
          role="search"
          className="flex min-h-[50px] items-center gap-[10px] rounded-[12px] border border-border bg-surface px-[14px]"
        >
          <IconSearch className="text-ink-muted" />
          <input
            type="search"
            name="q"
            defaultValue={q}
            aria-label="ค้นหา"
            placeholder="ชื่อวัด หรือจังหวัด"
            className="min-h-touch flex-grow bg-transparent text-[16px] outline-none"
          />
        </form>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((r) => (
            <li key={r.id}>
              <Link
                href={`/giving/temples/${r.id}`}
                className="flex h-full flex-col gap-2 rounded-lg border border-line bg-surface p-4 text-ink no-underline hover:text-ink"
              >
                <b className="text-[17px]">{r.name}</b>
                <span className="text-[14px] text-ink-muted">
                  {TEMPLE_KIND_LABEL[r.kind]} · {r.district} {r.province}
                </span>
                <span className="flex flex-wrap gap-2">
                  <Badge tone="verified">ผ่านการตรวจ</Badge>
                  <Badge tone={r.openNeeds ? 'open' : 'neutral'}>
                    {th.temple.openCount(r.openNeeds)}
                  </Badge>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Shell>
  );
}
