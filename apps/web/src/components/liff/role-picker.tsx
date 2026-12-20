'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { th } from '@/i18n/th';
import { bff } from '@/lib/bff-client';
import { cn } from '@/lib/cn';
import { IconTempleColumns, IconUsers } from './icons';

/** UI-L0: the choice is remembered (role intent) but grants nothing. */
export function RolePicker() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const choose = async (intent: 'LAY' | 'SANGHA') => {
    setBusy(true);
    try {
      await bff('/me/role-intent', { json: { intent } });
      router.push(intent === 'LAY' ? '/liff/merit' : '/liff/verify');
    } finally {
      setBusy(false);
    }
  };
  const t = th.liff;
  return (
    <div className="flex flex-col gap-[14px]">
      {(
        [
          ['LAY', t.lay, IconUsers],
          ['SANGHA', t.sangha, IconTempleColumns],
        ] as const
      ).map(([k, [title, sub], Icon]) => (
        <button
          key={k}
          type="button"
          disabled={busy}
          onClick={() => choose(k)}
          className={cn(
            'flex items-center gap-4 rounded-[18px] bg-surface p-5 text-left disabled:opacity-60',
            // The lay menu is the default choice on the board (ญาติโยม, 2px kasaya border).
            k === 'LAY' ? 'border-2 border-kasaya-deep' : 'border border-line',
          )}
        >
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-kasaya-deep">
            <Icon size={28} />
          </span>
          <span className="flex flex-col">
            <b className="text-[19px]">{title}</b>
            <span className="text-[14px] text-ink-muted">{sub}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
