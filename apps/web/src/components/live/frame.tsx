import {
  BOARD_ROOM_LABEL,
  boardEnabled,
  LIVE_RULES,
  LIVE_TEXTS,
  type LiveRoomCard,
} from '@matchima/shared';
import * as s from '@/components/board/styles';
import { live as t } from '@/i18n/th-live';
import { cn } from '@/lib/cn';
import { dayAndTime, names } from '@/lib/live/text';
import { thaiNum } from '@/lib/thai-num';
import * as l from './styles';

/** "กำลังสด", with the red dot of the boards. */
export function LiveChip() {
  return (
    <span className={l.liveChip}>
      <span aria-hidden="true" className="h-2 w-2 rounded-full bg-alert" />
      {t.chip.live}
    </span>
  );
}

/** First line of a room: open now, over, or when it is planned, the topic it belongs to, and "ห้องเต็ม". */
export function RoomChips({
  room,
}: {
  room: Pick<LiveRoomCard, 'status' | 'room' | 'startsAt' | 'full'>;
}) {
  return (
    <>
      {room.status === 'LIVE' ? (
        <LiveChip />
      ) : (
        <span className={s.chip}>
          <time dateTime={room.startsAt}>{dayAndTime(room.startsAt)}</time>
        </span>
      )}
      <span className={s.chip}>{BOARD_ROOM_LABEL[room.room]}</span>
      {room.full && <span className={s.chipWarn}>{t.chip.full}</span>}
    </>
  );
}

/**
 * "ผู้ดูแลห้อง [ชื่อที่แสดง] · ผู้พูด [n] · กำลังฟัง [n]", or how many speakers are invited before the room opens. A full
 * room says of how many: "กำลังฟัง [n] จาก [จำนวนสูงสุด]", with the number the door goes by.
 */
export function RoomPeople({ room }: { room: LiveRoomCard }) {
  return (
    <div className={cn(s.row, s.meta)}>
      {room.faces.length > 0 && (
        <span aria-hidden="true" className="flex">
          {room.faces.map((x, i) => (
            <span
              key={i}
              className="-ml-2 inline-flex h-9 w-9 flex-none items-center justify-center rounded-full border-2 border-surface bg-ground text-[14px] font-bold text-kasaya-deep first:ml-0"
            >
              {x}
            </span>
          ))}
        </span>
      )}
      <span className="min-w-0 break-words">
        {t.host(names(room.hosts) || t.admin.noHost)} ·{' '}
        {room.status === 'LIVE'
          ? t.speakers(thaiNum(room.speakers))
          : t.invited(thaiNum(room.invited))}
      </span>
      {room.status === 'LIVE' && (
        <span>
          ·{' '}
          {room.full
            ? t.listeningOf(thaiNum(room.full.listening), thaiNum(room.full.max))
            : t.listening(thaiNum(room.listeners))}
        </span>
      )}
    </div>
  );
}

/** "ห้องนี้ไม่บันทึกเสียง" (MC-Live-Room). It also says that nobody in the room certifies anyone's attainment. */
export function NoRecordingNote() {
  return (
    <div className={s.note} data-testid="no-recording">
      <b>{t.room.noRecording.title}</b>
      <p>{t.room.noRecording.body}</p>
    </div>
  );
}

export function HowCard() {
  return (
    <section aria-labelledby="live-how" className={s.side}>
      <h2 id="live-how" className={s.sideTitle}>
        {t.how.title}
      </h2>
      <p className="text-[14px] md:text-[15px]">
        {t.how.body}
        {boardEnabled() && ` ${t.how.propose}`}
      </p>
    </section>
  );
}

/** The five short rules, word for word from the board, and the full text once the lawyer has approved it. */
export function LiveRulesCard() {
  return (
    <section aria-labelledby="live-rules" className={s.side}>
      <h2 id="live-rules" className={s.sideTitle}>
        {t.rulesTitle}
      </h2>
      <ul className="flex list-disc flex-col gap-[6px] pl-[18px] text-[14px] leading-[1.6]">
        {LIVE_RULES.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
      <p className={cn(s.meta, 'whitespace-pre-line')}>{LIVE_TEXTS.rules}</p>
    </section>
  );
}
