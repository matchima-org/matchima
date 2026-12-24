'use client';
import {
  LIVE_REPORT_REASON_LABEL,
  type LiveHostActionInput,
  type LiveHostView,
  type LivePersonView,
} from '@matchima/shared';
import { useRef, useState } from 'react';
import { Avatar } from '@/components/board/author';
import * as s from '@/components/board/styles';
import { live as t } from '@/i18n/th-live';
import { cn } from '@/lib/cn';
import { clockTime } from '@/lib/live/text';
import { thaiNum } from '@/lib/thai-num';
import * as l from './styles';

/** One box of the host's column. After a press takes its row away, the focus goes to the box and not to nowhere. */
function Box({
  title,
  testid,
  children,
}: {
  title: string;
  testid: string;
  children: (act: (work: Promise<unknown>) => void) => React.ReactNode;
}) {
  const box = useRef<HTMLElement>(null);
  return (
    <section
      ref={box}
      tabIndex={-1}
      aria-label={title}
      data-testid={testid}
      className={cn(s.side, 'focus:outline-none')}
    >
      <h2 className={s.sideTitle}>{title}</h2>
      {children(
        (work) =>
          void work.then(() => {
            if (document.activeElement === document.body) box.current?.focus();
          }),
      )}
    </section>
  );
}

const none = (text: string) => <p className={s.meta}>{text}</p>;

/**
 * The right column of มุมมองผู้ดูแลห้อง (MC-Live-Host): raised hands, the stage, what listeners reported. Every button
 * asks the api, which checks who presses it and tells the sound server; nothing here is a rule by itself.
 */
export function HostPanels({
  view,
  stage,
  me,
  mics,
  act,
  acknowledge,
}: {
  view: LiveHostView;
  /** Everyone on the stage. */
  stage: LivePersonView[];
  me: string;
  mics: ReadonlyMap<string, boolean>;
  act: (v: LiveHostActionInput) => Promise<boolean>;
  acknowledge: (report: string) => Promise<boolean>;
}) {
  const h = t.hostRoom;
  const [asking, setAsking] = useState<string | null>(null);
  const others = stage.filter((p) => p.id !== me);
  return (
    <>
      <Box title={h.hands(thaiNum(view.hands.length))} testid="hands">
        {(run) =>
          view.hands.length
            ? view.hands.map((p) => (
                <div key={p.id} className={l.queueRow}>
                  <Avatar name={p.name} />
                  <span className="flex min-w-[96px] flex-1 flex-col">
                    <span className="break-words">{p.name}</span>
                    <span className={s.meta}>
                      {p.invited && `${h.invited} · `}
                      {h.handAt(clockTime(p.at))}
                    </span>
                  </span>
                  <button
                    type="button"
                    aria-label={h.of(h.allow, p.name)}
                    onClick={() => run(act({ action: 'ALLOW', person: p.id }))}
                    className={s.btnSm}
                  >
                    {h.allow}
                  </button>
                  <button
                    type="button"
                    aria-label={h.of(h.decline, p.name)}
                    onClick={() => run(act({ action: 'DECLINE', person: p.id }))}
                    className={s.btnGhostSm}
                  >
                    {h.decline}
                  </button>
                </div>
              ))
            : none(h.noHands)
        }
      </Box>

      <Box title={h.stage} testid="speakers">
        {(run) => (
          <>
            {others.length
              ? others.map((p) => {
                  const mic = mics.get(p.id) ?? p.mic;
                  return (
                    <div key={p.id} className={l.queueRow}>
                      <Avatar name={p.name} />
                      <span className="flex min-w-[96px] flex-1 flex-col">
                        <span className="break-words">{p.name}</span>
                        <span className={s.meta}>
                          {t.room.seat[p.seat]} · {mic ? t.room.micOn : t.room.micOff}
                        </span>
                      </span>
                      <button
                        type="button"
                        aria-label={h.of(h.mute, p.name)}
                        disabled={!mic}
                        onClick={() => run(act({ action: 'MUTE', person: p.id }))}
                        className={s.btnGhostSm}
                      >
                        {h.mute}
                      </button>
                      {/* a host cannot send another host down or out; the api refuses it too */}
                      {p.seat === 'SPEAKER' &&
                        (asking === p.id ? (
                          <span role="group" aria-label={h.ask.remove(p.name)} className={s.row}>
                            <span>{h.ask.remove(p.name)}</span>
                            <button
                              type="button"
                              // the question takes the place of the button that was just pressed
                              autoFocus
                              onClick={() => {
                                setAsking(null);
                                run(act({ action: 'REMOVE', person: p.id }));
                              }}
                              className={cn(s.btnSm, 'bg-alert')}
                            >
                              {h.ask.removeYes}
                            </button>
                            <button
                              type="button"
                              onClick={() => setAsking(null)}
                              className={s.btnGhostSm}
                            >
                              {h.ask.no}
                            </button>
                          </span>
                        ) : (
                          <>
                            <button
                              type="button"
                              aria-label={h.of(h.down, p.name)}
                              onClick={() => run(act({ action: 'DOWN', person: p.id }))}
                              className={s.btnGhostSm}
                            >
                              {h.down}
                            </button>
                            <button
                              type="button"
                              aria-label={h.of(h.remove, p.name)}
                              onClick={() => setAsking(p.id)}
                              className={s.btnGhostSm}
                            >
                              {h.remove}
                            </button>
                          </>
                        ))}
                    </div>
                  );
                })
              : none(h.noSpeakers)}
            <p className={s.meta}>{h.logged}</p>
          </>
        )}
      </Box>

      <Box title={h.reports(thaiNum(view.reports.length))} testid="reports">
        {(run) =>
          view.reports.length
            ? view.reports.map((r) => {
                const about = h.about(LIVE_REPORT_REASON_LABEL[r.reason], r.name);
                return (
                  <div key={r.id} className={l.queueRow}>
                    <span className="flex min-w-[140px] flex-1 flex-col">
                      <span className="break-words">{about}</span>
                      <span className={s.meta}>{clockTime(r.at)}</span>
                    </span>
                    <button
                      type="button"
                      aria-label={h.of(h.ack, about)}
                      onClick={() => run(acknowledge(r.id))}
                      className={s.btnGhostSm}
                    >
                      {h.ack}
                    </button>
                  </div>
                );
              })
            : none(h.noReports)
        }
      </Box>
    </>
  );
}
