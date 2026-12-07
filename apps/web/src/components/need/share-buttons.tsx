'use client';
import { useState } from 'react';
import { th } from '@/i18n/th';
import { cn } from '@/lib/cn';

/** "แชร์ทาง LINE" uses LINE's public share URL (no SDK, no tracking); "คัดลอกลิงก์" uses the clipboard. */
export function ShareButtons({
  url,
  title,
  compact = false,
}: {
  url: string;
  title: string;
  compact?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const line = `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`;
  const btn =
    'flex min-h-touch flex-1 items-center justify-center rounded-md border border-border bg-surface px-4 text-[14px] text-ink no-underline hover:text-ink';
  if (compact)
    return (
      <a
        href={line}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(btn, 'min-h-[52px] flex-none px-[22px] text-[15px] font-semibold')}
      >
        {th.need.share}
      </a>
    );
  return (
    <div className="flex gap-2 border-t border-line pt-[14px]">
      <a href={line} target="_blank" rel="noopener noreferrer" className={btn}>
        {th.need.shareLine}
      </a>
      <button
        type="button"
        className={btn}
        onClick={async () => {
          await navigator.clipboard?.writeText(url).catch(() => undefined);
          setCopied(true);
        }}
      >
        <span aria-live="polite">{copied ? th.need.copied : th.need.copy}</span>
      </button>
    </div>
  );
}
