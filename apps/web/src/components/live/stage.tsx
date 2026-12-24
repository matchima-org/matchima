import type { LivePersonView } from '@matchima/shared';
import { memo } from 'react';
import { IconHand, IconMic, IconMicOff } from '@/components/ui/icons';
import { live as t } from '@/i18n/th-live';
import { initial } from '@/lib/board/text';
import { cn } from '@/lib/cn';
import * as l from './styles';

/** One circle (.lv-p): the first letter of the display name, never a photo, and no mark for monks. */
function Person({
  p,
  me,
  big = false,
  mic = false,
  talking = false,
}: {
  p: LivePersonView;
  me: boolean;
  big?: boolean;
  mic?: boolean;
  talking?: boolean;
}) {
  const Badge = big ? (mic ? IconMic : IconMicOff) : p.hand ? IconHand : null;
  const under = big ? t.room.seat[p.seat] : p.hand ? t.room.hand : null;
  return (
    <li
      data-testid={big ? 'on-stage' : 'listener'}
      className="flex min-w-0 flex-col items-center gap-[6px] text-center text-[13px]"
    >
      <span
        aria-hidden="true"
        className={cn(
          'relative flex flex-none items-center justify-center rounded-full border border-line bg-ground font-bold text-kasaya-deep',
          big ? 'h-[72px] w-[72px] text-[24px]' : 'h-[52px] w-[52px] text-[18px]',
          talking && 'ring-[3px] ring-kasaya ring-offset-[3px] ring-offset-surface',
        )}
      >
        {initial(p.name)}
        {Badge && (
          <span
            className={cn(
              'absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border border-line bg-surface',
              big && !mic ? 'text-alert' : 'text-ink',
            )}
          >
            <Badge size={14} />
          </span>
        )}
      </span>
      <span className="line-clamp-2 w-full break-words">
        {p.name}
        {me && ` (${t.room.you})`}
      </span>
      {under && <span className="text-[12px] text-ink-muted">{under}</span>}
      {big && (
        <span className="sr-only">
          {mic ? t.room.micOn : t.room.micOff}
          {talking && ` · ${t.room.talking}`}
        </span>
      )}
    </li>
  );
}

/** บนเวที: who may speak. The ring is on whoever is heard right now. */
export function Stage({
  people,
  me,
  mics,
  talking,
}: {
  people: LivePersonView[];
  me: string | undefined;
  mics: ReadonlyMap<string, boolean>;
  talking: ReadonlySet<string>;
}) {
  return (
    <ul className={l.grid}>
      {people.map((p) => (
        <Person
          key={p.id}
          p={p}
          me={p.id === me}
          big
          // the connection knows a microphone sooner than the api does
          mic={mics.get(p.id) ?? p.mic}
          talking={talking.has(p.id)}
        />
      ))}
    </ul>
  );
}

/**
 * ผู้ฟัง. A long list scrolls by itself, so the buttons under it stay where they are. Drawn again only when the api has
 * new people: who is talking changes several times a second.
 */
export const Audience = memo(function Audience({
  people,
  me,
  label,
}: {
  people: LivePersonView[];
  me: string | undefined;
  label: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      // reached by the Tab key: nothing inside takes the focus, and the list has to scroll without a mouse
      tabIndex={0}
      className="max-h-[440px] overflow-y-auto py-1"
    >
      <ul className={l.grid}>
        {people.map((p) => (
          <Person key={p.id} p={p} me={p.id === me} />
        ))}
      </ul>
    </div>
  );
});
