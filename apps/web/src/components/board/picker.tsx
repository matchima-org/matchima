'use client';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { thaiNum } from '@/lib/thai-num';

/** Wait after the last key before anything is asked. */
const PAUSE_MS = 250;

/** What is looked up while typing. One constant per kind: a new object on every render would ask again and again. */
export interface PickerKind<T> {
  /** What matches; rejects when it could not be asked. */
  load(term: string, signal: AbortSignal): Promise<T[]>;
  key(x: T): string;
  /** The name, and the smaller line under it. */
  lines(x: T): [string, string];
  /** Shortest text that is looked up. */
  min?: number;
  /** The field holds running text: words with a space that match nothing are the writer's own sentence. */
  inText?: boolean;
  testid: string;
  words: {
    label: string;
    head(q: string): string;
    /** Last line of the popup; null = nothing has been looked up yet. */
    foot(found: number | null): string;
    down: string;
    found(n: string): string;
  };
}
type Found<T> = { q: string; items: T[]; down: boolean };

/**
 * A list that opens under a field while a name is typed (MC-Board-Thread). `q` = the text to look up, null = closed.
 * The caller keeps the focus in its own field and passes the keys on.
 */
export function usePicker<T>(kind: PickerKind<T>, q: string | null, onPick: (item: T) => void) {
  const id = useId();
  const [found, setFound] = useState<Found<T> | null>(null);
  const [active, setActive] = useState(0);
  const [closedFor, setClosedFor] = useState<string | null>(null);
  const term = q?.trim() ?? '';

  useEffect(() => {
    if (term.length < (kind.min ?? 1)) return;
    const stop = new AbortController();
    const wait = setTimeout(() => {
      void kind.load(term, stop.signal).then(
        (items) => {
          if (stop.signal.aborted) return;
          setFound({ q: term, items, down: false });
          setActive(0);
        },
        () => {
          if (!stop.signal.aborted) setFound({ q: term, items: [], down: true });
        },
      );
    }, PAUSE_MS);
    return () => {
      clearTimeout(wait);
      stop.abort();
    };
  }, [kind, term]);

  const fresh = found && found.q === term && term ? found : null;
  const items = fresh?.items ?? [];
  const prose = !!kind.inText && !!fresh && !fresh.down && !items.length && term.includes(' ');
  const open = q !== null && closedFor !== q && !prose;

  const pick = useCallback(
    (x: T) => {
      onPick(x);
      setFound(null);
    },
    [onPick],
  );

  /** true = the key was for the popup. */
  const onKeyDown = (e: React.KeyboardEvent): boolean => {
    if (!open || e.nativeEvent.isComposing) return false;
    if (e.key === 'Escape') {
      setClosedFor(q);
      return true;
    }
    if (!items.length) return false;
    if (e.key === 'ArrowDown') setActive((i) => (i + 1) % items.length);
    else if (e.key === 'ArrowUp') setActive((i) => (i - 1 + items.length) % items.length);
    else if (e.key === 'Enter') pick(items[active] ?? items[0]!);
    else return false;
    return true;
  };

  return {
    open,
    onKeyDown,
    close: () => setClosedFor(q),
    aria: {
      'aria-autocomplete': 'list' as const,
      'aria-controls': open ? id : undefined,
      'aria-activedescendant': open && items.length ? `${id}-${active}` : undefined,
    },
    popup: open ? (
      <Popup
        kind={kind}
        id={id}
        term={term}
        found={fresh}
        active={active}
        setActive={setActive}
        pick={pick}
      />
    ) : null,
  };
}

function Popup<T>({
  kind,
  id,
  term,
  found,
  active,
  setActive,
  pick,
}: {
  kind: PickerKind<T>;
  id: string;
  term: string;
  found: Found<T> | null;
  active: number;
  setActive: (i: number) => void;
  pick: (x: T) => void;
}) {
  const { words } = kind;
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active]);
  const items = found?.items ?? [];
  const line = 'block px-[14px] py-[10px]';
  return (
    <div
      className="w-[min(100%,420px)] overflow-hidden rounded-[14px] border border-line bg-surface text-[14px] shadow-[0_12px_32px_rgba(30,42,43,.14)]"
      data-testid={kind.testid}
    >
      {term && <span className={cn(line, 'text-[12px] text-ink-muted')}>{words.head(term)}</span>}
      <div
        ref={list}
        id={id}
        role="listbox"
        aria-label={words.label}
        className="max-h-[280px] overflow-y-auto"
      >
        {items.map((x, i) => (
          // The keys belong to the text field (aria-activedescendant), so the rows themselves take only the pointer.
          <div
            key={kind.key(x)}
            id={`${id}-${i}`}
            role="option"
            tabIndex={-1}
            aria-selected={i === active}
            onMouseEnter={() => setActive(i)}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => pick(x)}
            onKeyDown={undefined}
            className={cn(
              'flex min-h-touch cursor-pointer flex-col justify-center gap-[2px] border-t border-line px-[14px] py-[10px]',
              i === active && 'bg-ground',
            )}
          >
            <b className="break-words">{kind.lines(x)[0]}</b>
            <span className="text-[12px] text-ink-muted">{kind.lines(x)[1]}</span>
          </div>
        ))}
      </div>
      <span className={cn(line, 'text-[12px] text-ink-muted', term && 'border-t border-line')}>
        {found?.down ? words.down : words.foot(found ? items.length : null)}
      </span>
      <span role="status" className="sr-only">
        {found && !found.down ? words.found(thaiNum(items.length)) : ''}
      </span>
    </div>
  );
}
