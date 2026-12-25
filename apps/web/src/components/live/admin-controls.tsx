'use client';
import type { LiveMemberRef } from '@matchima/shared';
import { useRouter } from 'next/navigation';
import { useId, useRef, useState } from 'react';
import { live } from '@/i18n/th-live';
import { adminBff, BffError } from '@/lib/bff-client';
import { cn } from '@/lib/cn';
import { backTo } from '@/lib/focus';
import { thaiDate } from '@/lib/format';
import { Field, MemberField, plain, save } from './admin-form';

const t = live.admin;

/** Sends one change to the api and draws the page again. */
function useSend() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const send = async (path: string, init: { method?: string; json?: unknown }) => {
    setBusy(true);
    setError('');
    try {
      await adminBff(path, init);
      return true;
    } catch (e) {
      setError(e instanceof BffError ? e.message : live.errors.generic);
      return false;
    } finally {
      setBusy(false);
      router.refresh();
    }
  };
  const wrong = error && (
    <span role="alert" className="text-[13px] text-alert">
      {error}
    </span>
  );
  return { send, busy, wrong };
}

/** แต่งตั้งผู้ดูแลห้อง: a member account, found by its name (owner decision 1). */
export function AppointHost() {
  const id = useId();
  const { send, busy, wrong } = useSend();
  const [who, setWho] = useState<LiveMemberRef | null>(null);
  const [done, setDone] = useState('');
  return (
    <form
      className="flex flex-col gap-[10px] text-[14px]"
      onSubmit={(e) => {
        e.preventDefault();
        if (!who) return;
        void send('/admin/live/hosts', { json: { userId: who.id } }).then((ok) => {
          if (!ok) return;
          setDone(t.hosts.appointed(who.name));
          setWho(null);
        });
      }}
    >
      <Field id={id} name={t.hosts.who}>
        <MemberField
          id={id}
          onPick={(m) => {
            setWho(m);
            setDone('');
          }}
        />
      </Field>
      {who && (
        <p className="break-words rounded-[8px] bg-ground px-3 py-2">
          <b>{who.name}</b>
          <span className="block text-[12px] text-ink-muted">
            {t.find.since(thaiDate(who.since))}
          </span>
        </p>
      )}
      <button type="submit" disabled={!who || busy} className={save}>
        {t.hosts.appoint}
      </button>
      <p role="status" className={cn(done ? 'text-[13px] font-semibold text-bodhi' : 'sr-only')}>
        {done}
      </p>
      {wrong}
      <p className="text-[12px] text-ink-muted">{t.hosts.note}</p>
    </form>
  );
}

/** ถอน: counts at once, also in a room that is open. Asks once, in place. */
export function RevokeHost({ id, name }: { id: string; name: string }) {
  const { send, busy, wrong } = useSend();
  const [asking, setAsking] = useState(false);
  const asker = useRef<HTMLButtonElement>(null);
  if (!asking)
    return (
      <span key="button" className="inline-flex flex-wrap items-center gap-2">
        {wrong}
        <button
          ref={asker}
          type="button"
          aria-label={t.hosts.revokeOf(name)}
          onClick={() => setAsking(true)}
          className={plain}
        >
          {t.hosts.revoke}
        </button>
      </span>
    );
  return (
    // a key of its own, so that the pressed button is not kept for "ถอน" and autoFocus runs
    <span
      key="question"
      role="group"
      aria-label={t.hosts.revokeAsk(name)}
      className="inline-flex flex-wrap items-center gap-2"
    >
      <span>{t.hosts.revokeAsk(name)}</span>
      <button
        type="button"
        // the question takes the place of the button that was just pressed
        autoFocus
        disabled={busy}
        onClick={() =>
          void send(`/admin/live/hosts/${encodeURIComponent(id)}`, { method: 'DELETE' }).then(() =>
            setAsking(false),
          )
        }
        className={cn(save, 'self-auto')}
      >
        {t.hosts.revoke}
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => backTo(asker, () => setAsking(false))}
        className={plain}
      >
        {t.hosts.revokeNo}
      </button>
    </span>
  );
}

/**
 * ยกเลิกห้อง, for a room that has not opened (PO 2026-12-25, MO-13-7). Asks once, in place: a cancelled room does not
 * open again, and the api is the one that refuses a room that opened in the meantime.
 */
export function CancelRoom({ id, title }: { id: string; title: string }) {
  const { send, busy, wrong } = useSend();
  const [asking, setAsking] = useState(false);
  const asker = useRef<HTMLButtonElement>(null);
  if (!asking)
    return (
      <span key="button" className="inline-flex flex-wrap items-center gap-2">
        {wrong}
        <button
          ref={asker}
          type="button"
          aria-label={t.cancel.of(title)}
          onClick={() => setAsking(true)}
          className={plain}
        >
          {t.cancel.button}
        </button>
      </span>
    );
  return (
    <span
      key="question"
      role="group"
      aria-label={t.cancel.ask(title)}
      className="inline-flex flex-wrap items-center gap-2"
    >
      <span className="break-words">{t.cancel.ask(title)}</span>
      <button
        type="button"
        autoFocus
        disabled={busy}
        onClick={() =>
          void send(`/admin/live/rooms/${encodeURIComponent(id)}/cancel`, { method: 'POST' }).then(
            () => backTo(asker, () => setAsking(false)),
          )
        }
        className={cn(save, 'self-auto')}
      >
        {t.cancel.button}
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => backTo(asker, () => setAsking(false))}
        className={plain}
      >
        {t.cancel.no}
      </button>
    </span>
  );
}

/** รับทราบ, for a report no host took. */
export function AckReport({ id, label }: { id: string; label: string }) {
  const { send, busy, wrong } = useSend();
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {wrong}
      <button
        type="button"
        aria-label={label}
        disabled={busy}
        onClick={() =>
          void send(`/admin/live/reports/${encodeURIComponent(id)}/ack`, { method: 'POST' })
        }
        className={plain}
      >
        {t.reports.ack}
      </button>
    </span>
  );
}
