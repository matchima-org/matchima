import Link from 'next/link';
import type { Doc } from '@/lib/corpus';
import { knowledge } from '@/i18n/th-knowledge';
import { thaiNum } from '@/lib/thai-num';
import { CopyButton } from './copy-button';
import { CopyAction } from './cite-actions';
import { IconChevronRight } from '@/components/ui/icons';
import { IconList } from './reader-icons';

const t = knowledge.reader;

/** "ข้อ ๑–๙๐" of a text, from its numbered paragraphs only. */
export function paraRange(doc: Doc) {
  const first = doc.paragraphs.find((p) => p.n)?.n;
  const last = [...doc.paragraphs].reverse().find((p) => p.n)?.n;
  if (!first) return '';
  return first === last ? t.para(first) : t.paraRange(first, last!);
}

/** The editions that hold this text, "ไทย ([ฉบับหลัก])"; one entry when the corpus lists only the current one. */
const editionList = (doc: Doc) =>
  (doc.editions ?? [{ ...doc.source.edition }])
    .map((e) => `${t.languageShort(e.language)} (${e.name})`)
    .join(' · ');

/** Thai Buddhist-era date, e.g. ๑๓ พ.ย. ๒๕๖๙ (the day the text was fetched from the corpus). */
const thaiDate = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return thaiNum(
    d.toLocaleDateString('th-TH-u-ca-buddhist', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }),
  );
};

/**
 * Source and edition of a text, always shown (work order §3, MC-Read-External, ReadDeskCite).
 * - `card` (default): the white box under a text and on /library documents.
 * - `sheet`: the อ้างอิง panel of the reading room (ReadDeskCite / OnlineReadSource): citation, copy buttons,
 *   rows, other editions. Must be rendered inside ReaderApp (it uses the reader's theme variables).
 * `trail` = names above the text, e.g. ["พระสุตตันตปิฎก", "ทีฆนิกาย", "พรหมชาลสูตร"] (pitaka, groups, title).
 */
export function SourcePanel({
  doc,
  variant = 'card',
  trail,
  board,
}: {
  doc: Doc;
  variant?: 'card' | 'sheet';
  trail?: string[];
  /** `sheet`: the row that opens "กระทู้ที่อ้างข้อนี้", when ลานสนทนา has any. */
  board?: React.ReactNode;
}) {
  const e = doc.source.edition;
  const range = paraRange(doc);
  const rights = [e.publisher, e.year, t.rightsLevel(e.license, e.rightsLevel)]
    .filter(Boolean)
    .join(' · ');
  const rows: [string, string][] = [
    [t.readEdition, editionList(doc)],
    [t.originRights, rights],
    ...(range ? [[t.paraOf(e.name), range.replace(/^ข้อ /, '')] as [string, string]] : []),
    [t.corpus, t.corpusName],
  ];

  if (variant === 'sheet') {
    const citation = `${[...(trail ?? [doc.title])].join(' ')}${range ? `, ${range}` : ''} · ${e.name}`;
    const date = thaiDate(doc.source.retrievedAt);
    const others = (doc.editions ?? []).filter((x) => x.id !== e.id);
    const label = 'text-[14px] font-bold tracking-[.06em] text-[color:var(--r-muted)]';
    return (
      <section
        id="cite"
        aria-label={t.panel.cite}
        data-testid="source-panel"
        className="flex flex-col gap-[18px] text-[color:var(--r-ink)]"
      >
        <span className={label}>{t.citeLabel}</span>
        <div className="flex flex-col gap-2 rounded-[12px] bg-[var(--r-subtle)] px-[22px] py-5">
          <span className="text-[16px] font-bold leading-[1.7]">{citation}</span>
          <span className="text-[14px] leading-[1.9] text-[color:var(--r-muted)]">
            {doc.volume ? `${e.name} ${knowledge.vol(thaiNum(doc.volume))}. ` : ''}
            {t.retrieved(date)}
          </span>
          <code className="break-all font-mono text-[13px] leading-[1.8]">
            {doc.permalink.replace(/^https:\/\//, '')}
          </code>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <CopyAction kind="cite" text={`${citation}\n${doc.permalink}`} label={t.copyCite} />
          <CopyAction kind="link" text={doc.permalink} label={t.copyLinkBtn} />
        </div>
        <dl className="m-0 grid grid-cols-[120px_1fr] gap-x-4 gap-y-3 text-[14px] leading-[1.8] sm:grid-cols-[150px_1fr]">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-[color:var(--r-muted)]">{k}</dt>
              <dd className="m-0">{v}</dd>
            </div>
          ))}
        </dl>
        {board}
        {others.length > 0 && (
          <>
            <span className={label}>{t.otherEditions}</span>
            <ul className="m-0 flex list-none flex-col p-0">
              {others.map((x) => (
                <li key={x.id} className="border-t border-[color:var(--r-line)]">
                  <Link
                    href={`?ed=${encodeURIComponent(x.id)}`}
                    scroll={false}
                    className="flex min-h-[60px] items-center gap-[14px] text-[15px] text-[color:var(--r-ink)] no-underline hover:text-[color:var(--r-ink)]"
                  >
                    <IconList size={22} />
                    <span className="flex-1">
                      {t.languageShort(x.language)} ({x.name})
                    </span>
                    <IconChevronRight size={20} />
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    );
  }

  return (
    <section
      id="cite"
      aria-labelledby="cite-h"
      data-testid="source-panel"
      className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-5"
    >
      <h2 id="cite-h" className="font-sans text-[17px] font-semibold">
        {t.sourceTitle}
      </h2>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-[15px] sm:grid-cols-[max-content_1fr]">
        <dt className="text-ink-muted">{t.textName}</dt>
        <dd>{doc.title}</dd>
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-ink-muted">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
        <dt className="text-ink-muted">{t.permalink}</dt>
        <dd className="flex flex-wrap items-center gap-3">
          <code className="break-all text-[14px]">{doc.permalink.replace(/^https:\/\//, '')}</code>
          <CopyButton text={doc.permalink} />
        </dd>
      </dl>
    </section>
  );
}
