'use client';
import { useEffect, useState } from 'react';
import * as s from '@/components/board/styles';
import { live as t } from '@/i18n/th-live';
import { cn } from '@/lib/cn';
import { inLine, outsideLine } from '@/lib/live/sound';

/**
 * For a browser that cannot play live sound or use the microphone, such as the one inside the LINE app: says so and leads
 * to the browser of the machine. LINE opens an address outside itself; anywhere else the address can be copied.
 */
export function OpenElsewhere({ title }: { title: string }) {
  const [here, setHere] = useState<{ href: string; line: boolean } | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    setHere({ href: window.location.href, line: inLine(navigator.userAgent) });
  }, []);
  return (
    <div role="alert" data-testid="elsewhere" className={cn(s.note, 'w-full')}>
      <b>{title}</b>
      <p>{t.unsupported.body}</p>
      {here && (
        <div className={cn(s.row, 'pt-1')}>
          {here.line ? (
            <a href={outsideLine(here.href)} className={s.btnSm}>
              {t.unsupported.open}
            </a>
          ) : (
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(here.href).then(
                  () => setCopied(true),
                  () => undefined,
                );
              }}
              className={s.btnSm}
            >
              {t.unsupported.copy}
            </button>
          )}
          <span role="status" className="text-[14px]">
            {copied ? t.unsupported.copied : ''}
          </span>
          {/* an old browser may not copy: the address can still be read and selected */}
          {!here.line && <span className={cn(s.meta, 'w-full break-all')}>{here.href}</span>}
        </div>
      )}
    </div>
  );
}
