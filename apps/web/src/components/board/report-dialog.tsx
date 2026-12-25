'use client';
import {
  BOARD_REPORT_REASON_LABEL,
  BOARD_REPORT_REASONS,
  BOARD_TEXT_LIMITS,
  BOARD_TEXTS,
  type BoardReportReason,
} from '@matchima/shared';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { board as t } from '@/i18n/th-board';
import { loginHref } from '@/lib/board/text';
import { bff, BffError } from '@/lib/bff-client';
import { cn } from '@/lib/cn';
import { Reasons, Sheet } from './sheet';
import * as s from './styles';

/** "แจ้งตรวจสอบ" (MC-Board-Report): a window from 768px, a sheet from the bottom on phones (-M). */
export function ReportDialog({
  id,
  reported,
  back,
}: {
  id: string;
  reported: boolean;
  back: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(reported);
  const [justSent, setJustSent] = useState(false);
  const [reason, setReason] = useState<BoardReportReason | null>(null);
  const [detail, setDetail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const done = useRef<HTMLSpanElement>(null);
  // The window and its button are gone once it is sent. The line in their place takes the focus: it is read out, and
  // the next Tab goes on from here instead of from the top of the page.
  useEffect(() => {
    if (justSent) done.current?.focus();
  }, [justSent]);

  const send = async () => {
    if (!reason) return setError(t.report.pick);
    setBusy(true);
    setError('');
    try {
      await bff(`/board/posts/${id}/report`, {
        json: { reason, ...(detail.trim() && { detail: detail.trim() }) },
      });
      setSent(true);
      setJustSent(true);
      setOpen(false);
    } catch (e) {
      if (e instanceof BffError && e.status === 401) return router.push(loginHref(back));
      setError(e instanceof BffError ? e.message : t.errors.generic);
    } finally {
      setBusy(false);
    }
  };

  if (sent)
    return (
      <span
        ref={done}
        tabIndex={justSent ? -1 : undefined}
        role={justSent ? 'status' : undefined}
        className={cn(s.meta, 'ml-auto')}
      >
        {justSent ? t.report.done : t.thread.reported}
      </span>
    );
  return (
    <Sheet
      trigger={
        <button type="button" className={cn(s.btnGhostSm, 'ml-auto')}>
          {t.thread.report}
        </button>
      }
      open={open}
      onOpenChange={setOpen}
      title={t.report.title}
      lead={t.report.lead}
      close={t.report.close}
    >
      <form
        noValidate
        className="flex flex-col gap-[14px]"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <Reasons
          legend={t.report.pick}
          reasons={BOARD_REPORT_REASONS}
          labels={BOARD_REPORT_REASON_LABEL}
          value={reason}
          onChange={(r) => {
            setReason(r);
            setError('');
          }}
        />
        <textarea
          aria-label={t.report.detailLabel}
          placeholder={t.report.detail}
          rows={3}
          maxLength={BOARD_TEXT_LIMITS.detail}
          value={detail}
          onChange={(e) => setDetail(e.target.value)}
          className={cn(s.input, 'min-h-[106px] py-3')}
        />
        <p className={cn(s.note, 'block')}>
          {t.report.danger[0]}{' '}
          <a href="tel:1323" className="font-bold text-ink no-underline hover:underline">
            1323
          </a>{' '}
          {t.report.danger[1]}{' '}
          <a href="tel:1669" className="font-bold text-ink no-underline hover:underline">
            1669
          </a>
        </p>
        {error && (
          <span role="alert" className="text-[14px] text-alert">
            {error}
          </span>
        )}
        <div className="flex flex-wrap justify-end gap-[10px]">
          <button type="button" onClick={() => setOpen(false)} className={s.btnGhostSm}>
            {t.report.cancel}
          </button>
          <button type="submit" disabled={busy} aria-busy={busy} className={s.btnSm}>
            {t.report.send}
          </button>
        </div>
      </form>
      <p className={cn(s.meta, 'whitespace-pre-line')}>{BOARD_TEXTS.reporterNotice}</p>
    </Sheet>
  );
}
