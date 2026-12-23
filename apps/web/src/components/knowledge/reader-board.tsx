'use client';
import { useRouter } from 'next/navigation';
import { createContext, useContext } from 'react';
import { board } from '@/i18n/th-board';
import { newThreadHref } from '@/lib/board/text';
import { thaiNum } from '@/lib/thai-num';

/** Given by ReaderApp: swaps the อ้างอิง panel for "กระทู้ที่อ้างข้อนี้". */
export const OpenBoardPanel = createContext<() => void>(() => undefined);

/** Row in the อ้างอิง panel (ReadDeskCite, OnlineReadSource). Rendered only when there is something to open. */
export function BoardPanelLink({ total }: { total: number }) {
  const open = useContext(OpenBoardPanel);
  return (
    <button
      type="button"
      data-testid="board-link"
      onClick={open}
      className="flex min-h-14 w-full items-center justify-between gap-3 rounded-[12px] border border-[color:var(--r-line)] bg-[var(--r-surface)] px-4 py-2 text-left text-[15px] font-bold text-[color:var(--r-ink)]"
    >
      {board.reader.link(thaiNum(total))}
      <span aria-hidden="true">›</span>
    </button>
  );
}

/** The numbered paragraph at the upper part of the screen: "ข้อนี้" for someone reading a long text. */
function itemInView(): number | null {
  let found: string | null = null;
  for (const p of document.querySelectorAll('#reader-body [id^="p"]')) {
    if (!/^p[๐-๙]+$/.test(p.id)) continue;
    if (found && p.getBoundingClientRect().top > window.innerHeight * 0.4) break;
    found = p.id.slice(1);
  }
  if (!found) return null;
  return Number(found.replace(/[๐-๙]/g, (d) => String('๐๑๒๓๔๕๖๗๘๙'.indexOf(d))));
}

/** "ตั้งกระทู้อ้างข้อนี้": the form opens with this text, at the paragraph being read, already tagged. */
export function QuoteInThread({
  path,
  edition,
  className,
}: {
  path: string;
  edition: string;
  className: string;
}) {
  const router = useRouter();
  const href = newThreadHref({ ref: path, ed: edition });
  return (
    <a
      href={href}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        router.push(newThreadHref({ ref: path, ed: edition, n: itemInView() }));
      }}
      className={className}
    >
      {board.reader.new}
    </a>
  );
}
