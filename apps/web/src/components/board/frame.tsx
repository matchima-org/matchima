import { BOARD_TEXTS } from '@matchima/shared';
import Link from 'next/link';
import { Shell } from '@/components/site/shell';
import { board as t } from '@/i18n/th-board';
import { cn } from '@/lib/cn';
import * as s from './styles';

/**
 * Frame of every page of ลานสนทนา (MC-Board*). Below 768px the title bar says ปฏิเวธ, as on the phone boards; the Pad
 * boards have no back row. A page that has no place of its own for the note and the hotlines puts them in its side
 * column: owner decision 14 wants both on every page.
 */
export function BoardPage({
  back,
  next,
  crumbs,
  children,
}: {
  back: string;
  next: string;
  crumbs: [string, string?][];
  children: React.ReactNode;
}) {
  return (
    <Shell next={next} back={{ href: back, title: t.section }} backRow={false}>
      <div className={s.page} data-testid="board-page">
        <nav
          aria-label="ตำแหน่ง"
          className="flex flex-wrap items-center gap-2 text-[14px] text-ink-muted"
        >
          {crumbs.map(([label, href], i) => (
            <span key={label} className="inline-flex items-center gap-2">
              {i > 0 && <span aria-hidden="true">›</span>}
              {href ? (
                <Link href={href} className="inline-flex min-h-6 items-center no-underline">
                  {label}
                </Link>
              ) : (
                <span aria-current="page">{label}</span>
              )}
            </span>
          ))}
        </nav>
        {children}
      </div>
    </Shell>
  );
}

export const boardTitle = 'text-[26px] md:text-[30px]';

/** "ไม่รับรองการบรรลุของใคร" */
export function NoClaimNote() {
  return (
    <div className={s.note} data-testid="no-claim">
      <b>{t.note.title}</b>
      <p>{t.note.body}</p>
    </div>
  );
}

/** The five short rules, word for word from the board, and the full text once the lawyer has approved it. */
export function RulesCard() {
  return (
    <section aria-labelledby="board-rules" className={s.side}>
      <h2 id="board-rules" className={s.sideTitle}>
        {t.rules.title}
      </h2>
      <ul className="flex list-disc flex-col gap-[6px] pl-[18px] text-[14px] leading-[1.6]">
        {t.rules.items.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
      <p className={cn(s.meta, 'whitespace-pre-line')}>{BOARD_TEXTS.rules}</p>
    </section>
  );
}

/** 1323 / 1669, on every page of the board. */
export function HelpCard() {
  const tel = 'font-bold text-ink no-underline hover:underline hover:text-ink';
  return (
    <section aria-labelledby="board-help" data-testid="hotlines" className={s.side}>
      <h2 id="board-help" className={s.sideTitle}>
        {t.help.title}
      </h2>
      <p className="text-[14px] md:text-[15px]">
        {t.help.mental}{' '}
        <a href="tel:1323" className={tel}>
          1323
        </a>{' '}
        · {t.help.emergency}{' '}
        <a href="tel:1669" className={tel}>
          1669
        </a>
      </p>
      <Link href="/patipatti/safety" className={s.textLink}>
        {t.help.safe} ›
      </Link>
    </section>
  );
}
