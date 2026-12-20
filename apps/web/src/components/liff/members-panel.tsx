'use client';
import type { TempleMemberRow } from '@matchima/shared';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { th } from '@/i18n/th';
import { bff, BffError } from '@/lib/bff-client';
import { cn } from '@/lib/cn';
import { Notice } from './frame';

const t = th.liff.members;
const pos = th.liff.verify.positions;

/** Run an api call, then refresh the server data; shared by the two panels below. */
function useRunner() {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function run(key: string, f: () => Promise<unknown>) {
    setBusy(key);
    setError(null);
    try {
      await f();
      router.refresh();
    } catch (e) {
      setError(e instanceof BffError ? e.message : th.errors.generic);
    } finally {
      setBusy(null);
    }
  }
  return { busy, error, run };
}

/** UI-T5 pending approvals (abbot approves or declines; the api enforces it). */
export function PendingPanel({
  templeId,
  pending,
  isAbbot,
}: {
  templeId: string;
  pending: TempleMemberRow[];
  isAbbot: boolean;
}) {
  const { busy, error, run } = useRunner();
  const decide = (id: string, approve: boolean) =>
    run(id, () => bff(`/temples/${templeId}/members/${id}/decision`, { json: { approve } }));
  if (pending.length === 0 && !error) return null;
  return (
    <section className="flex flex-col gap-2">
      {error && <Notice tone="alert">{error}</Notice>}
      <h2 className="font-sans text-[16px] font-bold">{t.pending}</h2>
      {pending.map((m) => (
        <div
          key={m.id}
          className="flex items-center gap-[10px] rounded-[14px] border-2 border-kasaya-deep bg-surface p-[14px]"
        >
          <span aria-hidden="true" className="h-10 w-10 flex-none rounded-full bg-line" />
          <span className="flex min-w-0 flex-1 flex-col">
            <b className="truncate">{m.displayName}</b>
            <span className="text-[13px] text-ink-muted">{t.wantsToJoin(pos[m.position])}</span>
          </span>
          {isAbbot && (
            <>
              <button
                type="button"
                disabled={!!busy}
                className="min-h-touch rounded-[10px] bg-kasaya-deep px-[22px] text-[14px] font-semibold text-surface disabled:opacity-60"
                onClick={() => decide(m.id, true)}
              >
                {t.approve}
              </button>
              <button
                type="button"
                disabled={!!busy}
                className="min-h-touch rounded-[10px] border border-border bg-surface px-[22px] text-[14px] font-semibold text-ink disabled:opacity-60"
                onClick={() => decide(m.id, false)}
              >
                {t.decline}
              </button>
            </>
          )}
        </div>
      ))}
    </section>
  );
}

/** UI-T5 invite code card (abbot only). Dark card like the board; the code appears once it is made. */
export function InvitePanel({ templeId, templeName }: { templeId: string; templeName: string }) {
  const { busy, error, run } = useRunner();
  const [invitePos, setInvitePos] = useState<'MONK' | 'NOVICE' | 'STEWARD'>('MONK');
  const [code, setCode] = useState<string | null>(null);
  const gold =
    'inline-flex min-h-touch items-center justify-center rounded-[10px] bg-brand-cream px-[22px] text-[15px] font-semibold text-brand-maroon no-underline hover:text-brand-maroon disabled:opacity-60';
  return (
    <section className="flex flex-col items-start gap-2 rounded-[18px] bg-brand-maroon p-[18px] text-brand-cream">
      {error && <Notice tone="alert">{error}</Notice>}
      <span className="text-[14px]">{t.invite}</span>
      {code ? (
        <>
          <output
            className="text-[30px] font-semibold leading-[1.6] tracking-[0.15em] text-ground"
            aria-label="รหัสเชิญ"
          >
            {code}
          </output>
          <a
            className={gold}
            href={`https://line.me/R/share?text=${encodeURIComponent(t.shareText(templeName, code))}`}
          >
            {t.shareInvite}
          </a>
        </>
      ) : (
        <>
          <div role="group" aria-label="สำหรับ" className="flex flex-wrap gap-2">
            {(['MONK', 'NOVICE', 'STEWARD'] as const).map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={invitePos === p}
                onClick={() => setInvitePos(p)}
                className={cn(
                  'min-h-touch rounded-[10px] border px-[14px] text-[14px]',
                  invitePos === p
                    ? 'border-brand-cream bg-brand-cream font-semibold text-brand-maroon'
                    : 'border-brand-cream/60 text-brand-cream',
                )}
              >
                {pos[p]}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={!!busy}
            className={gold}
            onClick={() =>
              run('invite', async () =>
                setCode(
                  (
                    await bff<{ code: string }>(`/temples/${templeId}/invites`, {
                      json: { position: invitePos },
                    })
                  ).code,
                ),
              )
            }
          >
            {t.makeInvite}
          </button>
        </>
      )}
      <span className="text-[12px]">{t.inviteNote}</span>
    </section>
  );
}
