import type { Doc } from '@/lib/corpus';
import { knowledge } from '@/i18n/th-knowledge';
import { CopyButton } from './copy-button';

/** "ที่มาและฉบับ" box under every text (MC-Read-External, ReadDeskCite): source + edition are always shown. */
export function SourcePanel({ doc }: { doc: Doc }) {
  const t = knowledge.reader;
  const e = doc.source.edition;
  const rows: [string, string][] = [
    [t.textName, doc.title],
    [t.editionBy, [e.name, e.publisher, e.year].filter(Boolean).join(' · ')],
    [t.corpus, t.corpusName],
    [t.rights, t.rightsLevel(e.license, e.rightsLevel)],
  ];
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
