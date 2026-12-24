'use client';
import {
  LIVE_REPORT_REASON_LABEL,
  LIVE_REPORT_REASONS,
  type LivePersonView,
  type LiveReportInput,
  type LiveReportReason,
} from '@matchima/shared';
import { useState } from 'react';
import { Select } from '@/components/board/select';
import { Reasons, Sheet } from '@/components/board/sheet';
import * as s from '@/components/board/styles';
import { live as t } from '@/i18n/th-live';
import { cn } from '@/lib/cn';

const alert = (text: string) =>
  text && (
    <span role="alert" className="text-[14px] text-alert">
      {text}
    </span>
  );

/**
 * แจ้งผู้ดูแลห้อง (owner decision 8): one person in the room and one reason, in the window of the board that reports a
 * thread. No free text; nobody is told who reported.
 */
export function ReportDialog({
  people,
  error,
  onSend,
}: {
  /** Everyone in the room but the member, the stage first. */
  people: LivePersonView[];
  error: string;
  onSend: (v: LiveReportInput) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [person, setPerson] = useState('');
  const [reason, setReason] = useState<LiveReportReason | null>(null);
  const [missing, setMissing] = useState('');
  const [failed, setFailed] = useState(false);

  const send = async () => {
    setFailed(false);
    if (!people.some((p) => p.id === person)) return setMissing(t.report.pickWho);
    if (!reason) return setMissing(t.report.pick);
    if (!(await onSend({ person, reason }))) return setFailed(true);
    setOpen(false);
    setPerson('');
    setReason(null);
  };
  return (
    <Sheet
      trigger={
        <button type="button" className={cn(s.btnGhostSm, 'ml-auto')}>
          {t.room.tell}
        </button>
      }
      open={open}
      onOpenChange={(x) => {
        setOpen(x);
        setMissing('');
        setFailed(false);
      }}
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
        {people.length ? (
          <label className={s.field}>
            <span className={s.fieldLabel}>{t.report.who}</span>
            <Select
              value={person}
              onChange={(e) => {
                setPerson(e.target.value);
                setMissing('');
              }}
            >
              <option value="" disabled>
                {t.report.pickWho}
              </option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {t.room.seat[p.seat]}
                </option>
              ))}
            </Select>
          </label>
        ) : (
          <p className="text-[14px]">{t.report.nobody}</p>
        )}
        <Reasons
          legend={t.report.pick}
          reasons={LIVE_REPORT_REASONS}
          labels={LIVE_REPORT_REASON_LABEL}
          value={reason}
          onChange={(r) => {
            setReason(r);
            setMissing('');
          }}
        />
        {alert(missing || (failed ? error : ''))}
        <div className="flex flex-wrap justify-end gap-[10px]">
          <button type="button" onClick={() => setOpen(false)} className={s.btnGhostSm}>
            {t.report.cancel}
          </button>
          <button type="submit" disabled={!people.length} className={s.btnSm}>
            {t.report.send}
          </button>
        </div>
      </form>
    </Sheet>
  );
}

/** ส่งต่อให้ผู้ดูแลอีกคน: only someone who holds the role and is in the room (owner decision 3). */
export function HandoverDialog({
  others,
  error,
  onSend,
}: {
  others: { id: string; name: string }[];
  error: string;
  onSend: (person: string) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [person, setPerson] = useState('');
  const [failed, setFailed] = useState(false);
  const ready = others.some((p) => p.id === person);
  return (
    <Sheet
      trigger={
        <button type="button" className={s.btnGhostSm}>
          {t.hostRoom.handover}
        </button>
      }
      open={open}
      onOpenChange={(x) => {
        setOpen(x);
        setFailed(false);
      }}
      title={t.hostRoom.handTo.title}
      lead={t.hostRoom.handTo.lead}
      close={t.hostRoom.handTo.close}
    >
      <form
        noValidate
        className="flex flex-col gap-[14px]"
        onSubmit={(e) => {
          e.preventDefault();
          if (!ready) return;
          void onSend(person).then((ok) => (ok ? setOpen(false) : setFailed(true)));
        }}
      >
        {others.length ? (
          <Reasons
            legend={t.hostRoom.handTo.title}
            reasons={others.map((p) => p.id)}
            labels={Object.fromEntries(others.map((p) => [p.id, p.name]))}
            value={ready ? person : null}
            onChange={setPerson}
          />
        ) : (
          <p className="text-[14px]">{t.hostRoom.handTo.none}</p>
        )}
        {alert(failed ? error : '')}
        <div className="flex flex-wrap justify-end gap-[10px]">
          <button type="button" onClick={() => setOpen(false)} className={s.btnGhostSm}>
            {t.hostRoom.handTo.cancel}
          </button>
          <button type="submit" disabled={!ready} className={s.btnSm}>
            {t.hostRoom.handTo.send}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
