import type { Doc } from '@/lib/corpus';
import { knowledge } from '@/i18n/th-knowledge';
import { CopyButton } from './copy-button';

/**
 * "ที่มาและฉบับ" card of /library documents (MC-Read-External): stacked rows, label bold over a grey value, hairlines
 * between, and a text-link copy on the permanent reference. Source and edition are always shown.
 */
export function LibrarySource({ doc }: { doc: Doc }) {
  const t = knowledge.reader;
  const e = doc.source.edition;
  const rows: [string, string][] = [
    [t.textName, doc.title],
    [t.edition, e.name],
    [t.publisher, e.publisher || '–'],
    [t.corpus, t.corpusName],
    [t.rights, t.rightsLevel(e.license, e.rightsLevel)],
  ];
  return (
    <section
      id="cite"
      aria-labelledby="cite-h"
      data-testid="source-panel"
      className="flex flex-col rounded-[20px] border border-line bg-surface px-5 py-4"
    >
      <h2 id="cite-h" className="pb-2 font-sans text-[17px] font-bold">
        {t.libraryTitle}
      </h2>
      <dl className="flex flex-col">
        {rows.map(([k, v]) => (
          <div key={k} className="flex flex-col border-t border-line py-[10px]">
            <dt className="text-[14px] font-bold">{k}</dt>
            <dd className="text-[14px] text-ink-muted">{v}</dd>
          </div>
        ))}
        <div className="flex items-center justify-between gap-3 border-t border-line py-[10px]">
          <div className="flex min-w-0 flex-col">
            <dt className="text-[14px] font-bold">{t.permalink}</dt>
            <dd className="break-all text-[14px] text-ink-muted">
              {doc.permalink.replace(/^https:\/\//, '')}
            </dd>
          </div>
          <CopyButton text={doc.permalink} variant="link" />
        </div>
      </dl>
    </section>
  );
}
