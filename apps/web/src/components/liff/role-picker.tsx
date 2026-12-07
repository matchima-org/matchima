'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { th } from '@/i18n/th';
import { bff } from '@/lib/bff-client';
import { IconHeart, IconShield } from '../ui/icons';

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
    <div className="flex flex-col gap-3">
      {(
        [
          ['LAY', t.lay, IconHeart],
          ['SANGHA', t.sangha, IconShield],
        ] as const
      ).map(([k, [title, sub], Icon]) => (
        <button
          key={k}
          type="button"
          disabled={busy}
          onClick={() => choose(k)}
          className="flex min-h-[88px] items-center gap-4 rounded-lg border border-border bg-surface p-4 text-left disabled:opacity-60"
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ground text-kasaya-deep">
            <Icon />
          </span>
          <span className="flex flex-col">
            <b className="text-[18px]">{title}</b>
            <span className="text-[14px] text-ink-muted">{sub}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
