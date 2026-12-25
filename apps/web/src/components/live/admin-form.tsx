'use client';
import {
  BOARD_ROOM_LABEL,
  BOARD_ROOMS,
  type BoardTagInput,
  type LiveAdminRoom,
  type LiveHostRow,
  LIVE_TEXT_LIMITS,
  type LiveMemberRef,
  LiveRoomInput,
} from '@matchima/shared';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { type PickerKind, usePicker } from '@/components/board/picker';
import { Select } from '@/components/board/select';
import { useSuttaPicker } from '@/components/board/sutta-picker';
import { live } from '@/i18n/th-live';
import { adminBff, BffError } from '@/lib/bff-client';
import { cn } from '@/lib/cn';
import { thaiDate } from '@/lib/format';
import { fromField, toField } from '@/lib/live/text';

const t = live.admin;
const f = t.form;
const words = (e: unknown) => (e instanceof BffError ? e.message : live.errors.generic);

/** 38px high as on the board; 44px and 16px letters where fingers and phones are. */
const input =
  'min-h-[38px] w-full rounded-[8px] border border-line bg-surface px-[10px] text-[14px] text-ink placeholder:text-ink-muted placeholder:opacity-100 max-lg:min-h-touch max-lg:text-[16px]';
/** "บันทึกตาราง", "แต่งตั้ง": the filled button of MC-Admin-*. */
export const save =
  "relative inline-flex min-h-[34px] items-center self-start rounded-[8px] bg-kasaya-deep px-3 text-[13px] font-semibold text-surface after:absolute after:-inset-y-[5px] after:inset-x-0 after:content-[''] disabled:opacity-50";
export const plain =
  "relative inline-flex min-h-[34px] items-center whitespace-nowrap rounded-[8px] border border-line bg-surface px-3 text-[13px] font-semibold text-ink no-underline after:absolute after:-inset-y-[5px] after:inset-x-0 after:content-[''] hover:border-kasaya-deep hover:text-ink disabled:opacity-50";

const MEMBERS: PickerKind<LiveMemberRef> = {
  load: (term) => adminBff<LiveMemberRef[]>(`/admin/live/members?q=${encodeURIComponent(term)}`),
  key: (x) => x.id,
  // names are not unique; the day they joined tells two members apart
  lines: (x) => [x.name, t.find.since(thaiDate(x.since))],
  min: LIVE_TEXT_LIMITS.searchMin,
  testid: 'member-popup',
  words: t.find,
};

/** Keys of a field with a list under it. Enter chooses from the list and never sends the form around it. */
const inList =
  (picker: { onKeyDown(e: React.KeyboardEvent): boolean }) => (e: React.KeyboardEvent) => {
    if (picker.onKeyDown(e) || e.key === 'Enter') e.preventDefault();
  };

/** Finds one member by ชื่อที่แสดง. */
export function MemberField({ id, onPick }: { id: string; onPick: (m: LiveMemberRef) => void }) {
  const [text, setText] = useState('');
  const picker = usePicker(MEMBERS, text.trim() ? text : null, (m) => {
    setText('');
    onPick(m);
  });
  return (
    <>
      <input
        id={id}
        type="text"
        role="combobox"
        autoComplete="off"
        aria-expanded={picker.open}
        {...picker.aria}
        placeholder={t.find.hint}
        maxLength={LIVE_TEXT_LIMITS.search}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={inList(picker)}
        onBlur={picker.close}
        className={input}
      />
      {picker.popup}
    </>
  );
}

/** One line of a form in /admin/live: its name, what is chosen or typed, and what is wrong with it. */
export function Field({
  id,
  name,
  error,
  children,
}: {
  id: string;
  name: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1 text-[12px] text-ink-muted">
      <label htmlFor={id}>{name}</label>
      {children}
      {error && (
        <span role="alert" id={`${id}-error`} className="text-[13px] text-alert">
          {error}
        </span>
      )}
    </div>
  );
}

/** What has been chosen, each with its own ✕. */
function Chosen({ items }: { items: { key: string; text: string; bad?: string; drop(): void }[] }) {
  if (!items.length) return null;
  return (
    <ul className="flex flex-wrap gap-[6px]">
      {items.map((x) => (
        <li
          key={x.key}
          className="inline-flex max-w-full items-center gap-1 rounded-full border border-line bg-ground pl-[10px] text-[13px] text-ink"
        >
          <span className="min-w-0 break-words py-[3px]">
            {x.text}
            {x.bad && <b className="text-alert"> · {x.bad}</b>}
          </span>
          <button
            type="button"
            aria-label={f.remove(x.text)}
            onClick={x.drop}
            className="relative flex h-7 w-7 flex-none items-center justify-center text-ink-muted after:absolute after:-inset-2 after:content-[''] hover:text-ink"
          >
            <span aria-hidden="true">✕</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/**
 * กำหนดห้องใหม่ (MC-Admin-Live), and the same form for a room that has not opened yet. `limit`: how many listeners a room
 * may be given at most, and what the form of a new one starts with (LIVE_ROOM_MAX_LISTENERS, from the api).
 */
export function RoomForm({
  hosts,
  room,
  limit,
}: {
  hosts: LiveHostRow[];
  room: LiveAdminRoom | null;
  limit: number;
}) {
  const router = useRouter();
  const id = useId();
  const [title, setTitle] = useState(room?.title ?? '');
  const [topic, setTopic] = useState<string>(room?.room ?? '');
  const [at, setAt] = useState(room ? toField(room.startsAt) : '');
  const [chosen, setChosen] = useState<LiveMemberRef[]>(room?.hostRefs ?? []);
  const [speakers, setSpeakers] = useState<LiveMemberRef[]>(room?.speakerRefs ?? []);
  const [tags, setTags] = useState<BoardTagInput[]>(room?.tags ?? []);
  const [most, setMost] = useState(String(room?.maxListeners ?? limit));
  const [text, setText] = useState('');
  const [error, setError] = useState<{ field: string; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  const q = text.replace(/^\s*@/, '');
  const suttas = useSuttaPicker(q.trim() ? q : null, (x) => {
    setText('');
    setTags((all) => (all.some((y) => y.label === x.label) ? all : [...all, x]));
  });
  const active = new Set(hosts.map((h) => h.id));
  const free = hosts.filter((h) => !chosen.some((c) => c.id === h.id));

  const submit = async () => {
    if (busy) return;
    setSaved(false);
    const wrong = (field: string, message: string) => {
      setError({ field, message });
      document.getElementById(`${id}-${field}`)?.focus();
    };
    const v = LiveRoomInput.safeParse({
      title,
      room: topic || undefined,
      startsAt: fromField(at),
      hostIds: chosen.map((x) => x.id),
      speakerIds: speakers.map((x) => x.id),
      tags,
      // an empty field is a mistake here, not "the number for every room": what is saved is what is shown
      maxListeners: most.trim() ? Number(most) : Number.NaN,
    });
    if (!v.success) {
      const first = v.error.issues[0]!;
      return wrong(String(first.path[0] ?? 'form'), first.message);
    }
    // The api refuses it too.
    if (v.data.maxListeners! > limit) return wrong('maxListeners', f.mostOver(limit));
    setError(null);
    setBusy(true);
    try {
      await adminBff(room ? `/admin/live/rooms/${room.id}` : '/admin/live/rooms', {
        method: room ? 'PATCH' : 'POST',
        json: v.data,
      });
      setSaved(true);
      if (!room) {
        setTitle('');
        setTopic('');
        setAt('');
        setChosen([]);
        setSpeakers([]);
        setTags([]);
        setMost(String(limit));
      }
      router.refresh();
    } catch (e) {
      setError({ field: 'form', message: words(e) });
      // opened or changed by someone else in the meantime: show what stands there now
      if (e instanceof BffError && e.status === 409) router.refresh();
    } finally {
      setBusy(false);
    }
  };

  /** What a field needs to be found when it is wrong, and what its control needs to say so. */
  const field = (key: string) => ({
    id: `${id}-${key}`,
    error: error?.field === key ? error.message : undefined,
  });
  const control = (key: string) => ({
    id: `${id}-${key}`,
    'aria-invalid': error?.field === key || undefined,
    'aria-describedby': error?.field === key ? `${id}-${key}-error` : undefined,
    className: input,
  });

  return (
    <form
      noValidate
      className="flex flex-col gap-[10px]"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <Field name={f.title} {...field('title')}>
        <input
          type="text"
          placeholder={f.titleHint}
          maxLength={LIVE_TEXT_LIMITS.title}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          {...control('title')}
        />
      </Field>
      <Field name={f.room} {...field('room')}>
        <Select value={topic} onChange={(e) => setTopic(e.target.value)} {...control('room')}>
          <option value="" disabled>
            {f.roomPick}
          </option>
          {BOARD_ROOMS.map((r) => (
            <option key={r} value={r}>
              {BOARD_ROOM_LABEL[r]}
            </option>
          ))}
        </Select>
      </Field>
      <Field name={`${f.at} (${f.zone})`} {...field('startsAt')}>
        <input
          type="datetime-local"
          value={at}
          onChange={(e) => setAt(e.target.value)}
          {...control('startsAt')}
        />
      </Field>
      <Field name={f.hosts} {...field('hostIds')}>
        <Chosen
          items={chosen.map((x) => ({
            key: x.id,
            text: x.name,
            bad: active.has(x.id) ? undefined : f.hostGone,
            drop: () => setChosen(chosen.filter((y) => y.id !== x.id)),
          }))}
        />
        <Select
          value=""
          disabled={!free.length}
          onChange={(e) => {
            const h = hosts.find((x) => x.id === e.target.value);
            if (h) setChosen([...chosen, h]);
          }}
          {...control('hostIds')}
        >
          <option value="">{hosts.length ? f.hostPick : f.hostNone}</option>
          {free.map((h) => (
            <option key={h.id} value={h.id}>
              {h.name} · {t.find.since(thaiDate(h.since))}
            </option>
          ))}
        </Select>
      </Field>
      <Field name={f.speakers} {...field('speakerIds')}>
        <Chosen
          items={speakers.map((x) => ({
            key: x.id,
            text: x.name,
            drop: () => setSpeakers(speakers.filter((y) => y.id !== x.id)),
          }))}
        />
        <MemberField
          id={`${id}-speakerIds`}
          onPick={(m) => setSpeakers((all) => (all.some((y) => y.id === m.id) ? all : [...all, m]))}
        />
      </Field>
      <Field name={f.tags} {...field('tags')}>
        <Chosen
          items={tags.map((x) => ({
            key: x.label,
            text: `@${x.label}`,
            drop: () => setTags(tags.filter((y) => y.label !== x.label)),
          }))}
        />
        <input
          type="text"
          role="combobox"
          autoComplete="off"
          aria-expanded={suttas.open}
          {...suttas.aria}
          placeholder={f.tagHint}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={inList(suttas)}
          onBlur={suttas.close}
          {...control('tags')}
        />
        {suttas.popup}
      </Field>
      <Field name={f.most} {...field('maxListeners')}>
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={limit}
          step={1}
          value={most}
          onChange={(e) => setMost(e.target.value)}
          {...control('maxListeners')}
        />
      </Field>
      <button type="submit" disabled={busy} aria-busy={busy} className={save}>
        {f.save}
      </button>
      <p role="status" className={cn(saved ? 'text-[13px] font-semibold text-bodhi' : 'sr-only')}>
        {saved ? f.saved : ''}
      </p>
      {error?.field === 'form' && (
        <p role="alert" className="text-[13px] text-alert">
          {error.message}
        </p>
      )}
      <p className="text-[12px] text-ink-muted">{f.note}</p>
    </form>
  );
}
