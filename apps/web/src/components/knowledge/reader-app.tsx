'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import type { Doc, TreeNode } from '@/lib/corpus';
import { knowledge } from '@/i18n/th-knowledge';
import { cn } from '@/lib/cn';
import { thaiNum } from '@/lib/thai-num';
import {
  IconBack,
  IconBook,
  IconBookmark,
  IconClose,
  IconQuote,
  IconSearch,
  IconSparkle,
  IconType,
} from '@/components/ui/icons';
import { CopyButton } from './copy-button';
import { TreeList } from './tree-list';

const t = knowledge.reader;
type Tool = 'search' | 'dict' | 'marks' | 'cite' | 'type' | 'toc';
const SIZES = [18, 20, 22, 24, 26, 28, 32] as const;
const LEADING = { tight: 1.6, normal: 1.82, loose: 2.1 } as const;
type Prefs = {
  size: number;
  leading: keyof typeof LEADING;
  wide: boolean;
  theme: 'light' | 'paper' | 'dark';
  nums: boolean;
};
const DEFAULT: Prefs = { size: 2, leading: 'normal', wide: false, theme: 'light', nums: true };
const KEY = 'matchima.reader';

/** Filters a contents tree by label; keeps the groups that hold a match. */
function filterTree(nodes: TreeNode[], q: string): TreeNode[] {
  if (!q) return nodes;
  const out: TreeNode[] = [];
  for (const n of nodes) {
    const kids = n.children ? filterTree(n.children, q) : [];
    if (n.label.includes(q) || kids.length)
      out.push({
        ...n,
        children: kids.length ? kids : n.children && n.label.includes(q) ? n.children : undefined,
      });
  }
  return out;
}

/**
 * Reading room app (TipiTreeReader, TipiReaderM, OnlineRead*, ReadDesk*, ReadMob*):
 * sticky tool bar with progress, contents on the left (sheet on mobile), tool rail on the right that opens a
 * 420px panel (bottom sheet on mobile): search in this text, dictionary, bookmarks, citation, type settings, ask AI.
 * Settings are kept on this device only after the reader changes them (board ReadDeskType: จำค่าไว้ในเครื่องนี้).
 */
export function ReaderApp({
  doc,
  tree,
  pitakaName,
  current,
  crumbs,
  backHref,
  cite,
  banner,
  canSignIn,
}: {
  doc: Doc;
  tree?: TreeNode[];
  pitakaName?: string;
  current?: string;
  crumbs: string[];
  backHref: string;
  /** The source panel (server-rendered) shown under the text and in the อ้างอิง panel. */
  cite: React.ReactNode;
  /** Sample-data notice (only while the fake corpus is used). */
  banner?: React.ReactNode;
  canSignIn: boolean;
}) {
  const [tool, setTool] = useState<Tool | null>(null);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT);
  const [tocOpen, setTocOpen] = useState(true);
  const [progress, setProgress] = useState(0);
  const [q, setQ] = useState('');
  const [tocQ, setTocQ] = useState('');

  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved) setPrefs({ ...DEFAULT, ...(JSON.parse(saved) as Partial<Prefs>) });
    } catch {
      /* private mode or bad value: keep defaults */
    }
  }, []);
  const change = (p: Partial<Prefs>) =>
    setPrefs((old) => {
      const next = { ...old, ...p };
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* not stored: still applies on this page */
      }
      return next;
    });

  useEffect(() => {
    const on = () => {
      const el = document.getElementById('reader-body');
      if (!el) return;
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight;
      setProgress(total <= 0 ? 100 : Math.min(100, Math.max(0, (-r.top / total) * 100)));
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  useEffect(() => {
    if (!tool) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setTool(null);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [tool]);

  const hits = useMemo(
    () => (q.trim() ? doc.paragraphs.filter((p) => p.text.includes(q.trim())) : []),
    [q, doc.paragraphs],
  );
  const shownTree = useMemo(() => (tree ? filterTree(tree, tocQ.trim()) : []), [tree, tocQ]);
  const toggle = (x: Tool) => setTool((cur) => (cur === x ? null : x));
  const px = SIZES[prefs.size]!;
  const theme =
    prefs.theme === 'dark'
      ? 'bg-ink text-ground'
      : prefs.theme === 'paper'
        ? 'bg-sand text-ink'
        : 'bg-ground text-ink';

  const TOOLS: {
    id: Tool | 'ai';
    label: string;
    Icon: (p: { size?: number }) => React.ReactElement;
  }[] = [
    { id: 'search', label: t.tools.search, Icon: IconSearch },
    { id: 'dict', label: t.tools.dict, Icon: IconBook },
    { id: 'marks', label: t.tools.marks, Icon: IconBookmark },
    { id: 'cite', label: t.tools.cite, Icon: IconQuote },
    { id: 'type', label: t.tools.type, Icon: IconType },
    { id: 'ai', label: t.tools.ai, Icon: IconSparkle },
  ];
  const toolButton = (x: (typeof TOOLS)[number], cls: string) =>
    x.id === 'ai' ? (
      <Link key={x.id} href="/ai" className={cn(cls, 'no-underline')}>
        <x.Icon size={20} />
        <span>{x.label}</span>
      </Link>
    ) : (
      <button
        key={x.id}
        type="button"
        aria-pressed={tool === x.id}
        aria-controls={tool ? 'reader-panel' : undefined}
        onClick={() => toggle(x.id as Tool)}
        className={cn(cls, tool === x.id && 'bg-sand text-kasaya-deep')}
      >
        <x.Icon size={20} />
        <span>{x.label}</span>
      </button>
    );

  const panel = (() => {
    switch (tool) {
      case 'toc':
        return tree ? (
          <TocBody
            pitakaName={pitakaName}
            nodes={shownTree}
            current={current}
            q={tocQ}
            setQ={setTocQ}
          />
        ) : null;
      case 'search':
        return (
          <div className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-[14px] font-semibold">
              {t.searchIn}
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="min-h-[52px] rounded-md border border-border bg-surface px-4 text-[17px] font-normal text-ink"
              />
            </label>
            {q.trim() && (
              <p role="status" className="text-[14px] text-ink-muted">
                {t.hits(thaiNum(hits.length))}
              </p>
            )}
            <ul className="flex flex-col gap-2">
              {hits.map((p, i) => (
                <li key={p.n || i}>
                  <a
                    href={p.n ? `#p${p.n}` : undefined}
                    onClick={() => setTool(null)}
                    className="flex flex-col gap-1 rounded-md border border-line bg-surface p-3 text-ink no-underline hover:text-ink"
                  >
                    {p.n && <b className="text-[13px] text-kasaya-deep">{t.para(p.n)}</b>}
                    <span className="line-clamp-2 text-[15px]">{p.text}</span>
                  </a>
                </li>
              ))}
            </ul>
            <Link
              href={`/search${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`}
              className="text-[14px] font-semibold"
            >
              {t.searchAll} ›
            </Link>
          </div>
        );
      case 'dict':
        return (
          <div className="flex flex-col gap-3 rounded-lg border border-dashed border-kasaya-deep bg-surface p-4 text-ink">
            <b className="text-kasaya-deep">{knowledge.dict.state}</b>
            <p className="text-[15px]">{knowledge.dict.body}</p>
            <Link href="/knowledge/dict" className="text-[14px] font-semibold">
              {knowledge.dict.title} ›
            </Link>
          </div>
        );
      case 'marks':
        return (
          <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4 text-ink">
            <b>{t.marksTitle}</b>
            <p className="text-[15px] text-ink-muted">{t.marksNeedLogin}</p>
            {canSignIn && (
              <Link
                href={`/login?next=${encodeURIComponent(`/knowledge/tipitaka/${current ?? ''}`)}`}
                className="font-semibold"
              >
                {t.signIn} ›
              </Link>
            )}
          </div>
        );
      case 'cite':
        return <div className="text-ink">{cite}</div>;
      case 'type':
        return <TypeBody prefs={prefs} change={change} />;
      default:
        return null;
    }
  })();
  const panelTitle = tool && tool !== 'toc' ? t.panel[tool] : t.toc;

  return (
    <div className={cn('flex flex-col', theme)} data-reader-theme={prefs.theme}>
      {/* Tool bar (sticky under the 56px mobile header; the desktop header is not sticky) */}
      <div className="sticky top-14 z-20 border-b border-line bg-surface text-ink md:top-0">
        <div className="flex min-h-[52px] items-center gap-1 px-2 lg:px-4">
          {tree && (
            <button
              type="button"
              onClick={() => setTocOpen((o) => !o)}
              aria-expanded={tocOpen}
              aria-label={tocOpen ? t.tocHide : t.tocShow}
              className="hidden h-11 w-11 items-center justify-center rounded-full text-[18px] hover:bg-surface-subtle lg:flex"
            >
              {tocOpen ? '«' : '»'}
            </button>
          )}
          <Link
            href={backHref}
            aria-label={t.back}
            className="flex h-11 w-11 flex-none items-center justify-center rounded-full text-ink"
          >
            <IconBack />
          </Link>
          <nav aria-label="ตำแหน่ง" className="min-w-0 flex-1 truncate text-[14px] text-ink-muted">
            {crumbs.slice(0, -1).map((c) => (
              <span key={c} className="max-lg:hidden">
                {c} ›{' '}
              </span>
            ))}
            <b className="text-ink">{crumbs[crumbs.length - 1]}</b>
          </nav>
          {doc.editions && doc.editions.length > 1 ? (
            <EditionSwitch doc={doc} />
          ) : (
            <span className="hidden flex-none text-[14px] text-ink-muted md:inline">
              {t.edition}: <b className="text-ink">{doc.source.edition.name}</b>
            </span>
          )}
          <div role="group" aria-label={t.sizeLabel} className="flex flex-none items-center">
            <button
              type="button"
              disabled={prefs.size === 0}
              aria-label={`ก− ${t.sizeLabel} เล็กลง`}
              onClick={() => change({ size: Math.max(0, prefs.size - 1) })}
              className="flex h-11 w-10 max-[359px]:w-8 items-center justify-center rounded-full text-[15px] font-semibold disabled:opacity-40"
            >
              ก−
            </button>
            <button
              type="button"
              disabled={prefs.size === SIZES.length - 1}
              aria-label={`ก+ ${t.sizeLabel} ใหญ่ขึ้น`}
              onClick={() => change({ size: Math.min(SIZES.length - 1, prefs.size + 1) })}
              className="flex h-11 w-10 max-[359px]:w-8 items-center justify-center rounded-full text-[18px] font-semibold disabled:opacity-40"
            >
              ก+
            </button>
          </div>
          {tree && (
            <button
              type="button"
              onClick={() => toggle('toc')}
              aria-pressed={tool === 'toc'}
              className="flex min-h-11 flex-none items-center rounded-full border border-border px-4 max-[359px]:px-3 text-[14px] font-semibold lg:hidden"
            >
              {t.toc}
            </button>
          )}
        </div>
        {/* Mobile and iPad: the 6 tools sit in a second row (the site bottom menu stays, one bottom menu per site) */}
        <div
          role="toolbar"
          aria-label={t.toolsLabel}
          className="grid grid-cols-6 border-t border-line lg:hidden"
        >
          {TOOLS.map((x) =>
            toolButton(
              x,
              'flex min-h-[52px] min-w-0 flex-col items-center justify-center gap-[2px] px-[2px] text-center text-[11px] font-semibold leading-tight text-ink max-[359px]:text-[10px]',
            ),
          )}
        </div>
        <div
          role="progressbar"
          aria-label={t.progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
          className="h-[3px] bg-line"
        >
          <div className="h-full bg-kasaya" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <div className="flex w-full">
        {tree && tocOpen && (
          <nav
            aria-label={t.toc}
            className="sticky top-[55px] hidden max-h-[calc(100dvh-55px)] w-[420px] flex-none flex-col gap-3 overflow-y-auto border-r border-line bg-surface p-5 text-ink lg:flex"
          >
            <TocBody
              pitakaName={pitakaName}
              nodes={shownTree}
              current={current}
              q={tocQ}
              setQ={setTocQ}
            />
          </nav>
        )}
        <article
          id="reader-body"
          className={cn(
            'mx-auto flex w-full min-w-0 flex-col gap-6 px-5 py-8 md:px-10',
            prefs.wide ? 'max-w-none' : 'max-w-[860px]',
          )}
        >
          {banner}
          <ReaderHeader doc={doc} />
          <div
            data-testid="reader-text"
            className="flex flex-col gap-5 font-reading"
            style={{ fontSize: `${px}px`, lineHeight: LEADING[prefs.leading] }}
          >
            {doc.paragraphs.map((p, i) => (
              <div
                key={p.n || `u${i}`}
                id={p.n ? `p${p.n}` : undefined}
                className="flex scroll-mt-32 flex-col gap-2"
              >
                {p.n && prefs.nums && (
                  <div className="flex items-center gap-2 font-sans">
                    <span className="rounded-full bg-sand px-3 py-1 text-[13px] font-semibold text-kasaya-deep">
                      {t.para(p.n)}
                    </span>
                    <ParaMenu text={`${p.n} ${p.text}`} link={`${doc.permalink}#p${p.n}`} />
                  </div>
                )}
                <p className="indent-[36px] md:indent-[56px]">{p.text}</p>
              </div>
            ))}
          </div>
          <SelectionBar
            source={`${doc.title} · ${doc.source.edition.name}`}
            onDict={() => setTool('dict')}
          />
          <EndCard doc={doc} />
          {tool !== 'cite' && <div className="text-ink">{cite}</div>}
        </article>
        <aside
          aria-label={t.toolsLabel}
          className="sticky top-[55px] hidden h-[calc(100dvh-55px)] w-[72px] flex-none flex-col gap-1 border-l border-line bg-surface py-3 text-ink lg:flex"
        >
          {TOOLS.map((x) =>
            toolButton(
              x,
              'mx-1 flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-md text-[11px] font-semibold text-ink hover:bg-surface-subtle',
            ),
          )}
        </aside>
        {tool && (
          <>
            <button
              type="button"
              aria-label={t.close}
              onClick={() => setTool(null)}
              className="fixed inset-0 z-40 bg-ink/40 lg:hidden"
            />
            <section
              id="reader-panel"
              role="dialog"
              aria-label={panelTitle}
              className={cn(
                'fixed inset-x-0 bottom-0 z-50 flex max-h-[80dvh] flex-col gap-4 overflow-y-auto rounded-t-[24px] bg-ground p-5 text-ink shadow-[0_-8px_24px_rgba(0,0,0,.15)]',
                'lg:sticky lg:inset-auto lg:top-[55px] lg:z-10 lg:h-[calc(100dvh-55px)] lg:max-h-none lg:w-[420px] lg:flex-none lg:rounded-none lg:border-l lg:border-line lg:shadow-none',
                tool === 'toc' && 'lg:hidden',
              )}
            >
              <div aria-hidden="true" className="mx-auto h-1 w-10 rounded-full bg-line lg:hidden" />
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-sans text-[19px] font-semibold">{panelTitle}</h2>
                <button
                  type="button"
                  aria-label={t.close}
                  onClick={() => setTool(null)}
                  className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-surface-subtle"
                >
                  <IconClose />
                </button>
              </div>
              {panel}
            </section>
          </>
        )}
      </div>
    </div>
  );
}

/**
 * Dark bar over selected text (OnlineReadSelect). Copy and dictionary only: highlights and notes need member storage
 * that does not exist yet, so they are left out instead of shown as dead buttons.
 */
function SelectionBar({ source, onDict }: { source: string; onDict: () => void }) {
  const [at, setAt] = useState<{ x: number; y: number; text: string } | null>(null);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const read = () => {
      const sel = document.getSelection();
      const text = sel?.toString().trim() ?? '';
      const box = document.querySelector('[data-testid="reader-text"]');
      if (
        !sel?.rangeCount ||
        !text ||
        !box?.contains(sel.anchorNode) ||
        !box.contains(sel.focusNode)
      )
        return setAt(null);
      const r = sel.getRangeAt(0).getBoundingClientRect();
      // Below the selection, so it does not cover the phone's own copy menu; kept inside the screen.
      setAt({
        x: Math.min(Math.max(r.left + r.width / 2, 110), window.innerWidth - 110),
        y: Math.min(r.bottom + 10, window.innerHeight - 130),
        text,
      });
      setDone(false);
    };
    document.addEventListener('selectionchange', read);
    window.addEventListener('scroll', read, { passive: true });
    return () => {
      document.removeEventListener('selectionchange', read);
      window.removeEventListener('scroll', read);
    };
  }, []);
  if (!at) return null;
  const b = 'min-h-11 whitespace-nowrap rounded-md px-3';
  return (
    <div
      role="toolbar"
      aria-label={t.selection}
      // Keep the selection when a button is pressed.
      onPointerDown={(e) => e.preventDefault()}
      onMouseDown={(e) => e.preventDefault()}
      className="fixed z-30 flex -translate-x-1/2 items-center rounded-[12px] bg-ink p-1 font-sans text-[14px] font-bold text-ground shadow-lg"
      style={{ left: at.x, top: at.y }}
    >
      <button type="button" className={b} onClick={onDict}>
        {t.tools.dict}
      </button>
      <button
        type="button"
        className={b}
        onClick={() =>
          void navigator.clipboard?.writeText(`${at.text}\n— ${source}`).then(() => setDone(true))
        }
      >
        <span aria-live="polite">{done ? t.copied : t.copy}</span>
      </button>
    </div>
  );
}

/** Keeps a non-default edition when moving to the previous or next text. */
const edQuery = (doc: Doc) =>
  doc.editions && doc.source.edition.id !== doc.editions[0]?.id
    ? `?ed=${encodeURIComponent(doc.source.edition.id)}`
    : '';

/**
 * Edition picker and ไทย / บาลี switch (TipiTreeReader tool bar). Built from the editions the corpus says hold this
 * text, so every option opens something; with one edition the bar shows its name only.
 */
function EditionSwitch({ doc }: { doc: Doc }) {
  const router = useRouter();
  const editions = doc.editions ?? [];
  const now = doc.source.edition;
  const go = (id: string) => router.push(`?ed=${encodeURIComponent(id)}`, { scroll: false });
  const languages = [...new Set(editions.map((e) => e.language))];
  return (
    <div className="flex flex-none items-center gap-3 text-[14px]">
      <label className="hidden items-center gap-2 text-ink-muted xl:flex">
        {t.edition}:
        <select
          value={now.id}
          onChange={(e) => go(e.target.value)}
          className="min-h-11 rounded-md border border-border bg-surface px-3 font-semibold text-ink"
        >
          {editions.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>
      </label>
      {languages.length > 1 && (
        <div
          role="group"
          aria-label={t.languageLabel}
          className="flex rounded-full border border-border bg-surface-subtle p-[2px]"
        >
          {languages.map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={l === now.language}
              onClick={() => go(editions.find((e) => e.language === l)!.id)}
              className={cn(
                'min-h-11 rounded-full px-3 font-semibold',
                l === now.language ? 'bg-surface text-kasaya-deep shadow-sm' : 'text-ink-muted',
              )}
            >
              {t.languageShort(l)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ReaderHeader({ doc }: { doc: Doc }) {
  const first = doc.paragraphs.find((p) => p.n)?.n;
  const last = [...doc.paragraphs].reverse().find((p) => p.n)?.n;
  return (
    <header className="flex flex-col gap-3 border-b border-line pb-5">
      {doc.crumbs.length > 0 && (
        <span className="text-[14px] font-semibold text-kasaya-deep">{doc.crumbs.join(' · ')}</span>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-[24px] leading-[1.35] md:text-[32px]">{doc.title}</h1>
        {doc.volume && (
          <span className="rounded-md border border-kasaya-deep px-2 py-1 text-[14px] font-semibold text-kasaya-deep">
            {knowledge.vol(thaiNum(doc.volume))}
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-[14px]">
        {first && (
          <span className="rounded-full border border-line bg-surface px-3 py-1 text-ink">
            {first === last ? t.para(first) : t.paraRange(first, last!)} ({doc.source.edition.name})
          </span>
        )}
        <span className="text-ink-muted">
          {t.edition}: <b className="text-ink">{doc.source.edition.name}</b>
        </span>
        <span className="ml-auto">
          <CopyButton
            text={doc.paragraphs.map((p) => `${p.n} ${p.text}`).join('\n\n')}
            label={t.copyAll}
          />
        </span>
      </div>
    </header>
  );
}

function ParaMenu({ text, link }: { text: string; link: string }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState('');
  const copy = (v: string, msg: string) =>
    void navigator.clipboard?.writeText(v).then(() => {
      setDone(msg);
      setOpen(false);
      setTimeout(() => setDone(''), 2000);
    });
  return (
    <span className="relative flex items-center">
      <button
        type="button"
        aria-expanded={open}
        aria-label={t.paraMenu}
        onClick={() => setOpen((o) => !o)}
        className="flex h-11 w-11 items-center justify-center rounded-full text-[18px] text-ink-muted hover:bg-surface-subtle"
      >
        ⋯
      </button>
      {open && (
        <span className="absolute left-0 top-11 z-10 flex w-max flex-col rounded-md border border-line bg-surface py-1 text-[14px] text-ink shadow-md">
          <button
            type="button"
            onClick={() => copy(text, t.copied)}
            className="min-h-11 px-4 text-left hover:bg-surface-subtle"
          >
            {t.copyPara}
          </button>
          <button
            type="button"
            onClick={() => copy(link, t.copied)}
            className="min-h-11 px-4 text-left hover:bg-surface-subtle"
          >
            {t.copyLink}
          </button>
        </span>
      )}
      <span aria-live="polite" className="ml-1 text-[13px] text-bodhi">
        {done}
      </span>
    </span>
  );
}

function EndCard({ doc }: { doc: Doc }) {
  return (
    <section
      aria-label={t.endOf(doc.title)}
      className="flex flex-col items-center gap-4 py-6 text-center"
    >
      <p className="font-sans text-[15px] text-ink-muted">— {t.endOf(doc.title)} —</p>
      {doc.next && (
        <Link
          href={`/knowledge/tipitaka/${doc.next.path}${edQuery(doc)}`}
          className="flex w-full max-w-[520px] items-center justify-between gap-3 rounded-lg border border-kasaya-deep/40 bg-sand p-5 text-left text-ink no-underline hover:text-ink"
        >
          <span className="flex flex-col">
            <span className="text-[13px] text-ink-muted">{t.next}</span>
            <b className="text-[18px]">{doc.next.title}</b>
          </span>
          <span aria-hidden="true">›</span>
        </Link>
      )}
      <nav
        aria-label="เรื่องก่อนและถัดไป"
        className="flex w-full max-w-[520px] flex-wrap justify-between gap-3 font-sans text-[15px]"
      >
        {doc.prev ? (
          <Link
            href={`/knowledge/tipitaka/${doc.prev.path}${edQuery(doc)}`}
            className="min-h-touch py-2"
          >
            ‹ {t.prev}: {doc.prev.title}
          </Link>
        ) : (
          <span />
        )}
        <Link href="/knowledge/tipitaka" className="min-h-touch py-2">
          {t.backToc}
        </Link>
      </nav>
    </section>
  );
}

function TocBody({
  pitakaName,
  nodes,
  current,
  q,
  setQ,
}: {
  pitakaName?: string;
  nodes: TreeNode[];
  current?: string;
  q: string;
  setQ: (v: string) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-label={t.tocFilter}
        placeholder={t.tocFilter}
        className="min-h-[48px] rounded-md border border-border bg-surface px-4 text-[15px] text-ink"
      />
      {pitakaName && <p className="text-[14px] font-semibold">{pitakaName}</p>}
      {nodes.length ? (
        <TreeList nodes={nodes} current={current} />
      ) : (
        <p className="text-[14px] text-ink-muted">{t.tocNone}</p>
      )}
    </div>
  );
}

function TypeBody({ prefs, change }: { prefs: Prefs; change: (p: Partial<Prefs>) => void }) {
  const seg = (on: boolean) =>
    cn(
      'min-h-11 flex-1 rounded-full border px-3 text-[14px] font-semibold',
      on ? 'border-kasaya-deep bg-kasaya-deep text-surface' : 'border-border bg-surface text-ink',
    );
  return (
    <div className="flex flex-col gap-5">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-[14px] font-semibold">{t.sizeLabel}</legend>
        <div className="flex items-center gap-1">
          <span aria-hidden="true" className="text-[13px]">
            ก
          </span>
          {SIZES.map((s, i) => (
            <button
              key={s}
              type="button"
              aria-pressed={prefs.size === i}
              aria-label={`${t.sizeLabel} ${thaiNum(s)}`}
              onClick={() => change({ size: i })}
              className={cn(
                'flex h-11 flex-1 items-center justify-center rounded-md border text-[13px] font-semibold',
                prefs.size === i
                  ? 'border-kasaya-deep bg-sand text-kasaya-deep'
                  : 'border-line bg-surface text-ink',
              )}
            >
              {thaiNum(s)}
            </button>
          ))}
          <span aria-hidden="true" className="text-[20px]">
            ก
          </span>
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-[14px] font-semibold">{t.leading}</legend>
        <div className="flex gap-2">
          {(['tight', 'normal', 'loose'] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={prefs.leading === k}
              onClick={() => change({ leading: k })}
              className={seg(prefs.leading === k)}
            >
              {t.leadings[k]}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-[14px] font-semibold">{t.measure}</legend>
        <div className="flex gap-2">
          <button
            type="button"
            aria-pressed={!prefs.wide}
            onClick={() => change({ wide: false })}
            className={seg(!prefs.wide)}
          >
            {t.measureFit}
          </button>
          <button
            type="button"
            aria-pressed={prefs.wide}
            onClick={() => change({ wide: true })}
            className={seg(prefs.wide)}
          >
            {t.measureFull}
          </button>
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-[14px] font-semibold">{t.background}</legend>
        <div className="flex gap-2">
          {(['light', 'paper', 'dark'] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={prefs.theme === k}
              onClick={() => change({ theme: k })}
              className={seg(prefs.theme === k)}
            >
              {t.themes[k]}
            </button>
          ))}
        </div>
      </fieldset>
      <label className="flex min-h-11 items-center justify-between gap-3 text-[15px] font-semibold">
        {t.showNums}
        <input
          type="checkbox"
          checked={prefs.nums}
          onChange={(e) => change({ nums: e.target.checked })}
          className="h-6 w-6 accent-kasaya-deep"
        />
      </label>
      <p className="text-[13px] text-ink-muted">{t.remember}</p>
    </div>
  );
}
