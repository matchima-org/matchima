'use client';
import { useState } from 'react';
import { knowledge } from '@/i18n/th-knowledge';

export function CopyButton({
  text,
  label,
  variant = 'pill',
}: {
  text: string;
  label?: string;
  /** `link` = underlined orange text (MC-Read-External "คัดลอก"); `pill` = bordered button; `block` = the wide filled button of LibRef. */
  variant?: 'pill' | 'link' | 'block';
}) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() =>
        void navigator.clipboard?.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        })
      }
      className={
        variant === 'link'
          ? 'inline-flex min-h-touch items-center px-1 text-[14px] font-semibold text-kasaya-deep underline'
          : variant === 'block'
            ? 'flex h-[46px] items-center justify-center rounded-[12px] bg-kasaya-deep font-bold text-surface'
            : 'inline-flex min-h-touch items-center rounded-full border border-border bg-surface px-4 text-[14px] font-semibold text-ink'
      }
    >
      <span aria-live="polite">
        {done ? knowledge.reader.copied : (label ?? knowledge.reader.copy)}
      </span>
    </button>
  );
}
