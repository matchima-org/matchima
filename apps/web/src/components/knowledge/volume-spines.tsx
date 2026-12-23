import Link from 'next/link';
import { knowledge as t } from '@/i18n/th-knowledge';
import type { Pitaka } from '@/lib/corpus';
import { PITAKA_VOLUMES } from '@/lib/corpus/fake';
import { cn } from '@/lib/cn';
import { thaiNum } from '@/lib/thai-num';

const PITAKAS: Pitaka[] = ['vinaya', 'sutta', 'abhidhamma'];
type Item = { n: number; title: string; pitaka: Pitaka };

/** The board's three browns; #713D0E has no token, so it is kasaya-deep under a 30% maroon-deep veil. */
const SPINE: Record<Pitaka, string> = {
  vinaya: 'bg-brand-cream text-ink hover:text-ink',
  sutta: 'bg-kasaya-warm text-surface hover:text-surface',
  abhidhamma:
    'bg-kasaya-deep bg-gradient-to-b from-maroon-deep/30 to-maroon-deep/30 text-surface hover:text-surface',
};
/** Three heights in turn, as drawn (162 · 156 · 168px, 114 · 108 · 120px on a phone): decoration, not text length. */
const HEIGHT = ['h-[120px] md:h-[168px]', 'h-[114px] md:h-[162px]', 'h-[108px] md:h-[156px]'];

/**
 * The 45 volumes as book spines standing on a shelf, with a pitaka ruler under it (HoTraiHome "พระไตรปิฎก ๔๕ เล่ม",
 * HoTraiHomeM). The corpus gives no text length, so the heights only repeat the drawing's pattern (MO-10-24).
 */
export function VolumeSpines({ volumes, href }: { volumes: Item[]; href: (n: number) => string }) {
  return (
    <div className="flex flex-col">
      <ol data-testid="spines" className="flex items-end gap-px px-[2px] md:gap-[5px]">
        {volumes.map((v) => (
          <li key={v.n} className="min-w-0 flex-1">
            <Link
              href={href(v.n)}
              aria-label={`${t.vol(thaiNum(v.n))} ${v.title}`}
              className={cn(
                'flex items-end justify-center rounded-b-[1px] rounded-t-[4px] pb-2 text-[13px] font-bold leading-none no-underline transition-transform hover:-translate-y-1.5 motion-reduce:transition-none',
                HEIGHT[v.n % 3],
                SPINE[v.pitaka],
              )}
            >
              <span className="hidden md:inline">
                {v.n === 1 || v.n === 9 || v.n === 34 || v.n % 5 === 0 ? thaiNum(v.n) : ''}
              </span>
            </Link>
          </li>
        ))}
      </ol>
      <span aria-hidden="true" className="h-[6px] rounded-[3px] bg-kasaya-deep" />
      {/* Brackets under the shelf, one per pitaka, as wide as its volumes: short names on a phone. */}
      <div aria-hidden="true" className="mt-[10px] flex gap-[2px] md:gap-[5px]">
        {PITAKAS.map((p) => {
          const [a, b] = PITAKA_VOLUMES[p];
          return (
            <div
              key={p}
              style={{ flexGrow: b - a + 1 }}
              className="flex min-w-0 basis-0 flex-col gap-1 text-center"
            >
              <span className="h-2 rounded-b-[6px] border-[1.5px] border-t-0 border-border" />
              <span className="truncate text-[13px] leading-[1.6] md:hidden">
                {t.rulerShort[p]}
              </span>
              <b className="hidden truncate text-[15px] leading-[1.45] md:inline">
                {t.pitaka[p].name}
              </b>
              <span className="text-[13px] leading-[1.6] text-ink-muted md:text-[14px]">
                <span className="hidden md:inline">{t.vols(thaiNum(a), thaiNum(b))}</span>
                <span className="md:hidden">{`${thaiNum(a)}–${thaiNum(b)}`}</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const BAR: Record<Pitaka, string> = {
  vinaya: 'bg-kasaya/[.85]',
  sutta: 'bg-kasaya/[.45]',
  abhidhamma: 'bg-maroon-photo/[.55]',
};

/**
 * The volume map's chart (TipiVolMap): one 90px row of bars and a colour key. The drawing's heights mean text length;
 * until the corpus gives lengths every bar has the same height and the key does not explain heights (MO-10-24).
 */
export function VolumeChart({ volumes, href }: { volumes: Item[]; href: (n: number) => string }) {
  return (
    <div className="flex flex-col gap-[10px] rounded-[20px] border border-line bg-surface p-5">
      <ol data-testid="spines" className="flex h-[90px] items-end gap-[3px]">
        {volumes.map((v) => (
          <li key={v.n} className="min-w-0 flex-1">
            <Link
              href={href(v.n)}
              aria-label={`${t.vol(thaiNum(v.n))} ${v.title}`}
              className={cn(
                'block h-[66px] rounded-t-[3px] hover:outline hover:outline-1 hover:outline-kasaya-deep',
                BAR[v.pitaka],
              )}
            />
          </li>
        ))}
      </ol>
      <div
        aria-hidden="true"
        className="flex flex-wrap gap-4 text-[14px] leading-[1.6] text-ink-muted"
      >
        {PITAKAS.map((p) => {
          const [a, b] = PITAKA_VOLUMES[p];
          return (
            <span key={p} className="inline-flex items-center gap-[6px]">
              <span className={cn('h-[14px] w-[14px] rounded-[4px]', BAR[p])} />
              {`${t.explorer.short[p]} ${thaiNum(a)}–${thaiNum(b)}`}
            </span>
          );
        })}
      </div>
    </div>
  );
}
