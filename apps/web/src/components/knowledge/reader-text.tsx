'use client';
import { useState } from 'react';
import type { Paragraph } from '@/lib/corpus';
import { knowledge } from '@/i18n/th-knowledge';
import { cn } from '@/lib/cn';

const SIZES = ['text-reader', 'text-reader-lg'] as const;

/** Reading column in TH Sarabun New (font-reading), numbered paragraphs, text size switch (ReadDeskType). */
export function ReaderText({ paragraphs }: { paragraphs: Paragraph[] }) {
  const [size, setSize] = useState(0);
  const t = knowledge.reader;
  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label={t.sizeLabel} className="flex items-center gap-2 self-end">
        {['ก', 'ก+'].map((label, i) => (
          <button
            key={label}
            type="button"
            aria-pressed={size === i}
            aria-label={`${label} ${t.sizeLabel} ${i === 0 ? 'ปกติ' : 'ใหญ่'}`}
            onClick={() => setSize(i)}
            className={cn(
              'flex h-11 min-w-11 items-center justify-center rounded-full border px-3 font-semibold',
              size === i
                ? 'border-kasaya-deep bg-sand text-kasaya-deep'
                : 'border-border bg-surface',
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <div
        data-testid="reader-text"
        className={cn('flex flex-col gap-5 font-reading', SIZES[size])}
      >
        {paragraphs.map((p, i) => (
          <div
            key={p.n || `u${i}`}
            id={p.n ? `p${p.n}` : undefined}
            className="flex flex-col gap-2"
          >
            {/* A paragraph without a number (a volume or chapter heading in the source) has no badge. */}
            {p.n && (
              <span className="self-start rounded-full bg-sand px-3 py-1 font-sans text-[13px] font-semibold text-kasaya-deep">
                {t.para(p.n)}
              </span>
            )}
            <p className="pl-0 md:pl-12">{p.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
