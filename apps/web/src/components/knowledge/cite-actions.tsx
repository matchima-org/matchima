'use client';
import { useState } from 'react';
import { knowledge } from '@/i18n/th-knowledge';
import { cn } from '@/lib/cn';
import { IconCopy, IconLink } from './reader-icons';

type Kind = 'cite' | 'link' | 'all';
const ICON = { cite: IconCopy, link: IconLink, all: IconCopy } as const;

/**
 * Copy buttons of the reading room (ReadDeskCite: คัดลอกอ้างอิง filled + คัดลอกลิงก์ outlined, 60px; ReadDesk*: the
 * คัดลอกทั้งเรื่อง pill, 52px). Colours come from the reader's theme variables, so these live inside ReaderApp only.
 */
export function CopyAction({
  text,
  label,
  kind,
  className,
}: {
  text: string;
  label: string;
  kind: Kind;
  className?: string;
}) {
  const [done, setDone] = useState(false);
  const Icon = ICON[kind];
  return (
    <button
      type="button"
      onClick={() =>
        void navigator.clipboard?.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        })
      }
      className={cn(
        'inline-flex items-center justify-center gap-[10px] text-[15px] font-bold',
        kind === 'cite' && 'h-[60px] rounded-[8px] bg-[var(--r-act)] text-[color:var(--r-onact)]',
        kind === 'link' &&
          'h-[60px] rounded-[8px] border border-[color:var(--r-strong)] bg-[var(--r-surface)] text-[color:var(--r-ink)]',
        kind === 'all' &&
          'h-11 rounded-full border-[1.5px] border-[color:var(--r-edge)] bg-transparent px-4 text-[14px] text-[color:var(--r-ink)] md:h-[52px] md:px-[22px] md:text-[15px]',
        className,
      )}
    >
      <Icon size={20} />
      <span aria-live="polite">{done ? knowledge.reader.copied : label}</span>
    </button>
  );
}
