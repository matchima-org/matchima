'use client';
import { useState } from 'react';
import { knowledge } from '@/i18n/th-knowledge';

export function CopyButton({ text, label }: { text: string; label?: string }) {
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
      className="inline-flex min-h-touch items-center rounded-full border border-border bg-surface px-4 text-[14px] font-semibold text-ink"
    >
      <span aria-live="polite">
        {done ? knowledge.reader.copied : (label ?? knowledge.reader.copy)}
      </span>
    </button>
  );
}
