'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { board as t } from '@/i18n/th-board';
import { loginHref, threadHref } from '@/lib/board/text';
import { bff, BffError } from '@/lib/bff-client';
import { cn } from '@/lib/cn';
import { ReportDialog } from './report-dialog';
import * as s from './styles';

const pressed = 'border-kasaya bg-ground text-kasaya-deep hover:text-kasaya-deep';

/** A mark of the member's own that goes on and off. No number stands beside it (owner decision 8). */
function Mark({
  path,
  on: first,
  labels,
  back,
}: {
  path: string;
  on: boolean;
  labels: { off: string; on: string };
  /** Where to return after signing in again. */
  back: string;
}) {
  const router = useRouter();
  const [on, setOn] = useState(first);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <>
      <button
        type="button"
        aria-pressed={on}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError('');
          try {
            setOn((await bff<{ on: boolean }>(path, { method: on ? 'DELETE' : 'POST' })).on);
          } catch (e) {
            if (e instanceof BffError && e.status === 401) return router.push(loginHref(back));
            setError(e instanceof BffError ? e.message : t.errors.generic);
          } finally {
            setBusy(false);
          }
        }}
        className={cn(s.btnGhostSm, on && pressed)}
      >
        {on ? labels.on : labels.off}
      </button>
      {error && (
        <span role="alert" className="text-[14px] text-alert">
          {error}
        </span>
      )}
    </>
  );
}

function CopyLink({ href }: { href: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard?.writeText(new URL(href, location.origin).toString()).then(
          () => {
            setDone(true);
            setTimeout(() => setDone(false), 2000);
          },
          () => undefined,
        );
      }}
      className={s.btnGhostSm}
    >
      <span aria-live="polite">{done ? t.thread.copied : t.thread.copy}</span>
    </button>
  );
}

/**
 * Buttons under a thread or a reply (MC-Board-Thread). A visitor gets only "คัดลอกลิงก์" on the thread and nothing on
 * a reply (MC-Board-Thread-Guest); on one's own words there is nothing to rejoice at or to report.
 */
export function PostActions({
  id,
  threadId,
  kind,
  member,
  mine,
  anumodana,
  saved = false,
  reported,
}: {
  id: string;
  threadId: string;
  kind: 'THREAD' | 'REPLY';
  member: boolean;
  mine: boolean;
  anumodana: boolean;
  saved?: boolean;
  reported: boolean;
}) {
  const href = threadHref(threadId);
  if (!member && kind === 'REPLY') return null;
  return (
    <div className={s.row}>
      {member && !mine && (
        <Mark
          path={`/board/posts/${id}/anumodana`}
          on={anumodana}
          labels={{ off: t.thread.anumodana, on: t.thread.anumodanaOn }}
          back={href}
        />
      )}
      {kind === 'THREAD' ? (
        <>
          {member && (
            <Mark
              path={`/board/posts/${id}/save`}
              on={saved}
              labels={{ off: t.thread.save, on: t.thread.saved }}
              back={href}
            />
          )}
          <CopyLink href={href} />
        </>
      ) : (
        <button
          type="button"
          onClick={() => document.getElementById('reply-text')?.focus()}
          className={s.btnGhostSm}
        >
          {t.thread.answer}
        </button>
      )}
      {member && !mine && <ReportDialog id={id} reported={reported} back={href} />}
    </div>
  );
}
