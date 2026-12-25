'use client';
import {
  BOARD_ROOM_LABEL,
  BOARD_ROOMS,
  BOARD_TEXT_LIMITS,
  type BoardConfigView,
  type BoardEditView,
  type BoardRoom,
  type BoardTagInput,
  BoardThreadInput,
  type BoardWriteResult,
  tagsInBody,
} from '@matchima/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { board as t } from '@/i18n/th-board';
import { BOARD_HOME, mineHref, threadHref } from '@/lib/board/text';
import { bff, BffError } from '@/lib/bff-client';
import { cn } from '@/lib/cn';
import { noEnterSend } from '@/lib/forms';
import { thaiNum } from '@/lib/thai-num';
import { AttachZones } from './attach-files';
import { Consents, NO_CONSENT } from './consents';
import { Select } from './select';
import * as s from './styles';
import { SuttaText, type SuttaTextHandle } from './sutta-text';
import { TagRows } from './tag-rows';
import { useAttachments } from './use-attachments';

type Field = 'room' | 'title' | 'body' | 'media' | 'consent' | 'form';

/** ตั้งกระทู้ (MC-Board-New · M · Pad): a new thread, a draft, or a thread a moderator sent back. */
export function ThreadForm({
  config,
  edit,
  start,
}: {
  config: BoardConfigView;
  edit: BoardEditView | null;
  /** A text already tagged, from "ตั้งกระทู้อ้างข้อนี้" in the reading room. */
  start: BoardTagInput | null;
}) {
  const router = useRouter();
  const [room, setRoom] = useState<BoardRoom | ''>(edit?.room ?? '');
  const [title, setTitle] = useState(edit?.title ?? '');
  const [text, setText] = useState(edit?.body ?? (start ? `@${start.label} ` : ''));
  const [tags, setTags] = useState<BoardTagInput[]>(edit?.tags ?? (start ? [start] : []));
  const [consent, setConsent] = useState(NO_CONSENT);
  const [busy, setBusy] = useState<'send' | 'draft' | null>(null);
  const [error, setError] = useState<{ field: Field; message: string } | null>(null);
  const files = useAttachments(config, edit?.media);
  const body = useRef<SuttaTextHandle>(null);
  const live = tagsInBody(text, tags);

  const fail = (field: Field, message: string) => {
    setBusy(null);
    setError({ field, message });
    if (field === 'body') body.current?.focus();
    else if (field === 'room' || field === 'title') document.getElementById(field)?.focus();
    else if (field === 'consent')
      document.querySelector<HTMLInputElement>('#consents input:not(:checked)')?.focus();
  };

  const save = async (submit: boolean) => {
    if (busy) return;
    setError(null);
    if (files.blocked) return fail('media', files.blocked);
    const input = BoardThreadInput.safeParse({
      room: room || null,
      title,
      body: text,
      tags: live,
      media: files.media,
      submit,
      consent,
    });
    if (!input.success) {
      const first = input.error.issues[0]!;
      return fail((first.path[0] as Field | undefined) ?? 'form', first.message);
    }
    setBusy(submit ? 'send' : 'draft');
    try {
      const r = await bff<BoardWriteResult>(edit ? `/board/threads/${edit.id}` : '/board/threads', {
        method: edit ? 'PATCH' : 'POST',
        json: input.data,
      });
      // published at once: show it; waiting or a draft: it stands in กระทู้ของฉัน with what happens next
      router.push(r.status === 'PUBLISHED' ? threadHref(r.threadId) : mineHref('threads'));
      router.refresh();
    } catch (e) {
      if (e instanceof BffError) fail('form', e.status === 401 ? t.errors.signIn : e.message);
      else fail('form', t.errors.generic);
    }
  };

  const message = (field: Field) =>
    error?.field === field && (
      <span role="alert" id={`${field}-error`} className="text-[14px] text-alert">
        {error.message}
      </span>
    );
  const invalid = (field: Field) =>
    error?.field === field
      ? { 'aria-invalid': true, 'aria-describedby': `${field}-error` }
      : undefined;

  return (
    <form
      noValidate
      className={cn(s.card, 'gap-[18px] md:gap-6')}
      onKeyDown={noEnterSend}
      onSubmit={(e) => {
        e.preventDefault();
        void save(true);
      }}
    >
      <div className={s.field}>
        <label htmlFor="room" className={s.fieldLabel}>
          {t.form.room}
        </label>
        <Select
          id="room"
          value={room}
          onChange={(e) => setRoom(e.target.value as BoardRoom | '')}
          {...invalid('room')}
          className={cn(!room && 'text-ink-muted', error?.field === 'room' && 'border-alert')}
        >
          <option value="">{t.form.roomPick}</option>
          {BOARD_ROOMS.map((r) => (
            <option key={r} value={r}>
              {BOARD_ROOM_LABEL[r]}
            </option>
          ))}
        </Select>
        {message('room')}
      </div>
      <div className={s.field}>
        <label htmlFor="title" className={s.fieldLabel}>
          {t.form.heading}
        </label>
        <input
          id="title"
          type="text"
          autoComplete="off"
          value={title}
          maxLength={BOARD_TEXT_LIMITS.title}
          placeholder={t.form.headingHint}
          onChange={(e) => setTitle(e.target.value)}
          {...invalid('title')}
          className={cn(s.input, error?.field === 'title' && 'border-alert')}
        />
        {message('title')}
      </div>
      <div className={s.field}>
        <label htmlFor="body" className={s.fieldLabel}>
          {t.form.text}
        </label>
        <SuttaText
          id="body"
          handle={body}
          text={text}
          tags={tags}
          tall
          placeholder={t.form.textHint}
          invalid={error?.field === 'body'}
          describedBy={error?.field === 'body' ? 'body-error body-help' : 'body-help'}
          onChange={(next, all) => {
            setText(next);
            setTags(all);
          }}
        />
        {message('body')}
        <span id="body-help" className="text-[14px] font-bold text-ink-muted">
          {t.form.tagHelp}
        </span>
      </div>
      <AttachZones a={files} />
      {message('media')}
      {live.length > 0 && (
        <div className={s.field} data-testid="tagged">
          <span className={s.fieldLabel}>{t.form.tagged(thaiNum(live.length))}</span>
          <TagRows tags={live} newTab />
          <span className="text-[14px] font-bold text-ink-muted">{t.form.taggedHelp}</span>
        </div>
      )}
      <Consents value={consent} onChange={setConsent} media={files.any} rules />
      {message('consent')}
      {message('form')}
      <div className={s.row}>
        <button type="submit" disabled={!!busy} aria-busy={busy === 'send'} className={s.btn}>
          {t.form.send}
        </button>
        <button
          type="button"
          disabled={!!busy}
          aria-busy={busy === 'draft'}
          onClick={() => void save(false)}
          className={s.btnGhost}
        >
          {t.form.draft}
        </button>
        <Link href={edit ? mineHref('threads') : BOARD_HOME} className={cn(s.quiet, 'ml-auto')}>
          {t.form.cancel}
        </Link>
      </div>
    </form>
  );
}
