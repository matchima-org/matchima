'use client';
import type { TempleMemberRow } from '@matchima/shared';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { th } from '@/i18n/th';
import { bff, BffError } from '@/lib/bff-client';
import { Notice, primaryCls } from './frame';
import { Seg } from './seg';

const t = th.liff.members;
const pos = th.liff.verify.positions;

/** UI-T5 pending approvals + invite code (abbot only; the api enforces it). */
export function MembersPanel({
  templeId,
  templeName,
  pending,
  isAbbot,
}: {
  templeId: string;
  templeName: string;
  pending: TempleMemberRow[];
  isAbbot: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [invitePos, setInvitePos] = useState<'MONK' | 'NOVICE' | 'STEWARD'>('MONK');
  const [code, setCode] = useState<string | null>(null);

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

  return (
    <div className="flex flex-col gap-4">
      {error && <Notice tone="alert">{error}</Notice>}
      {pending.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-[18px]">{t.pending}</h2>
          {pending.map((m) => (
            <div
              key={m.id}
              className="flex flex-wrap items-center gap-2 rounded-lg border-2 border-kasaya-deep bg-surface p-3"
            >
              <span className="flex min-w-0 flex-1 flex-col">
                <b>{m.displayName}</b>
                <span className="text-[13px] text-ink-muted">{t.wantsToJoin(pos[m.position])}</span>
              </span>
              {isAbbot && (
                <>
                  <button
                    type="button"
                    disabled={!!busy}
                    className="min-h-touch rounded-md bg-kasaya-deep px-4 font-semibold text-surface disabled:opacity-60"
                    onClick={() =>
                      run(m.id, () =>
                        bff(`/temples/${templeId}/members/${m.id}/decision`, {
                          json: { approve: true },
                        }),
                      )
                    }
                  >
                    {t.approve}
                  </button>
                  <button
                    type="button"
                    disabled={!!busy}
                    className="min-h-touch rounded-md border border-border px-4 disabled:opacity-60"
                    onClick={() =>
                      run(m.id, () =>
                        bff(`/temples/${templeId}/members/${m.id}/decision`, {
                          json: { approve: false },
                        }),
                      )
                    }
                  >
                    {t.decline}
                  </button>
                </>
              )}
            </div>
          ))}
        </section>
      )}
      {isAbbot && (
        <section className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-[14px]">
          <b>{t.invite}</b>
          <Seg
            label="สำหรับ"
            options={(['MONK', 'NOVICE', 'STEWARD'] as const).map((p) => [p, pos[p]] as const)}
            value={invitePos}
            onChange={setInvitePos}
          />
          {code ? (
            <div className="flex flex-col gap-3 rounded-lg bg-maroon-deep p-4 text-brand-cream">
              <output
                className="text-center text-[32px] font-semibold tracking-[0.3em]"
                aria-label="รหัสเชิญ"
              >
                {code}
              </output>
              <a
                className="flex min-h-touch items-center justify-center rounded-full bg-brand-cream font-semibold text-maroon-raised no-underline hover:text-maroon-raised"
                href={`https://line.me/R/share?text=${encodeURIComponent(t.shareText(templeName, code))}`}
              >
                {t.shareInvite}
              </a>
            </div>
          ) : (
            <button
              type="button"
              disabled={!!busy}
              className={primaryCls}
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
          )}
          <span className="text-[13px] text-ink-muted">{t.inviteNote}</span>
        </section>
      )}
    </div>
  );
}
