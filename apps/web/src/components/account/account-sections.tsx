'use client';
import type { AccountView } from '@matchima/shared';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { account } from '@/i18n/th-account';
import { bff, BffError } from '@/lib/bff-client';
import { thaiDate } from '@/lib/format';
import { NotifyToggles } from './notify-toggles';

const t = account.acc;
const card = 'flex flex-col gap-3 rounded-lg border border-line bg-surface p-4 md:p-5';
const ghost =
  'inline-flex min-h-touch items-center justify-center rounded-full border border-border bg-surface px-4 text-[14px] font-semibold text-ink no-underline hover:text-ink';

function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      router.refresh();
    } catch (e) {
      setError(e instanceof BffError ? e.message : 'เกิดข้อผิดพลาด กรุณาลองใหม่');
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}

export function ProfileCard({ a }: { a: AccountView }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(a.displayName);
  const { busy, error, run } = useAction();
  return (
    <section aria-labelledby="profile" className={card}>
      <h2 id="profile" className="font-sans text-[18px] font-semibold">
        {t.profile}
      </h2>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        {editing ? (
          <form
            className="flex w-full flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void run(() =>
                bff('/me/account', { method: 'PATCH', json: { displayName: name.trim() } }),
              ).then(() => setEditing(false));
            }}
          >
            <label className="flex min-w-[220px] flex-1 flex-col gap-1 text-[14px] font-semibold">
              {t.name}
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
                required
                className="min-h-control rounded-md border border-border bg-surface px-3 text-[16px] font-normal"
              />
            </label>
            <button disabled={busy} className={ghost}>
              {t.save}
            </button>
            <button type="button" onClick={() => setEditing(false)} className={ghost}>
              {t.cancel}
            </button>
          </form>
        ) : (
          <>
            <div>
              <span className="text-[13px] text-ink-muted">{t.name}</span>
              <p className="font-semibold">{a.displayName}</p>
            </div>
            <button type="button" onClick={() => setEditing(true)} className={ghost}>
              {t.edit}
            </button>
          </>
        )}
      </div>
      <div className="border-b border-line pb-3">
        <span className="text-[13px] text-ink-muted">{t.line}</span>
        <p>{a.lineLinked ? t.lineLinked(thaiDate(a.createdAt)) : t.lineNone}</p>
      </div>
      <div>
        <span className="text-[13px] text-ink-muted">{t.lang}</span>
        <p>{t.langTh}</p>
      </div>
      {error && (
        <p role="alert" className="text-[14px] text-alert">
          {error}
        </p>
      )}
    </section>
  );
}

export function NotifyCard({ a }: { a: AccountView }) {
  const [v, setV] = useState(a.notify);
  const { busy, error, run } = useAction();
  return (
    <section aria-labelledby="notify" className={card}>
      <h2 id="notify" className="font-sans text-[18px] font-semibold">
        {t.notifyTitle}
      </h2>
      <NotifyToggles
        value={v}
        disabled={busy}
        onChange={(n) => {
          setV(n);
          void run(() =>
            bff('/me/account', {
              method: 'PATCH',
              json: {
                notifyLessons: n.lessons,
                notifyGivingReports: n.givingReports,
                notifyNews: n.news,
              },
            }),
          );
        }}
      />
      {error && (
        <p role="alert" className="text-[14px] text-alert">
          {error}
        </p>
      )}
    </section>
  );
}

export function DataCard({ a }: { a: AccountView }) {
  const { busy, error, run } = useAction();
  const open = (k: 'EXPORT' | 'DELETE') =>
    a.requests.find((r) => r.kind === k && r.status === 'PENDING');
  const row = (k: 'EXPORT' | 'DELETE', [title, sub]: readonly [string, string], cta: string) => {
    const p = open(k);
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
        <div className="min-w-0 flex-1">
          <b>{title}</b>
          <p className="text-[14px] text-ink-muted">{sub}</p>
          {p && (
            <p role="status" className="mt-1 text-[14px] font-semibold text-bodhi">
              {t.pending(thaiDate(p.createdAt))}
            </p>
          )}
        </div>
        {!p && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(() => bff('/me/requests', { json: { kind: k } }))}
            className={`min-h-touch px-1 text-[15px] font-semibold underline disabled:opacity-60 ${k === 'DELETE' ? 'text-alert' : 'text-kasaya-deep'}`}
          >
            {cta}
          </button>
        )}
      </div>
    );
  };
  return (
    <section aria-labelledby="data" className={card}>
      <h2 id="data" className="font-sans text-[18px] font-semibold">
        {t.dataTitle}
      </h2>
      <p className="text-[14px] text-ink-muted">{t.controller}</p>
      {row('EXPORT', t.copy, t.send)}
      <a
        href="/bff/me/data-export"
        download
        className="self-start text-[14px] font-semibold underline"
      >
        {t.copyNow}
      </a>
      {row('DELETE', t.del, t.sendDelete)}
      <p className="text-[13px] text-ink-muted">{t.requestNote}</p>
      {error && (
        <p role="alert" className="text-[14px] text-alert">
          {error}
        </p>
      )}
    </section>
  );
}
