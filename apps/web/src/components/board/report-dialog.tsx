'use client';
import * as Dialog from '@radix-ui/react-dialog';
import {
  BOARD_REPORT_REASON_LABEL,
  BOARD_REPORT_REASONS,
  BOARD_TEXT_LIMITS,
  BOARD_TEXTS,
  type BoardReportReason,
} from '@matchima/shared';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { board as t } from '@/i18n/th-board';
import { loginHref } from '@/lib/board/text';
import { bff, BffError } from '@/lib/bff-client';
import { cn } from '@/lib/cn';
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
      <span role={justSent ? 'status' : undefined} className={cn(s.meta, 'ml-auto')}>
        {justSent ? t.report.done : t.thread.reported}
      </span>
    );
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className={cn(s.btnGhostSm, 'ml-auto')}>{t.thread.report}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 flex bg-maroon-deep/45 max-md:items-end md:items-start md:justify-center md:overflow-y-auto md:px-5 md:py-[120px]">
          <Dialog.Content className="flex w-full flex-col gap-[14px] bg-surface p-6 text-[15px] shadow-[0_20px_60px_rgba(30,20,22,.25)] focus:outline-none max-md:max-h-[90dvh] max-md:overflow-y-auto max-md:rounded-t-[20px] max-md:pb-[calc(24px+env(safe-area-inset-bottom))] md:max-w-[568px] md:rounded-[20px]">
            <div className="flex items-center justify-between gap-3">
              <Dialog.Title className="text-[21px] md:text-[24px]">{t.report.title}</Dialog.Title>
              <Dialog.Close className="inline-flex min-h-touch items-center text-[14px] text-ink-muted underline hover:text-ink">
                {t.report.close}
              </Dialog.Close>
            </div>
            <Dialog.Description className="text-[14px] text-ink-muted md:text-[15px]">
              {t.report.lead}
            </Dialog.Description>
            <form
              noValidate
              className="flex flex-col gap-[14px]"
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
            >
              <fieldset className="flex flex-col gap-[14px]">
                <legend className="sr-only">{t.report.pick}</legend>
                {BOARD_REPORT_REASONS.map((r) => (
                  <label
                    key={r}
                    className={cn(
                      'flex min-h-[46px] cursor-pointer items-center gap-[10px] rounded-[12px] border px-[14px] py-1 text-[14px] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink md:text-[15px]',
                      reason === r ? 'border-kasaya bg-ground' : 'border-line',
                    )}
                  >
                    <input
                      type="radio"
                      name="reason"
                      value={r}
                      checked={reason === r}
                      onChange={() => {
                        setReason(r);
                        setError('');
                      }}
                      className="h-5 w-5 flex-none appearance-none rounded-full border border-line bg-surface checked:border-[5px] checked:border-kasaya-deep focus-visible:outline-none"
                    />
                    {BOARD_REPORT_REASON_LABEL[r]}
                  </label>
                ))}
              </fieldset>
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
                <Dialog.Close className={s.btnGhostSm}>{t.report.cancel}</Dialog.Close>
                <button type="submit" disabled={busy} aria-busy={busy} className={s.btnSm}>
                  {t.report.send}
                </button>
              </div>
            </form>
            <p className={cn(s.meta, 'whitespace-pre-line')}>{BOARD_TEXTS.reporterNotice}</p>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
