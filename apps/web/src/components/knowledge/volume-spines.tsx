import Link from 'next/link';
import { knowledge as t } from '@/i18n/th-knowledge';
import type { Pitaka } from '@/lib/corpus';
import { PITAKA_VOLUMES } from '@/lib/corpus/fake';
import { cn } from '@/lib/cn';
import { thaiNum } from '@/lib/thai-num';

const PITAKAS: Pitaka[] = ['vinaya', 'sutta', 'abhidhamma'];
const SPINE: Record<Pitaka, string> = {
  vinaya: 'bg-brand-cream',
  sutta: 'bg-kasaya-warm',
  abhidhamma: 'bg-maroon-raised',
};

/**
 * The 45 volumes as book spines with a pitaka ruler under them (HoTraiHome "พระไตรปิฎก ๔๕ เล่ม", TipiVolMap
 * chart). Spines have one height: the corpus gives no text length, so heights mean nothing (MO-10-24).
 */
export function VolumeSpines({
  volumes,
  href,
}: {
  volumes: { n: number; title: string; pitaka: Pitaka }[];
  href: (n: number) => string;
}) {
  return (
    <div className="flex flex-col gap-3">
      <ol
        data-testid="spines"
        className="flex h-[120px] items-end gap-px px-[2px] md:h-[168px] md:gap-[5px]"
      >
        {volumes.map((v) => (
          <li key={v.n} className="h-full flex-1">
            <Link
              href={href(v.n)}
              aria-label={`${t.vol(thaiNum(v.n))} ${v.title}`}
              className={cn(
                'flex h-full items-end justify-center rounded-t-[3px] rounded-b-[1px] pb-2 text-[13px] font-bold leading-none text-ink no-underline transition-transform hover:-translate-y-1.5 motion-reduce:transition-none md:rounded-t-[4px]',
                SPINE[v.pitaka],
                v.n % 2 ? 'h-[96%]' : 'h-full',
                v.pitaka !== 'vinaya' && 'text-surface hover:text-surface',
              )}
            >
              <span className="hidden md:inline">
                {v.n === 1 || v.n === 9 || v.n === 34 || v.n % 5 === 0 ? thaiNum(v.n) : ''}
              </span>
            </Link>
          </li>
        ))}
      </ol>
      {/* Brackets under the spines, one per pitaka, as wide as its volumes (HoTraiHome: name 15/700 + range 14). */}
      <div aria-hidden="true" className="flex gap-1 px-[2px] md:gap-[5px]">
        {PITAKAS.map((p) => {
          const [a, b] = PITAKA_VOLUMES[p];
          return (
            <div
              key={p}
              style={{ flexGrow: b - a + 1 }}
              className="flex min-w-0 basis-0 flex-col items-center gap-1 text-center"
            >
              <span className="h-2 w-full rounded-b-[6px] border-x-[1.5px] border-b-[1.5px] border-ink-muted/60" />
              <b className="text-[13px] leading-tight text-ink md:text-[15px]">
                {t.pitaka[p].name}
              </b>
              <span className="text-[13px] leading-tight text-ink-muted md:text-[14px]">
                {t.vols(thaiNum(a), thaiNum(b))}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
