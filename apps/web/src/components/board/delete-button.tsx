'use client';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { board as t } from '@/i18n/th-board';
import { bff, BffError } from '@/lib/bff-client';
import { cn } from '@/lib/cn';
import { backTo } from '@/lib/focus';
import * as s from './styles';

/** Deletes something of one's own. Asks once, in place (there is no way back), unless `ask` is null. */
export function DeleteButton({
  path,
  label,
  ask,
  what,
  className,
}: {
  path: string;
  label: string;
  ask: string | null;
  /** Name of the thing, for a screen reader that hears several of these buttons. */
  what?: string;
  className?: string;
}) {
  const router = useRouter();
  const [state, setState] = useState<'idle' | 'ask' | 'busy' | 'gone'>('idle');
  const [error, setError] = useState('');
  const asker = useRef<HTMLButtonElement>(null);
  const here = useRef<HTMLSpanElement>(null);

  const remove = async () => {
    setState('busy');
    setError('');
    try {
      await bff(path, { method: 'DELETE' });
      // What was deleted is about to leave the page, and this button with it. The focus goes to the content of the
      // page, so the next Tab does not start again from the site's menu.
      const main = here.current?.closest('main');
      setState('gone');
      router.refresh();
      if (main) {
        main.tabIndex = -1;
        main.focus({ preventScroll: true });
      }
    } catch (e) {
      setError(e instanceof BffError ? e.message : t.errors.generic);
      setState(ask ? 'ask' : 'idle');
    }
  };

  if (state === 'gone') return null;
  if (!ask || state === 'idle')
    return (
      <span
        key="button"
        ref={here}
        className={cn('inline-flex flex-wrap items-center gap-2', className)}
      >
        {error && (
          <span role="alert" className="text-[14px] text-alert">
            {error}
          </span>
        )}
        <button
          ref={asker}
          type="button"
          aria-label={what ? `${label}: ${what}` : undefined}
          disabled={state === 'busy'}
          onClick={() => (ask ? setState('ask') : void remove())}
          className={s.quiet}
        >
          {label}
        </button>
      </span>
    );
  return (
    // a key of its own: without it React keeps the pressed button for "ลบ", and autoFocus never runs
    <span
      key="question"
      ref={here}
      role="group"
      aria-label={ask}
      className={cn(s.row, 'text-[14px]', className)}
    >
      <span role={error ? 'alert' : undefined}>{error || ask}</span>
      <button
        type="button"
        // the question takes the place of the button that was just pressed, so the focus goes with it
        autoFocus
        disabled={state === 'busy'}
        onClick={() => void remove()}
        className={s.btnSm}
      >
        {t.mine.deleteYes}
      </button>
      <button
        type="button"
        disabled={state === 'busy'}
        onClick={() => backTo(asker, () => setState('idle'))}
        className={s.btnGhostSm}
      >
        {t.mine.deleteNo}
      </button>
    </span>
  );
}
