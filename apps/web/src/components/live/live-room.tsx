'use client';
import { BOARD_ROOM_LABEL, type LiveRoomCard } from '@matchima/shared';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Crumbs } from '@/components/board/crumbs';
import * as s from '@/components/board/styles';
import { TagRows } from '@/components/board/tag-rows';
import { IconHand, IconMic, IconMicOff } from '@/components/ui/icons';
import { live as t } from '@/i18n/th-live';
import { loginHref } from '@/lib/board/text';
import { cn } from '@/lib/cn';
import { backTo } from '@/lib/focus';
import { inLine } from '@/lib/live/sound';
import { graceTime, LIVE_HOME, liveHref, onStage, openFor } from '@/lib/live/text';
import { thaiNum } from '@/lib/thai-num';
import { LiveChip, RoomChips, RoomPeople } from './frame';
import { HostPanels } from './host-panels';
import { JoinDialog } from './join-dialog';
import { OpenElsewhere } from './open-elsewhere';
import { HandoverDialog, ReportDialog } from './person-dialogs';
import { Reminder } from './reminder';
import { Audience, Stage } from './stage';
import * as l from './styles';
import { type LiveRoomNow, useLiveRoom } from './use-live-room';

/** Boxes the server has drawn: the note on recording, the short rules, the hotlines. */
export interface RoomParts {
  note: React.ReactNode;
  rules: React.ReactNode;
  help: React.ReactNode;
}

const title = 'break-words text-[26px] md:text-[30px]';
const crumbs = (last: string): [string, string?][] => [[t.title, LIVE_HOME], [last]];

/**
 * One room that is open or planned (MC-Live-Room, MC-Live-Host). Opening the page of an open room is coming in; a page
 * that was there before the room opened, and a room its host has yet to open, wait for a press. A full room that would
 * not let this member in is not tried: the page says "ห้องเต็ม" and waits too.
 */
export function LiveRoom({
  room,
  member,
  parts,
}: {
  room: LiveRoomCard;
  member: boolean;
  parts: RoomParts;
}) {
  const [inside, setInside] = useState<'arrived' | 'pressed' | 'opening' | null>(
    member && room.status === 'LIVE' && !room.shut ? 'arrived' : null,
  );
  if (inside)
    return (
      <Inside
        room={room}
        parts={parts}
        opening={inside === 'opening'}
        takeFocus={inside !== 'arrived'}
      />
    );
  return (
    <>
      <Crumbs items={crumbs(room.title)} />
      {parts.note}
      <div className={s.grid2}>
        <section aria-labelledby="room" className={cn(s.card, 'gap-[18px] md:gap-[18px]')}>
          <div className={s.row}>
            <RoomChips room={room} />
          </div>
          <h1 id="room" className={title}>
            {room.title}
          </h1>
          <TagRows tags={room.tags} lead={t.room.sutta} />
          <RoomPeople room={room} />
          <Door room={room} member={member} enter={setInside} />
        </section>
        <aside className={s.col} aria-label={t.rulesTitle}>
          {parts.rules}
          {parts.help}
        </aside>
      </div>
    </>
  );
}

/** What someone who is not inside may do: sign in, come in, open the room as its host, or ask to be told. */
function Door({
  room,
  member,
  enter,
}: {
  room: LiveRoomCard;
  member: boolean;
  enter: (how: 'pressed' | 'opening') => void;
}) {
  if (room.status === 'LIVE' && member && room.shut)
    // MC-Live: the button that cannot be pressed. No waiting list: the page shows the way in again once a place is free.
    return (
      <button
        type="button"
        disabled
        className={cn(s.btnGhost, 'cursor-not-allowed self-start opacity-55')}
      >
        {t.full}
      </button>
    );
  if (room.status === 'LIVE')
    return member ? (
      <button type="button" onClick={() => enter('pressed')} className={cn(s.btn, 'self-start')}>
        {t.enter}
      </button>
    ) : (
      <div className="flex flex-col items-start gap-3">
        <p className="text-[14px] md:text-[15px]">
          <b className="block">{t.room.signIn.title}</b>
          {t.room.signIn.body}
        </p>
        <Link href={loginHref(liveHref(room.id))} prefetch={false} className={s.btn}>
          {t.room.signIn.cta}
        </Link>
      </div>
    );
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-[14px] md:text-[15px]">{room.canOpen ? t.room.openHelp : t.room.notYet}</p>
      {room.canOpen ? (
        <button type="button" onClick={() => enter('opening')} className={s.btn}>
          {t.room.open}
        </button>
      ) : (
        <Reminder
          id={room.id}
          title={room.title}
          first={room.reminder}
          member={member}
          next={liveHref(room.id)}
        />
      )}
    </div>
  );
}

function Inside({
  room,
  parts,
  opening,
  takeFocus,
}: {
  room: LiveRoomCard;
  parts: RoomParts;
  opening: boolean;
  /** The button that led here is gone, so the focus goes to the title. */
  takeFocus: boolean;
}) {
  const r = useLiveRoom(room.id, opening);
  const { visit, state, sound } = r;
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (takeFocus) head.current?.focus();
  }, [takeFocus]);
  const isOut = visit.at === 'out';
  // Until the first answer the page already has the shape it will have for a host of this room.
  const host = state ? !!state.host : room.canOpen;
  const me = state?.me ?? null;
  const people = useMemo(() => state?.people ?? [], [state]);
  const stage = useMemo(() => people.filter(onStage), [people]);
  const audience = useMemo(() => people.filter((p) => !onStage(p)), [people]);
  const listeners = state?.listeners ?? 0;

  const main = (
    <div className={s.col}>
      <section aria-labelledby="room" className={cn(s.card, 'gap-[18px] md:gap-[18px]')}>
        <div className={s.row}>
          {state || !opening ? <LiveChip /> : null}
          <span className={s.chip}>{BOARD_ROOM_LABEL[room.room]}</span>
          {state && (
            <span className={cn(s.meta, 'ml-auto')}>{t.room.openFor(openFor(state.openFor))}</span>
          )}
        </div>
        <h1 id="room" ref={head} tabIndex={-1} className={cn(title, 'focus:outline-none')}>
          {room.title}
        </h1>
        <TagRows tags={room.tags} lead={t.room.sutta} newTab />
        {state && !isOut && (
          <>
            <h2 className={s.sideTitle}>{t.room.stage(thaiNum(stage.length))}</h2>
            <Stage people={stage} me={me?.id} mics={sound.mics} talking={sound.talking} />
            <h2 className={s.sideTitle}>{t.room.audience(thaiNum(listeners))}</h2>
            {audience.length > 0 && (
              <Audience people={audience} me={me?.id} label={t.room.audience(thaiNum(listeners))} />
            )}
            {listeners > audience.length && (
              <p className={s.meta}>{t.room.more(thaiNum(listeners - audience.length))}</p>
            )}
          </>
        )}
      </section>
      {isOut ? <Outcome r={r} room={room} /> : <Bar r={r} host={host} />}
      {host && state?.host && !isOut && (
        <p className={s.meta}>{t.hostRoom.grace(graceTime(state.host.graceSeconds))}</p>
      )}
    </div>
  );

  // One shape for both views: when a room changes hands, the bar with its messages and the focus stays as it is.
  const hosting = host && !isOut;
  return (
    <>
      <Crumbs items={crumbs(hosting ? `${room.title} · ${t.hostRoom.view}` : room.title)} />
      {!hosting && parts.note}
      <div className={hosting ? l.hostGrid : s.grid2}>
        {main}
        <aside className={s.col} aria-label={hosting ? t.hostRoom.view : t.rulesTitle}>
          {hosting && state?.host && me && (
            <HostPanels
              view={state.host}
              stage={stage}
              me={me.id}
              mics={sound.mics}
              act={r.host}
              acknowledge={r.acknowledge}
            />
          )}
          {/* the host boards draw neither note nor hotlines; the owner wants both on every page (decision 13) */}
          {hosting ? parts.note : parts.rules}
          {parts.help}
        </aside>
      </div>
    </>
  );
}

/** The bar under the stage (.lv-bar): of a listener, of someone on the stage, or of the host. */
function Bar({ r, host }: { r: LiveRoomNow; host: boolean }) {
  const { visit, state, sound } = r;
  const [asking, setAsking] = useState(false);
  const [device, setDevice] = useState<string>();
  const opener = useRef<HTMLButtonElement>(null);
  const me = state?.me ?? null;
  const inside = visit.at === 'in' && !!me;
  const speaker = me?.seat === 'SPEAKER';
  const people = state?.people.filter((p) => p.id !== me?.id) ?? [];

  const says = r.notice || (inside ? (sound.reconnecting ? t.status.reconnecting : '') : r.waiting);
  const micLabel = sound.mic ? t.room.myMicOn : t.room.myMicOff;
  const MicIcon = sound.mic ? IconMic : IconMicOff;
  // a host confirms the three lines before the first word, like everyone who speaks
  const first = host && !me?.confirmed;

  return (
    <div role="group" aria-label={t.room.actions} className={l.bar} data-testid="room-bar">
      <p role="status" className={says ? 'w-full text-[14px]' : 'sr-only'}>
        {says}
      </p>
      {r.error && !asking && (
        <p role="alert" className="w-full text-[14px] text-alert">
          {r.error}
        </p>
      )}
      {sound.blocked && (
        <p className="flex w-full flex-wrap items-center gap-[10px] text-[14px]">
          {t.sound.blocked}
          <button type="button" onClick={() => void r.play()} className={s.btnSm}>
            {t.sound.play}
          </button>
        </p>
      )}

      {!host && (
        <Link href={LIVE_HOME} prefetch={false} className={s.btnGhostSm}>
          {t.room.leave}
        </Link>
      )}
      {inside && !host && !speaker && (
        <button
          ref={opener}
          type="button"
          onClick={() => {
            if (me.hand) void r.lower();
            else if (me.confirmed) void r.raise(false);
            else setAsking(true);
          }}
          className={cn(me.hand ? s.btnGhostSm : s.btnSm, 'gap-[6px]')}
        >
          <IconHand size={18} />
          {me.hand ? t.room.lower : t.room.raise}
        </button>
      )}
      {inside &&
        (host || speaker ? (
          <button
            ref={host ? opener : undefined}
            type="button"
            data-testid="my-mic"
            disabled={!first && !sound.maySpeak}
            onClick={() => (first ? setAsking(true) : void r.mic(!sound.mic, device))}
            className={cn(sound.mic ? s.btnSm : s.btnGhostSm, 'gap-[6px]')}
          >
            <MicIcon size={18} />
            {first || sound.maySpeak ? micLabel : t.room.micWait}
          </button>
        ) : (
          <button
            type="button"
            disabled
            data-testid="my-mic"
            className={cn(s.btnGhostSm, 'gap-[6px] disabled:opacity-50')}
          >
            <IconMic size={18} />
            {t.room.micLocked}
          </button>
        ))}

      {inside && host && state?.host && (
        <>
          <button
            type="button"
            onClick={() => void r.host({ action: 'MUTE_ALL' })}
            className={s.btnGhostSm}
          >
            {t.hostRoom.muteAll}
          </button>
          <HandoverDialog
            others={state.host.others}
            error={r.error}
            onSend={(person) => r.host({ action: 'HANDOVER', person })}
          />
          <CloseRoom onClose={() => void r.host({ action: 'CLOSE' })} />
        </>
      )}
      {inside && !host && <ReportDialog people={people} error={r.error} onSend={r.report} />}

      <JoinDialog
        open={asking}
        onOpenChange={setAsking}
        returnTo={opener}
        host={host}
        error={r.error}
        onSend={async (id) => {
          setDevice(id);
          const ok = host ? await r.confirmHost() : await r.raise(true);
          if (!ok) return;
          setAsking(false);
          if (host) await r.mic(true, id);
        }}
      />
    </div>
  );
}

/** ปิดห้อง: asks once, in place. */
function CloseRoom({ onClose }: { onClose: () => void }) {
  const h = t.hostRoom;
  const [asking, setAsking] = useState(false);
  const asker = useRef<HTMLButtonElement>(null);
  if (!asking)
    return (
      <button
        ref={asker}
        type="button"
        onClick={() => setAsking(true)}
        className={cn(s.btnSm, 'ml-auto bg-alert')}
      >
        {h.close}
      </button>
    );
  return (
    <span role="group" aria-label={h.ask.close} className={cn(s.row, 'ml-auto')}>
      <span className="text-[14px]">{h.ask.close}</span>
      <button
        type="button"
        // the question takes the place of the button that was just pressed
        autoFocus
        onClick={onClose}
        className={cn(s.btnSm, 'bg-alert')}
      >
        {h.ask.closeYes}
      </button>
      <button
        type="button"
        onClick={() => backTo(asker, () => setAsking(false))}
        className={s.btnGhostSm}
      >
        {h.ask.no}
      </button>
    </span>
  );
}

/** Not in the room any more, and why. Never a page that just stands still. */
function Outcome({ r, room }: { r: LiveRoomNow; room: LiveRoomCard }) {
  const { visit } = r;
  if (visit.at !== 'out') return null;
  if (visit.why === 'unsupported') return <OpenElsewhere title={visit.message} />;
  return (
    <div className={l.bar} data-testid="out">
      <p role="alert" className="w-full text-[15px] font-bold">
        {visit.message}
      </p>
      {visit.why === 'signedOut' ? (
        <Link href={loginHref(liveHref(room.id))} prefetch={false} className={s.btnSm}>
          {t.out.login}
        </Link>
      ) : (
        visit.why !== 'removed' && (
          <button type="button" onClick={r.again} className={s.btnSm}>
            {t.out.again}
          </button>
        )
      )}
      <Link href={LIVE_HOME} prefetch={false} className={s.btnGhostSm}>
        {t.out.others}
      </Link>
      {visit.why === 'lost' && inLine(navigator.userAgent) && (
        <OpenElsewhere title={t.unsupported.title} />
      )}
    </div>
  );
}
