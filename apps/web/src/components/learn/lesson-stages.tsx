'use client';

import { useState } from 'react';
import { cn } from '@/lib/cn';

const TH = '๑๒๓๔๕๖๗๘๙';

/**
 * PariyattiLesson stepper: four numbered stages, one shown at a time (board: stage ๑ open, mobile adds
 * "ขั้น ๑ จาก ๔ · ฟัง · อ่าน"). Every panel stays in the page (hidden ones carry `hidden`) so links to
 * #stage-n and reading without JavaScript still work.
 */
export function LessonStages({
  stages,
  of,
  panels,
  aside,
}: {
  stages: readonly string[];
  /** "ขั้น ๑ จาก ๔ · ฟัง · อ่าน" */
  of: (n: string, total: string, name: string) => string;
  panels: React.ReactNode[];
  /** Right column on desktop (board: "ตัวบทที่มา"). */
  aside: React.ReactNode;
}) {
  const [at, setAt] = useState(0);
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <div role="tablist" aria-label="ขั้นของบทเรียน" className="flex gap-3 lg:grid lg:grid-cols-4">
          {stages.map((s, n) => (
            <button
              key={s}
              type="button"
              role="tab"
              id={`stage-tab-${n + 1}`}
              aria-controls={`stage-panel-${n + 1}`}
              aria-selected={n === at}
              onClick={() => setAt(n)}
              className="flex min-h-touch items-center gap-3 text-left text-[15px] font-semibold text-ink-muted hover:text-ink aria-selected:text-ink"
            >
              <span
                aria-hidden="true"
                className={cn(
                  'flex h-11 w-11 flex-none items-center justify-center rounded-full border-2 border-kasaya-deep',
                  n === at ? 'bg-kasaya-deep text-surface' : 'bg-surface text-kasaya-deep',
                )}
              >
                {TH[n]}
              </span>
              <span className="sr-only lg:not-sr-only">{s}</span>
            </button>
          ))}
        </div>
        <p className="text-[14px] font-semibold lg:hidden">
          {of(TH[at] ?? '', TH[stages.length - 1] ?? '', stages[at] ?? '')}
        </p>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="min-w-0">
          {panels.map((p, n) => (
            <div
              key={stages[n]}
              role="tabpanel"
              id={`stage-panel-${n + 1}`}
              aria-labelledby={`stage-tab-${n + 1}`}
              hidden={n !== at}
            >
              {p}
            </div>
          ))}
        </div>
        {aside}
      </div>
    </div>
  );
}
