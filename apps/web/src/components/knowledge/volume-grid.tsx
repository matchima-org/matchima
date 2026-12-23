'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { Pitaka, Volume } from '@/lib/corpus';
import { IconClose } from '@/components/ui/icons';
import { knowledge as t } from '@/i18n/th-knowledge';
import { cn } from '@/lib/cn';
import { thaiNum } from '@/lib/thai-num';

/**
 * Volumes of one pitaka (TipiVolMap · TipiVolMapM) and the volume dialog (TipiVolModal). Desktop: 4 columns, number
 * and title on one row; mobile: number-only square chips, 5 per row. The dialog shows what the corpus gives
 * (number, title, pitaka) and where to go next.
 */
export function VolumeGrid({ pitaka, volumes }: { pitaka: Pitaka; volumes: Volume[] }) {
  const [open, setOpen] = useState<Volume | null>(null);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <>
      <ol className="grid grid-cols-5 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
        {volumes.map((v) => (
          <li key={v.n} id={`v${v.n}`}>
            <button
              type="button"
              onClick={() => setOpen(v)}
              aria-haspopup="dialog"
              aria-label={`${t.vol(thaiNum(v.n))} ${v.title}`}
              className={cn(
                'flex h-[54px] w-full items-center justify-center rounded-[12px] border text-left sm:min-h-[60px] sm:justify-start sm:gap-3 sm:px-4',
                open?.n === v.n
                  ? 'border-kasaya-deep bg-sand'
                  : 'border-cream-soft bg-ground hover:border-kasaya-deep sm:border-line sm:bg-surface',
                pitaka === 'abhidhamma' && 'max-sm:bg-sand',
              )}
            >
              <b className="text-[16px] text-kasaya-deep sm:min-w-[26px] sm:text-[15px]">
                {thaiNum(v.n)}
              </b>
              <span className="hidden text-[15px] text-ink sm:inline">{v.title}</span>
            </button>
          </li>
        ))}
      </ol>
      <dialog
        ref={ref}
        onClose={() => setOpen(null)}
        onClick={(e) => e.target === ref.current && setOpen(null)}
        aria-labelledby="vol-dialog-h"
        className="w-[min(620px,calc(100vw-32px))] mb-auto mt-[65px] rounded-[20px] border border-line bg-surface p-0 text-ink shadow-[0_12px_32px_rgba(54,38,2,.18)] backdrop:bg-ground/40"
      >
        {open && (
          <div className="flex flex-col gap-4 p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <h2 id="vol-dialog-h" className="text-[22px] font-bold leading-[1.35]">
                  {t.vol(thaiNum(open.n))} · {open.title}
                </h2>
                <p className="text-[14px] text-ink-muted">
                  {t.volDialog.inTree}: {t.pitaka[pitaka].name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(null)}
                aria-label={t.reader.close}
                className="flex h-11 w-11 flex-none items-center justify-center rounded-full hover:bg-surface-subtle"
              >
                <IconClose />
              </button>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href={`/knowledge/tipitaka#${pitaka}`}
                className="inline-flex min-h-touch items-center rounded-full bg-kasaya-deep px-6 font-semibold text-surface no-underline hover:text-surface"
              >
                {t.volDialog.openTree}
              </Link>
              <Link
                href={`/search?q=${encodeURIComponent(open.title)}`}
                className="inline-flex min-h-touch items-center rounded-full border border-border px-5 font-semibold text-ink no-underline hover:text-ink"
              >
                {t.volDialog.search}
              </Link>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
