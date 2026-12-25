'use client';
import {
  type BoardConfigView,
  type BoardEditView,
  BoardReplyInput,
  type BoardTagInput,
  type BoardWriteResult,
  tagsInBody,
} from '@matchima/shared';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { board as t } from '@/i18n/th-board';
import { threadHref } from '@/lib/board/text';
import { bff, BffError } from '@/lib/bff-client';
import { cn } from '@/lib/cn';
import { noEnterSend } from '@/lib/forms';
import { AttachChips } from './attach-files';
import { Consents, NO_CONSENT } from './consents';
import * as s from './styles';
import { SuttaText, type SuttaTextHandle } from './sutta-text';
import { TagRows } from './tag-rows';
import { useAttachments } from './use-attachments';

/** "ตอบกระทู้" under a thread (MC-Board-Thread); also a reply a moderator sent back (`edit`). */
export function ReplyForm({
  threadId,
  config,
  edit,
  lastPage,
}: {
  threadId: string;
  config: BoardConfigView;
  edit: BoardEditView | null;
  /** Page the new reply will stand on. */
  lastPage: number;
}) {
  const router = useRouter();
  const [text, setText] = useState(edit?.body ?? '');
  const [tags, setTags] = useState<BoardTagInput[]>(edit?.tags ?? []);
  const [consent, setConsent] = useState(NO_CONSENT);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const files = useAttachments(config, edit?.media);
  const area = useRef<SuttaTextHandle>(null);
  const live = tagsInBody(text, tags);

  const send = async () => {
    if (busy) return;
    if (files.blocked) return setError(files.blocked);
    const input = BoardReplyInput.safeParse({
      body: text,
      tags: live,
      media: files.media,
      consent: { ownMedia: consent.ownMedia, noOthers: consent.noOthers },
    });
    if (!input.success) {
      const first = input.error.issues[0]!;
      if (first.path[0] === 'body') area.current?.focus();
      return setError(first.message);
    }
    setBusy(true);
    setError('');
    try {
      const r = await bff<BoardWriteResult>(
        edit ? `/board/replies/${edit.id}` : `/board/threads/${threadId}/replies`,
        { method: edit ? 'PATCH' : 'POST', json: input.data },
      );
      // the page draws a new, empty box (its key changes with `sent`) and says what happened to the reply
      const q = new URLSearchParams({ sent: r.status === 'PUBLISHED' ? 'ok' : 'review' });
      if (lastPage > 1) q.set('page', String(lastPage));
      router.push(
        `${threadHref(threadId)}?${q}${r.status === 'PUBLISHED' ? `#r-${r.id}` : '#reply'}`,
      );
      router.refresh();
      setText('');
      setTags([]);
      setConsent(NO_CONSENT);
      files.clear();
    } catch (e) {
      setError(
        e instanceof BffError ? (e.status === 401 ? t.errors.signIn : e.message) : t.errors.generic,
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      noValidate
      id="reply"
      className={cn(s.card, 'scroll-mt-6')}
      onKeyDown={noEnterSend}
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <h2 className="font-sans text-[14px] font-bold leading-[1.65] md:text-[15px]">
        {edit ? t.reply.fixTitle : t.reply.title}
      </h2>
      {edit?.reviewNote && (
        <p className="break-words rounded-[12px] bg-surface-subtle px-4 py-[14px] text-[14px] text-ink-muted">
          {t.mine.fromModerator(edit.reviewNote)}
        </p>
      )}
      <SuttaText
        id="reply-text"
        handle={area}
        label={t.reply.label}
        text={text}
        tags={tags}
        onChange={(next, all) => {
          setText(next);
          setTags(all);
        }}
      />
      <AttachChips a={files} onTag={() => area.current?.startTag()} />
      <TagRows tags={live} newTab />
      <Consents value={consent} onChange={setConsent} media={files.any} />
      {error && (
        <span role="alert" className="text-[14px] text-alert">
          {error}
        </span>
      )}
      <div className="flex flex-wrap items-center justify-between gap-[10px]">
        <span className={s.meta}>{t.reply.mediaNote}</span>
        <button type="submit" disabled={busy} aria-busy={busy} className={s.btnSm}>
          {t.reply.send}
        </button>
      </div>
    </form>
  );
}
