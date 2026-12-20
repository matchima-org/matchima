'use client';
import type { AccountView } from '@matchima/shared';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { account } from '@/i18n/th-account';
import { bff, BffError } from '@/lib/bff-client';
import { thaiDate } from '@/lib/format';
import { NotifyToggles } from './notify-toggles';

const t = account.acc;
const card = 'flex flex-col gap-[14px] rounded-[18px] border border-line bg-surface p-6';
const h2 = 'font-serif text-[22px] font-bold leading-[1.4] md:text-[20px]';
/** Board row: bold 15px label over a muted 14px value, the action as an underlined brown link on the right. */
export const rowCls = 'flex items-center gap-3 border-b border-line py-3';
const linkBase =
  'inline-flex min-h-touch flex-none items-center whitespace-nowrap text-[15px] font-semibold underline disabled:opacity-60';
const link = `${linkBase} text-kasaya-deep hover:text-kasaya-deep`;
const linkAlert = `${linkBase} text-alert hover:text-alert`;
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
      <h2 id="profile" className={h2}>
        {t.profile}
      </h2>
      <div className={rowCls}>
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
            <div className="flex min-w-0 flex-1 flex-col">
              <b className="text-[15px]">{t.name}</b>
              <span className="text-[14px] text-ink-muted">{a.displayName}</span>
            </div>
            <button type="button" onClick={() => setEditing(true)} className={link}>
              {t.edit}
            </button>
          </>
        )}
      </div>
      <div className={rowCls}>
        <div className="flex min-w-0 flex-1 flex-col">
          <b className="text-[15px]">{t.line}</b>
          <span className="text-[14px] text-ink-muted">
            {a.lineLinked ? t.lineLinked(thaiDate(a.createdAt)) : t.lineNone}
          </span>
        </div>
      </div>
      <div className={rowCls}>
        <div className="flex min-w-0 flex-1 flex-col">
          <b className="text-[15px]">{t.lang}</b>
          <span className="text-[14px] text-ink-muted">{t.langTh}</span>
        </div>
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
      <h2 id="notify" className={h2}>
        {t.notifyTitle}
      </h2>
      <NotifyToggles
        variant="account"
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
      <div className={rowCls}>
        <div className="flex min-w-0 flex-1 flex-col">
          <b className="text-[15px]">{title}</b>
          <span className="text-[14px] text-ink-muted">{sub}</span>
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
            className={k === 'DELETE' ? linkAlert : link}
          >
            {cta}
          </button>
        )}
      </div>
    );
  };
  return (
    <section aria-labelledby="data" className={card}>
      <h2 id="data" className={h2}>
        {t.dataTitle}
      </h2>
      <span className="text-[14px] text-ink-muted">{t.controller}</span>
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
