'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { th } from '@/i18n/th';
import { adminBff, BffError } from '@/lib/bff-client';
import { cn } from '@/lib/cn';

const btn = 'min-h-touch rounded-lg px-4 text-[15px] disabled:opacity-50';
const primary = cn(btn, 'bg-kasaya-deep font-semibold text-surface');
const secondary = cn(btn, 'border border-border bg-surface text-ink');
const danger = cn(btn, 'border border-alert bg-surface text-alert');
const area =
  'w-full rounded-lg border border-border bg-surface px-[10px] py-2 text-[15px] font-normal';

function useAction(after?: string) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (f: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await f();
      if (after) router.push(after);
      router.refresh();
    } catch (e) {
      setError(e instanceof BffError ? e.message : th.errors.generic);
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}

function Err({ error }: { error: string | null }) {
  return error ? (
    <p role="alert" className="text-[14px] text-alert">
      {error}
    </p>
  ) : null;
}

/** Opens a document through a short-lived signed URL. Every view is written to the AuditLog by the api (C6). */
export function DocButton({
  id,
  label,
  isPrivate,
  slipId,
}: {
  id?: string;
  label: string;
  isPrivate?: boolean;
  slipId?: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col">
      <button
        type="button"
        className="inline-flex min-h-touch items-center gap-1 rounded-md border border-line bg-ground px-3 text-[14px]"
        onClick={async () => {
          setError(null);
          try {
            const r = await adminBff<{ url: string }>(
              slipId ? `/admin/slips/${slipId}/image` : `/admin/documents/${id}/url`,
            );
            setUrl(r.url);
            window.open(r.url, '_blank', 'noopener,noreferrer');
          } catch (e) {
            setError(e instanceof BffError ? e.message : th.errors.generic);
          }
        }}
      >
        {label}
        {isPrivate && <span className="text-ink-muted">{th.admin.queue.private}</span>}
      </button>
      {url && (
        <a href={url} target="_blank" rel="noopener noreferrer" className="text-[13px]">
          เปิดอีกครั้ง (ลิงก์หมดอายุเร็ว)
        </a>
      )}
      {error && <span className="text-[13px] text-alert">{error}</span>}
    </span>
  );
}

type Decision = 'APPROVE' | 'REQUEST_CHANGES' | 'REJECT';

/** Checklist + note + 3 decisions (UI-A1 Need, UI-A2 identity). Approve needs every item ticked; the api checks again. */
export function ChecklistDecision({
  endpoint,
  checklist,
  labels,
  noteLabel,
  after,
  disabled,
  columns = 1,
}: {
  columns?: 1 | 2;
  endpoint: string;
  checklist: readonly (readonly [string, string])[];
  labels: Record<Decision, string>;
  noteLabel: string;
  after: string;
  disabled?: string | null;
}) {
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [note, setNote] = useState('');
  const { busy, error, run } = useAction(after);
  const all = checklist.every(([k]) => checked[k]);
  const decide = (decision: Decision) =>
    run(() =>
      adminBff(endpoint, {
        json: {
          decision,
          note: note.trim() || undefined,
          checklist: Object.fromEntries(checklist.map(([k]) => [k, !!checked[k]])),
        },
      }),
    );
  return (
    <div className="flex flex-col gap-2">
      <fieldset className={cn('grid gap-2', columns === 2 ? 'grid-cols-2' : 'grid-cols-1')}>
        <legend className="sr-only">checklist</legend>
        {checklist.map(([k, label]) => (
          <label key={k} className="flex min-h-[28px] items-center gap-2 text-[15px]">
            <input
              type="checkbox"
              className="h-[18px] w-[18px] accent-kasaya-deep"
              checked={!!checked[k]}
              onChange={(e) => setChecked({ ...checked, [k]: e.target.checked })}
            />
            {label}
          </label>
        ))}
      </fieldset>
      <label className="flex flex-col gap-1 text-[14px] font-semibold">
        {noteLabel}
        <textarea
          rows={2}
          value={note}
          maxLength={1000}
          onChange={(e) => setNote(e.target.value)}
          className={area}
        />
      </label>
      {disabled && <p className="text-[14px] text-ink-muted">{disabled}</p>}
      <Err error={error} />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={primary}
          disabled={!all || busy || !!disabled}
          onClick={() => decide('APPROVE')}
        >
          {labels.APPROVE}
        </button>
        <button
          type="button"
          className={secondary}
          disabled={!note.trim() || busy}
          onClick={() => decide('REQUEST_CHANGES')}
        >
          {labels.REQUEST_CHANGES}
        </button>
        <button
          type="button"
          className={danger}
          disabled={!note.trim() || busy}
          onClick={() => decide('REJECT')}
        >
          {labels.REJECT}
        </button>
      </div>
    </div>
  );
}

/** Simple decision with a note: temples, proofs (close), receiver changes, reports, slips. `body` is plain data (server → client); the note is added here. */
export function NoteActions({
  actions,
  noteLabel,
  noteRequired = 'always',
  after,
}: {
  actions: {
    label: string;
    endpoint: string;
    body: Record<string, unknown>;
    tone?: 'primary' | 'secondary' | 'danger';
    needsNote?: boolean;
  }[];
  noteLabel: string;
  noteRequired?: 'always' | 'some';
  after?: string;
}) {
  const [note, setNote] = useState('');
  const { busy, error, run } = useAction(after);
  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1 text-[14px] font-semibold">
        {noteLabel}
        <textarea
          rows={2}
          value={note}
          maxLength={500}
          onChange={(e) => setNote(e.target.value)}
          className={area}
        />
      </label>
      <Err error={error} />
      <div className="flex flex-wrap gap-2">
        {actions.map((a) => (
          <button
            key={a.label}
            type="button"
            disabled={busy || ((noteRequired === 'always' || a.needsNote) && !note.trim())}
            className={a.tone === 'danger' ? danger : a.tone === 'secondary' ? secondary : primary}
            onClick={() =>
              run(() =>
                adminBff(a.endpoint, { json: { ...a.body, note: note.trim() || undefined } }),
              )
            }
          >
            {a.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** UI-A4 "บันทึกการติดตาม". */
export function FollowUpForm({ needId }: { needId: string }) {
  const [open, setOpen] = useState(false);
  const [channel, setChannel] = useState<'PHONE' | 'LINE' | 'COORDINATOR'>('PHONE');
  const [note, setNote] = useState('');
  const { busy, error, run } = useAction();
  const t = th.admin.overdue;
  if (!open)
    return (
      <button
        type="button"
        className={cn(secondary, 'min-h-[36px] whitespace-nowrap px-3 text-[13px]')}
        onClick={() => setOpen(true)}
      >
        {t.log}
      </button>
    );
  return (
    <form
      className="flex flex-col gap-1"
      onSubmit={(e) => {
        e.preventDefault();
        void run(async () => {
          await adminBff('/admin/follow-ups', { json: { needId, channel, note: note.trim() } });
          setOpen(false);
          setNote('');
        });
      }}
    >
      <select
        aria-label="ช่องทาง"
        value={channel}
        onChange={(e) => setChannel(e.target.value as typeof channel)}
        className="min-h-touch rounded-md border border-border bg-surface px-2"
      >
        {(Object.keys(t.channel) as (keyof typeof t.channel)[]).map((c) => (
          <option key={c} value={c}>
            {t.channel[c]}
          </option>
        ))}
      </select>
      <input
        aria-label="บันทึก"
        value={note}
        maxLength={500}
        onChange={(e) => setNote(e.target.value)}
        className="min-h-touch rounded-md border border-border px-2"
      />
      <Err error={error} />
      <button className={primary} disabled={busy || !note.trim()}>
        {t.save}
      </button>
    </form>
  );
}
