'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Doc, Paragraph, Pitaka, TreeNode } from '@/lib/corpus';
import { board as boardText } from '@/i18n/th-board';
import { knowledge } from '@/i18n/th-knowledge';
import { cn } from '@/lib/cn';
import { thaiNum } from '@/lib/thai-num';
import {
  IconBack,
  IconBook,
  IconBookmark,
  IconClose,
  IconSearch,
  IconSparkle,
} from '@/components/ui/icons';
import { IconInfo, IconLink, IconMenu, IconUpDown, GlyphAa } from './reader-icons';
import { CopyAction } from './cite-actions';
import { OpenBoardPanel } from './reader-board';
import { filterTree, TreeList } from './tree-list';

const t = knowledge.reader;
const x = knowledge.explorer;
/** `board` has no button of its own: it opens from the อ้างอิง panel (ReadDeskBoard). */
type Tool = 'search' | 'dict' | 'marks' | 'cite' | 'type' | 'ai' | 'toc' | 'board';
const SIZES = [18, 20, 22, 24, 26, 28, 32] as const;
const LEADING = { tight: 1.6, normal: 1.8, loose: 2 } as const;
type Prefs = {
  size: number;
  leading: keyof typeof LEADING;
  wide: boolean;
  theme: 'light' | 'paper' | 'dark';
  nums: boolean;
};
// Boards (ReadDeskType): ๑๘ and โปร่ง are the defaults.
const DEFAULT: Prefs = { size: 0, leading: 'loose', wide: false, theme: 'light', nums: true };
const KEY = 'matchima.reader';

/**
 * Colours of the three backgrounds, as CSS variables on the reader shell so that bars, contents, rail, panels and
 * the text all change together (OnlineReadPaper, OnlineReadDark). light and paper map to tokens.json; the dark values
 * are the board's `[data-theme="dark"]` (docs/design/matchima-org/screens/theme/matchima.css) and are not tokens yet.
 */
const THEME: Record<Prefs['theme'], Record<string, string>> = {
  light: {
    canvas: 'var(--ground)',
    surface: 'var(--surface)',
    subtle: 'var(--surface-subtle)',
    sel: 'var(--sand)',
    line: 'var(--line)',
    strong: 'var(--border)',
    soft: 'var(--kasaya)',
    ink: 'var(--ink)',
    muted: 'var(--ink-muted)',
    act: 'var(--kasaya-deep)',
    onact: 'var(--surface)',
    edge: 'var(--kasaya-deep)',
  },
  paper: {
    canvas: 'var(--sand)',
    surface: 'var(--sand)',
    subtle: 'var(--surface-subtle)',
    sel: 'var(--surface)',
    line: 'var(--line)',
    strong: 'var(--border)',
    soft: 'var(--kasaya)',
    ink: 'var(--ink)',
    muted: 'var(--ink-muted)',
    act: 'var(--kasaya-deep)',
    onact: 'var(--surface)',
    edge: 'var(--kasaya-deep)',
  },
  dark: {
    canvas: 'var(--reader-night)',
    surface: 'var(--ink)',
    subtle: 'var(--reader-night-raised)',
    sel: 'var(--reader-night-raised)',
    line: 'var(--ink-muted)',
    strong: 'var(--border)',
    soft: 'var(--border)',
    ink: 'var(--ground)',
    muted: 'var(--reader-night-muted)',
    act: 'var(--brand-cream)',
    onact: 'var(--reader-night)',
    edge: 'var(--brand-cream)',
  },
};

// Class strings on the theme variables (written out in full so Tailwind finds them).
const c = {
  canvas: 'bg-[var(--r-canvas)]',
  surface: 'bg-[var(--r-surface)]',
  subtle: 'bg-[var(--r-subtle)]',
  ink: 'text-[color:var(--r-ink)]',
  muted: 'text-[color:var(--r-muted)]',
  line: 'border-[color:var(--r-line)]',
  strong: 'border-[color:var(--r-strong)]',
  act: 'bg-[var(--r-act)] text-[color:var(--r-onact)]',
  accent: 'text-[color:var(--r-act)]',
  // Selected tile / chip: soft fill, accent border + text (ReadDeskType)
  on: 'border-[1.5px] border-[color:var(--r-edge)] bg-[var(--r-subtle)] text-[color:var(--r-act)]',
  off: 'border border-[color:var(--r-line)] bg-[var(--r-surface)] text-[color:var(--r-ink)]',
};

const langKind = (language: string) =>
  language.startsWith('ภาษาบาลี') ? 'pali' : language === 'ภาษาไทย' ? 'thai' : 'other';

/**
 * Reading room app (TipiTreeReader, TipiReaderM, OnlineRead*, ReadDesk*, ReadMob*): the tool bar sits in the text
 * column with its progress line, contents on the left (a sheet below 1280px), a tool rail on the right that opens a
 * 528px panel (an overlay below 1280px, a bottom sheet on a phone): search, dictionary, bookmarks, citation, type
 * settings, ask AI. Settings are kept on this device only after the reader changes them (board ReadDeskType).
 */
export function ReaderApp({
  doc,
  tree,
  current,
  crumbs,
  backHref,
  cite,
  citeSheet,
  boardPanel,
  banner,
  canSignIn,
  pali,
  both,
}: {
  doc: Doc;
  /** Contents: one root per pitaka (id = pitaka), each holding that pitaka's groups. */
  tree?: TreeNode[];
  current?: string;
  /** Names above the text: หอไตร, pitaka, groups, title. */
  crumbs: string[];
  backHref: string;
  /** The source box shown under the text (server-rendered). */
  cite: React.ReactNode;
  /** The อ้างอิง panel (server-rendered). */
  citeSheet: React.ReactNode;
  /** "กระทู้ที่อ้างข้อนี้" (server-rendered), when ลานสนทนา has threads on this text. */
  boardPanel?: React.ReactNode;
  /** Sample-data notice (only while the fake corpus is used). */
  banner?: React.ReactNode;
  canSignIn: boolean;
  /** Paragraphs of the Pali edition, only when the corpus holds one and the reader asked for บาลี/ไทย. */
  pali?: Paragraph[];
  both: boolean;
}) {
  const [tool, setTool] = useState<Tool | null>(null);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT);
  const [tocOpen, setTocOpen] = useState(true);
  const [progress, setProgress] = useState(0);
  const [q, setQ] = useState('');
  const [tocQ, setTocQ] = useState('');
  const [only, setOnly] = useState<Pitaka | 'all'>('all');
  const [depth, setDepth] = useState(0);
  const root = useRef<HTMLDivElement>(null);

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
      // Rail, contents and panel start under the site header and grow to the top once it has scrolled away.
      const head = document.querySelector('[data-testid="site-header"]')?.getBoundingClientRect();
      root.current?.style.setProperty('--hg', `${Math.max(0, Math.round(head?.bottom ?? 0))}px`);
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  // An @ tag of ลานสนทนา opens the text at its item (#p๙). The text streams in after the page has settled, so the
  // browser's own jump finds nothing: jump once the text is here, after the saved type size has been applied.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!/^p[๐-๙]+$/.test(id)) return;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView());
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!tool) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setTool(null);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [tool]);

  // The stacked iPad contents sit above the text: bring them into view when opened from further down the page.
  const stacked = useRef<HTMLElement>(null);
  useEffect(() => {
    if (tool !== 'toc' || !stacked.current) return;
    if (stacked.current.getBoundingClientRect().top < 0)
      stacked.current.scrollIntoView({ block: 'start' });
  }, [tool]);

  const hits = useMemo(
    () => (q.trim() ? doc.paragraphs.filter((p) => p.text.includes(q.trim())) : []),
    [q, doc.paragraphs],
  );
  const shownTree = useMemo(
    () =>
      tree
        ? filterTree(
            tree.filter((r) => only === 'all' || r.id === only),
            tocQ.trim(),
          )
        : [],
    [tree, tocQ, only],
  );
  const toggle = (v: Tool) => setTool((cur) => (cur === v ? null : v));
  const px = SIZES[prefs.size] ?? SIZES[0];
  const vars = {
    '--hg': '72px',
    ...Object.fromEntries(Object.entries(THEME[prefs.theme]).map(([k, v]) => [`--r-${k}`, v])),
  } as React.CSSProperties;

  // The contents column shows from 1280px while no tool is open; otherwise a floating สารบัญ button stands for it.
  const tocShown = !!tree && tocOpen && !tool;
  const openToc = () => {
    if (window.matchMedia('(min-width: 1280px)').matches) {
      setTool(null);
      setTocOpen(true);
    } else toggle('toc');
  };

  const TOOLS: {
    id: Tool;
    label: string;
    short: string;
    Icon: (p: { size?: number }) => React.ReactElement;
  }[] = [
    { id: 'search', label: t.tools.search, short: t.tools.searchShort, Icon: IconSearch },
    { id: 'dict', label: t.tools.dict, short: t.tools.dict, Icon: IconBook },
    { id: 'marks', label: t.tools.marks, short: t.tools.marks, Icon: IconBookmark },
    { id: 'cite', label: t.tools.cite, short: t.tools.cite, Icon: IconLink },
    { id: 'type', label: t.tools.type, short: t.tools.type, Icon: GlyphAa },
    { id: 'ai', label: t.tools.ai, short: t.tools.ai, Icon: IconSparkle },
  ];
  const toolButton = (v: (typeof TOOLS)[number], cls: string, short: boolean) => {
    const on = tool === v.id || (v.id === 'cite' && tool === 'board');
    return (
      <button
        key={v.id}
        type="button"
        aria-pressed={on}
        aria-controls={on ? 'reader-panel' : undefined}
        onClick={() => toggle(v.id)}
        className={cn(cls, on && 'bg-[var(--r-subtle)] text-[color:var(--r-act)]')}
      >
        <v.Icon size={short ? 22 : 24} />
        <span>{short ? v.short : v.label}</span>
      </button>
    );
  };

  const field =
    'flex items-center gap-3 rounded-full border-[1.5px] bg-[var(--r-surface)] pl-[22px] pr-[6px] text-[16px] border-[color:var(--r-strong)] focus-within:border-[color:var(--r-edge)] focus-within:shadow-[0_0_0_3px_var(--r-sel)]';
  const help = 'm-0 text-[14px] leading-[1.9] text-[color:var(--r-muted)]';

  const panel = (() => {
    switch (tool) {
      case 'toc':
        return tree ? (
          <TocBody
            roots={tree}
            nodes={shownTree}
            current={current}
            q={tocQ}
            setQ={setTocQ}
            only={only}
            setOnly={setOnly}
            depth={depth}
            setDepth={setDepth}
          />
        ) : null;
      case 'search':
        return (
          <div className="flex flex-col gap-[18px]">
            <label className={cn(field, 'h-[60px] md:h-[62px]')}>
              <IconSearch size={22} />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                aria-label={t.searchIn}
                placeholder={t.searchPlaceholder}
                className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-[color:var(--r-muted)]"
              />
            </label>
            <div className={cn('grid grid-cols-2 gap-1 rounded-[12px] p-[6px]', c.subtle)}>
              <span
                aria-current="true"
                className={cn(
                  'flex h-[52px] items-center justify-center rounded-[8px] text-[15px] font-bold shadow-[0_1px_3px_rgba(17,15,13,.12)]',
                  c.surface,
                )}
              >
                {t.scopePage}
              </span>
              <Link
                href={`/search${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`}
                className={cn(
                  'flex h-[52px] items-center justify-center rounded-[8px] text-[15px] font-bold no-underline',
                  c.muted,
                  'hover:text-[color:var(--r-ink)]',
                )}
              >
                {t.scopeAll}
              </Link>
            </div>
            <p className={help}>{t.searchHelp}</p>
            {q.trim() && (
              <p role="status" className="text-[14px] text-[color:var(--r-muted)]">
                {t.hits(thaiNum(hits.length))}
              </p>
            )}
            <ul className="flex flex-col gap-2">
              {hits.map((p, i) => (
                <li key={p.n || i}>
                  <a
                    href={p.n ? `#p${p.n}` : undefined}
                    onClick={() => setTool(null)}
                    className={cn(
                      'flex flex-col gap-1 rounded-md border p-3 no-underline hover:text-[color:var(--r-ink)]',
                      c.off,
                    )}
                  >
                    {p.n && <b className={cn('text-[13px]', c.accent)}>{t.para(p.n)}</b>}
                    <span className="line-clamp-2 text-[15px]">{p.text}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        );
      case 'dict':
        return (
          <div className="flex flex-col gap-[18px]">
            <DictSearch field={field} />
            <p className={help}>{t.dictHelp}</p>
            <div
              className={cn(
                'flex flex-col gap-3 rounded-lg border border-dashed border-[color:var(--r-edge)] p-4',
                c.surface,
              )}
            >
              <b className={c.accent}>{knowledge.dict.state}</b>
              <p className="text-[15px]">{knowledge.dict.body}</p>
              <Link
                href="/knowledge/dict"
                className="text-[14px] font-semibold text-[color:var(--r-act)]"
              >
                {knowledge.dict.title} ›
              </Link>
            </div>
          </div>
        );
      case 'marks':
        return (
          <div
            className={cn(
              'flex flex-col gap-3 rounded-[12px] border-[1.5px] border-dashed px-[26px] py-[22px]',
              c.strong,
            )}
          >
            <p className="m-0 text-[14px] leading-[1.9] text-[color:var(--r-muted)]">
              {t.marksNeedLogin}
            </p>
            {canSignIn && (
              <Link
                href={`/login?next=${encodeURIComponent(`/knowledge/tipitaka/${current ?? ''}`)}`}
                className="min-h-11 py-2 font-semibold text-[color:var(--r-act)]"
              >
                {t.signIn} ›
              </Link>
            )}
          </div>
        );
      case 'cite':
        return (
          <OpenBoardPanel.Provider value={() => setTool('board')}>
            {citeSheet}
          </OpenBoardPanel.Provider>
        );
      case 'board':
        return <>{boardPanel}</>;
      case 'type':
        return <TypeBody prefs={prefs} change={change} />;
      case 'ai':
        return <AiBody title={doc.title} field={field} help={help} />;
      default:
        return null;
    }
  })();
  const panelTitle =
    tool === 'board' ? boardText.reader.title : tool && tool !== 'toc' ? t.panel[tool] : t.toc;
  const first = doc.paragraphs.find((p) => p.n)?.n;
  const last = [...doc.paragraphs].reverse().find((p) => p.n)?.n;
  const range = first ? (first === last ? t.para(first) : t.paraRange(first, last!)) : '';
  const group = crumbs.length > 1 ? crumbs[crumbs.length - 2] : undefined;
  const title = crumbs[crumbs.length - 1];
  const edit = edQuery(doc, both);

  const paliFor = (p: Paragraph, i: number) =>
    pali ? (pali.find((q2) => q2.n && q2.n === p.n) ?? pali[i]) : undefined;

  return (
    <div
      ref={root}
      className={cn('flex flex-col', c.canvas, c.ink)}
      style={vars}
      data-reader-theme={prefs.theme}
    >
      <div className="flex w-full">
        {tocShown && (
          <nav
            aria-label={t.toc}
            className={cn(
              'sticky top-0 hidden h-[calc(100dvh_-_var(--hg))] w-[420px] flex-none flex-col self-start border-r xl:flex',
              c.canvas,
              c.line,
            )}
          >
            <span className="flex-none px-5 pb-1 pt-[18px] text-[18px] font-bold">{t.toc}</span>
            <TocBody
              roots={tree!}
              nodes={shownTree}
              current={current}
              q={tocQ}
              setQ={setTocQ}
              only={only}
              setOnly={setOnly}
              depth={depth}
              setDepth={setDepth}
            />
          </nav>
        )}
        <div className="relative flex min-w-0 flex-1 flex-col">
          {/* Tool bar (sticky at the top: phones have no site header here, OnlineRead; the desktop header is not sticky) */}
          <div className={cn('sticky top-0 z-30 border-b', c.canvas, c.line)}>
            <div className="flex h-14 items-center gap-1 pl-1 pr-2 md:hidden">
              <Link
                href={backHref}
                aria-label={t.back}
                className="flex h-11 w-11 flex-none items-center justify-center rounded-full text-[color:var(--r-ink)]"
              >
                <IconBack />
              </Link>
              <nav
                aria-label="ตำแหน่ง"
                className="min-w-0 flex-1 truncate text-[14px] text-[color:var(--r-muted)]"
              >
                {group && <span>{group} › </span>}
                <b className={c.ink}>{title}</b>
              </nav>
              {tree && (
                <button
                  type="button"
                  onClick={() => toggle('toc')}
                  aria-pressed={tool === 'toc'}
                  className={cn(
                    'flex h-11 flex-none items-center gap-2 rounded-full border px-[14px] text-[14px] font-bold max-[359px]:px-2',
                    c.surface,
                    c.line,
                    c.ink,
                  )}
                >
                  <IconMenu size={20} />
                  {t.toc}
                </button>
              )}
            </div>
            <div className="relative hidden h-[73px] items-center gap-3 px-6 md:flex">
              {tocShown && (
                <button
                  type="button"
                  onClick={() => setTocOpen(false)}
                  aria-expanded
                  aria-label={t.tocHide}
                  className={cn(
                    'absolute -left-[22px] top-4 z-10 hidden h-11 w-11 items-center justify-center rounded-full border text-[16px] shadow-[0_2px_8px_rgba(17,15,13,.08)] xl:flex',
                    c.surface,
                    c.line,
                  )}
                >
                  «
                </button>
              )}
              <Link
                href={backHref}
                aria-label={t.back}
                className="flex h-11 w-11 flex-none items-center justify-center rounded-full text-[color:var(--r-ink)]"
              >
                <IconBack />
              </Link>
              <nav
                aria-label="ตำแหน่ง"
                className="min-w-0 flex-1 truncate text-[15px] text-[color:var(--r-muted)]"
              >
                {[t.rootCrumb, ...crumbs.slice(0, -1)].map((s, i) => (
                  <span key={`${s}${i}`}>
                    {s} <span aria-hidden="true">›</span>{' '}
                  </span>
                ))}
                <b className={c.ink}>{title}</b>
              </nav>
              {doc.editions && doc.editions.length > 1 ? (
                <EditionSwitch doc={doc} both={both} size="bar" />
              ) : (
                <span className="flex-none text-[14px] text-[color:var(--r-muted)]">
                  {t.edition}: <b className={c.ink}>{doc.source.edition.name}</b>
                </span>
              )}
            </div>
            <div
              role="progressbar"
              aria-label={t.progress}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress)}
              className={cn('h-[3px]', 'bg-[var(--r-line)]')}
            >
              <div className="h-full bg-kasaya" style={{ width: `${progress}%` }} />
            </div>
          </div>
          {doc.editions && doc.editions.length > 1 && (
            <div
              className={cn(
                'flex h-14 items-center gap-2 border-b px-3 md:hidden',
                c.canvas,
                c.line,
              )}
            >
              <EditionSwitch doc={doc} both={both} size="row" />
            </div>
          )}

          {tree && (
            <div
              className={cn(
                'sticky top-[76px] z-20 hidden h-0 md:block',
                tocShown && 'xl:hidden',
                tool === 'toc' && 'md:hidden',
              )}
            >
              <button
                type="button"
                onClick={openToc}
                className={cn(
                  'ml-4 mt-4 flex h-12 items-center gap-[10px] rounded-full border px-5 text-[15px] font-bold shadow-[0_2px_8px_rgba(17,15,13,.08)]',
                  c.surface,
                  c.line,
                  c.ink,
                )}
              >
                <IconMenu size={22} />
                {t.toc}
              </button>
            </div>
          )}

          {/* iPad (768–1279px, TipiTreeReaderPad): the contents open stacked above the text, full width */}
          {tree && tool === 'toc' && (
            <nav
              aria-label={t.toc}
              ref={stacked}
              data-testid="reader-toc-stacked"
              className={cn(
                'hidden max-h-[70dvh] min-h-0 flex-col border-b px-5 pb-2 md:flex xl:hidden',
                c.canvas,
                c.line,
              )}
            >
              <div className="flex flex-none items-center justify-between gap-3 pb-1 pt-[18px]">
                <span className="text-[18px] font-bold">{t.toc}</span>
                <button
                  type="button"
                  onClick={() => setTool(null)}
                  aria-expanded
                  className={cn(
                    'flex h-11 items-center gap-2 rounded-full border px-4 text-[14px] font-bold',
                    c.surface,
                    c.line,
                    c.ink,
                  )}
                >
                  {t.tocHide}
                </button>
              </div>
              <TocBody
                roots={tree}
                nodes={shownTree}
                current={current}
                q={tocQ}
                setQ={setTocQ}
                only={only}
                setOnly={setOnly}
                depth={depth}
                setDepth={setDepth}
              />
            </nav>
          )}

          <article
            id="reader-body"
            className={cn(
              'flex w-full min-w-0 flex-col px-5 pb-24 pt-[18px] md:px-[72px] md:pt-8',
              tree && tool !== 'toc' && 'md:pt-[88px] xl:pt-8',
              tree && !tocShown && 'xl:pl-[180px]',
              !prefs.wide && 'md:max-w-[1184px]',
            )}
          >
            {banner && <div className="mb-5">{banner}</div>}
            <ReaderHeader
              doc={doc}
              kicker={crumbs.slice(1, -1).join(' · ')}
              range={range}
              onInfo={() => setTool('cite')}
            />
            <div
              data-testid="reader-text"
              className="font-reading text-[length:var(--rd-fs)] selection:bg-kasaya/40 md:text-[length:calc(var(--rd-fs)_+_1px)]"
              style={
                {
                  '--rd-fs': `${px}px`,
                  '--rd-lh': LEADING[prefs.leading],
                } as React.CSSProperties
              }
            >
              {doc.paragraphs.map((p, i) => {
                const pl = both ? paliFor(p, i) : undefined;
                return (
                  <div
                    key={p.n || `u${i}`}
                    id={p.n ? `p${p.n}` : undefined}
                    className="mt-6 scroll-mt-32 md:mt-11"
                  >
                    {p.n && prefs.nums && (
                      <div className="flex items-center gap-[10px] font-sans md:gap-3">
                        <span
                          className={cn(
                            'inline-flex h-9 items-center rounded-full px-3 text-[14px] font-bold md:h-[38px] md:px-[14px]',
                            c.subtle,
                            c.accent,
                            'max-md:text-[color:var(--r-ink)]',
                          )}
                        >
                          {t.para(p.n)}
                        </span>
                        <ParaMenu text={`${p.n} ${p.text}`} link={`${doc.permalink}#p${p.n}`} />
                      </div>
                    )}
                    {pl && (
                      <p
                        lang="pi"
                        className={cn(
                          'mt-3 rounded-[10px] px-[14px] py-3 font-reading text-[16px] leading-[1.8]',
                          c.subtle,
                          c.muted,
                        )}
                      >
                        {pl.text}
                      </p>
                    )}
                    <p className="mt-3 indent-[2em] leading-[var(--rd-lh)] max-md:leading-[calc(var(--rd-lh)_-_0.1)] md:mt-5 md:indent-[2.6em]">
                      {p.text}
                    </p>
                  </div>
                );
              })}
            </div>
            <SelectionBar
              source={`${doc.title} · ${doc.source.edition.name}`}
              onDict={() => setTool('dict')}
            />
            <EndCard doc={doc} edit={edit} />
            {tool !== 'cite' && <div className="mt-6 text-ink">{cite}</div>}
          </article>
        </div>

        <aside
          aria-label={t.toolsLabel}
          className={cn(
            'sticky top-0 z-[45] hidden h-[calc(100dvh_-_var(--hg))] w-[84px] flex-none flex-col gap-[6px] self-start border-l px-[6px] py-[10px] md:flex',
            c.canvas,
            c.line,
          )}
        >
          {TOOLS.map((v) =>
            toolButton(
              v,
              cn(
                'flex flex-col items-center gap-1 rounded-[10px] px-[2px] py-[10px] text-[13px] font-bold leading-[1.35] whitespace-nowrap hover:bg-[var(--r-subtle)]',
                c.ink,
                v.id === 'ai' && 'mt-auto',
              ),
              false,
            ),
          )}
        </aside>

        {tool && (
          <>
            <button
              type="button"
              aria-label={t.close}
              onClick={() => setTool(null)}
              className={cn(
                'fixed inset-0 z-40 bg-[rgba(17,15,13,.45)] md:top-[var(--hg)] xl:hidden',
                tool === 'toc' && 'md:hidden',
              )}
            />
            <section
              id="reader-panel"
              role="dialog"
              aria-label={panelTitle}
              className={cn(
                'fixed inset-x-0 bottom-0 z-[44] flex max-h-[86dvh] flex-col gap-[18px] overflow-y-auto rounded-t-[20px] px-5 pb-6 pt-2 shadow-[0_-8px_24px_rgba(17,15,13,.18)]',
                'md:inset-x-auto md:right-[84px] md:top-[var(--hg)] md:h-[calc(100dvh_-_var(--hg))] md:max-h-none md:w-[480px] md:rounded-none md:border-l md:px-8 md:py-[26px] md:shadow-[-8px_0_24px_rgba(17,15,13,.12)]',
                'xl:sticky xl:inset-auto xl:top-0 xl:w-[528px] xl:flex-none xl:self-start xl:shadow-none',
                c.canvas,
                c.ink,
                c.line,
                tool === 'toc' && 'md:hidden',
              )}
            >
              <div
                aria-hidden="true"
                className="mx-auto h-1 w-10 flex-none rounded-full bg-[var(--r-strong)] md:hidden"
              />
              <div className="flex flex-none items-center justify-between gap-3 max-md:pl-0 max-md:pr-0">
                <h2 className="text-[18px] font-bold md:text-[19px]">{panelTitle}</h2>
                <button
                  type="button"
                  aria-label={tool === 'cite' ? t.toolClose : t.close}
                  onClick={() => setTool(null)}
                  className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full"
                >
                  <IconClose />
                </button>
              </div>
              {panel}
            </section>
          </>
        )}
      </div>

      {/* Phone: the 6 tools (OnlineRead bottom bar), kept above the site's own bottom menu */}
      <div
        role="toolbar"
        aria-label={t.toolsLabel}
        className={cn(
          'sticky bottom-[calc(65px+max(4px,env(safe-area-inset-bottom)))] z-20 grid grid-cols-6 gap-[2px] border-t px-1 py-1 shadow-[0_-2px_12px_rgba(17,15,13,.05)] md:hidden',
          c.surface,
          c.line,
        )}
      >
        {TOOLS.map((v) =>
          toolButton(
            v,
            cn(
              'flex min-h-[60px] min-w-0 flex-col items-center justify-center gap-[2px] rounded-[10px] text-[13px] font-bold leading-[1.35] whitespace-nowrap max-[359px]:text-[11px]',
              c.ink,
            ),
            true,
          ),
        )}
      </div>

      <Link
        href="/ai"
        className={cn(
          'fixed bottom-6 right-[100px] z-[46] hidden h-14 items-center gap-2 rounded-full bg-[var(--r-act)] px-[22px] text-[16px] font-bold leading-none text-[color:var(--r-onact)] no-underline shadow-[0_6px_20px_rgba(17,15,13,.22)] hover:text-[color:var(--r-onact)] md:inline-flex',
          // left of the tool rail; with a panel open beside the text the rail is further in (ReadDesk*)
          tool && tool !== 'toc' && 'xl:right-7',
        )}
      >
        <IconSparkle size={22} />
        {t.tools.ai}
      </Link>
    </div>
  );
}

/** Pill search that goes to the dictionary page (the word list lives there). */
function DictSearch({ field }: { field: string }) {
  const router = useRouter();
  const [w, setW] = useState('');
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        router.push(`/knowledge/dict${w.trim() ? `?q=${encodeURIComponent(w.trim())}` : ''}`);
      }}
      className={cn(field, 'h-[60px]')}
    >
      <IconSearch size={22} />
      <input
        type="search"
        value={w}
        onChange={(e) => setW(e.target.value)}
        aria-label={t.dictLabel}
        placeholder={t.dictPlaceholder}
        className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-[color:var(--r-muted)]"
      />
    </form>
  );
}

/** Ask-AI panel: scope chip + question box. The question opens /ai (answers come from there). */
function AiBody({ title, field, help }: { title: string; field: string; help: string }) {
  const router = useRouter();
  const [w, setW] = useState('');
  return (
    <div className="flex flex-col gap-[18px]">
      <span
        className={cn(
          'inline-flex h-[38px] items-center self-start rounded-full px-[14px] text-[14px] font-bold',
          'bg-[var(--r-sel)]',
          c.accent,
        )}
      >
        {t.aiScope(title)}
      </span>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          router.push(`/ai${w.trim() ? `?q=${encodeURIComponent(w.trim())}` : ''}`);
        }}
        className={cn(field, 'h-[60px]')}
      >
        <IconSearch size={22} />
        <input
          type="text"
          value={w}
          onChange={(e) => setW(e.target.value)}
          aria-label={t.aiLabel}
          placeholder={t.aiPlaceholder}
          className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-[color:var(--r-muted)]"
        />
      </form>
      <p className={help}>{t.aiHelp}</p>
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
      className="fixed z-[47] flex -translate-x-1/2 items-center rounded-[12px] bg-ink p-1 font-sans text-[14px] font-bold text-ground shadow-lg"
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

/** Keeps a non-default edition (and the บาลี/ไทย view) when moving to the previous or next text. */
const edQuery = (doc: Doc, both: boolean) => {
  const p: string[] = [];
  if (doc.editions && doc.source.edition.id !== doc.editions[0]?.id)
    p.push(`ed=${encodeURIComponent(doc.source.edition.id)}`);
  if (both) p.push('view=both');
  return p.length ? `?${p.join('&')}` : '';
};

/**
 * Edition picker and the บาลี | ไทย | บาลี/ไทย switch (TipiTreeReader tool bar, OnlineRead row 2). Built from the
 * editions the corpus says hold this text, so every option opens something. The บาลี/ไทย option is offered only when
 * the corpus holds both a Thai and a Pali edition; it shows the Pali edition's own text above each Thai paragraph.
 */
function EditionSwitch({ doc, both, size }: { doc: Doc; both: boolean; size: 'bar' | 'row' }) {
  const router = useRouter();
  const editions = doc.editions ?? [];
  const now = doc.source.edition;
  const go = (id: string, view?: 'both') =>
    router.push(`?ed=${encodeURIComponent(id)}${view ? `&view=${view}` : ''}`, { scroll: false });
  const thai = editions.find((e) => langKind(e.language) === 'thai');
  const paliEd = editions.find((e) => langKind(e.language) === 'pali');
  const languages = [...new Set(editions.map((e) => e.language))];
  const options: { key: string; label: string; on: boolean; open: () => void }[] =
    thai && paliEd
      ? [
          {
            key: 'pali',
            label: t.languageShort(paliEd.language),
            on: !both && langKind(now.language) === 'pali',
            open: () => go(paliEd.id),
          },
          {
            key: 'thai',
            label: t.languageShort(thai.language),
            on: !both && langKind(now.language) === 'thai',
            open: () => go(thai.id),
          },
          { key: 'both', label: t.languageBoth, on: both, open: () => go(thai.id, 'both') },
        ]
      : languages.length > 1
        ? languages.map((l) => ({
            key: l,
            label: t.languageShort(l),
            on: l === now.language,
            open: () => go(editions.find((e) => e.language === l)!.id),
          }))
        : [];
  const row = size === 'row';
  return (
    <>
      {!row && (
        <span className="hidden flex-none text-[14px] text-[color:var(--r-muted)] lg:inline">
          {t.edition}:
        </span>
      )}
      <span className={cn('relative flex-none', row ? 'min-w-0 flex-1' : 'w-[150px] lg:w-[176px]')}>
        <select
          aria-label={t.edition}
          value={now.id}
          onChange={(e) => go(e.target.value)}
          className={cn(
            'w-full appearance-none rounded-[8px] border pl-3 pr-9 text-[14px] font-normal md:h-12 md:pl-[14px] md:text-[15px]',
            row ? 'h-11' : 'h-12',
            c.surface,
            c.line,
            c.ink,
          )}
        >
          {editions.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>
        <IconUpDown
          size={18}
          className="pointer-events-none absolute right-[10px] top-1/2 -translate-y-1/2 text-[color:var(--r-muted)]"
        />
      </span>
      {options.length > 1 && (
        <div
          role="group"
          aria-label={t.languageLabel}
          className={cn('inline-flex flex-none rounded-[12px]', c.subtle, row ? 'p-[3px]' : 'p-1')}
        >
          {options.map((o) => (
            <button
              key={o.key}
              type="button"
              aria-pressed={o.on}
              onClick={o.open}
              className={cn(
                'inline-flex items-center whitespace-nowrap rounded-[8px] px-[10px] text-[14px] font-bold max-[359px]:px-[6px]',
                row ? 'h-10' : 'h-11 md:px-[14px] md:text-[15px]',
                o.on
                  ? 'bg-[var(--r-surface)] text-[color:var(--r-ink)] shadow-[0_1px_3px_rgba(17,15,13,.12)]'
                  : 'text-[color:var(--r-muted)]',
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function ReaderHeader({
  doc,
  kicker,
  range,
  onInfo,
}: {
  doc: Doc;
  kicker: string;
  range: string;
  onInfo: () => void;
}) {
  const kick = [kicker, ...doc.crumbs.filter((cr) => !kicker.includes(cr))]
    .filter(Boolean)
    .join(' · ');
  const editions = doc.editions?.length ?? 0;
  return (
    <header className="flex flex-col">
      {kick && <span className="text-[14px] text-[color:var(--r-muted)]">{kick}</span>}
      <div className="mt-[6px] flex flex-wrap items-center gap-3 md:mt-2 md:gap-4">
        <h1 className="text-[21px] leading-[1.4] md:text-[26px]">{doc.title}</h1>
        {doc.volume && (
          <span className="inline-flex h-[30px] items-center rounded-[8px] border-[1.5px] border-[color:var(--r-edge)] px-2 text-[14px] font-bold text-[color:var(--r-act)] md:h-[34px] md:px-[10px]">
            {knowledge.vol(thaiNum(doc.volume))}
          </span>
        )}
      </div>
      <div className="mt-[14px] flex flex-wrap items-center gap-2 text-[14px] md:mt-[18px] md:gap-[10px]">
        {range && (
          <span className="inline-flex h-9 items-center rounded-full bg-[var(--r-subtle)] px-3 md:h-10 md:px-[14px]">
            {range} ({doc.source.edition.name})
          </span>
        )}
        {editions > 1 && (
          <>
            <span className="text-[color:var(--r-muted)]">
              {t.editionsCount(thaiNum(editions))}
            </span>
            <button
              type="button"
              onClick={onInfo}
              aria-label={t.editionsInfo}
              className="-m-[11px] hidden h-11 w-11 items-center justify-center text-[color:var(--r-muted)] md:flex"
            >
              <IconInfo size={22} />
            </button>
          </>
        )}
        <span className="hidden flex-1 md:block" />
        <CopyAction
          kind="all"
          text={doc.paragraphs.map((p) => `${p.n} ${p.text}`).join('\n\n')}
          label={t.copyAll}
          className="max-md:mt-[6px] max-md:basis-auto"
        />
      </div>
      <hr className="mb-0 mt-[18px] w-full border-0 border-t border-[color:var(--r-line)] md:mt-6" />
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
  const item = 'min-h-11 px-4 text-left hover:bg-[var(--r-subtle)]';
  return (
    <span className="relative flex items-center">
      <button
        type="button"
        aria-expanded={open}
        aria-label={t.paraMenu}
        onClick={() => setOpen((o) => !o)}
        className="flex h-11 w-11 items-center justify-center rounded-full text-[16px] tracking-[2px] text-[color:var(--r-ink)] hover:bg-[var(--r-subtle)] md:text-[18px]"
      >
        ···
      </button>
      {open && (
        <span
          className={cn(
            'absolute left-0 top-11 z-10 flex w-max flex-col rounded-md border py-1 text-[14px] shadow-md',
            c.surface,
            c.line,
            c.ink,
          )}
        >
          <button type="button" onClick={() => copy(text, t.copied)} className={item}>
            {t.copyPara}
          </button>
          <button type="button" onClick={() => copy(link, t.copied)} className={item}>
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

function EndCard({ doc, edit }: { doc: Doc; edit: string }) {
  const group = doc.crumbs[doc.crumbs.length - 1];
  return (
    <section aria-label={t.endOf(doc.title)} className="mt-7 flex flex-col font-sans">
      <p className="m-0 text-center text-[14px] text-[color:var(--r-muted)]">
        {t.endOf(doc.title)}
      </p>
      {doc.next && (
        <Link
          href={`/knowledge/tipitaka/${doc.next.path}${edit}`}
          className="mt-4 flex flex-col gap-[2px] rounded-[14px] border border-[color:var(--r-soft)] bg-[var(--r-sel)] px-[18px] py-4 text-[color:var(--r-ink)] no-underline hover:text-[color:var(--r-ink)] md:max-w-[520px]"
        >
          <span className="text-[13px] text-[color:var(--r-muted)]">{t.next}</span>
          <b className="text-[17px]">{doc.next.title} ›</b>
        </Link>
      )}
      <Link
        href="/knowledge/tipitaka"
        className="mt-[10px] flex h-12 items-center justify-center rounded-full border-[1.5px] border-[color:var(--r-strong)] px-5 text-center text-[14px] font-bold text-[color:var(--r-ink)] no-underline hover:text-[color:var(--r-ink)] md:max-w-[520px]"
      >
        {group ? t.backToGroup(group) : t.backToc}
      </Link>
      {doc.prev && (
        <Link
          href={`/knowledge/tipitaka/${doc.prev.path}${edit}`}
          className="mt-1 flex min-h-touch items-center py-2 text-[15px] text-[color:var(--r-act)] md:max-w-[520px]"
        >
          ‹ {t.prev}: {doc.prev.title}
        </Link>
      )}
    </section>
  );
}

function TocBody({
  roots,
  nodes,
  current,
  q,
  setQ,
  only,
  setOnly,
  depth,
  setDepth,
}: {
  roots: TreeNode[];
  nodes: TreeNode[];
  current?: string;
  q: string;
  setQ: (v: string) => void;
  only: Pitaka | 'all';
  setOnly: (v: Pitaka | 'all') => void;
  depth: number;
  setDepth: (n: number) => void;
}) {
  const chip = (on: boolean) =>
    cn(
      'flex h-10 flex-none items-center rounded-full px-3 text-[15px] font-bold whitespace-nowrap md:px-4',
      on ? c.act : cn('border', c.strong, c.surface, c.ink),
    );
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        className={cn(
          'flex flex-none flex-col gap-[10px] border-b px-[14px] py-3 md:px-0 xl:px-[14px]',
          c.line,
        )}
      >
        <label
          className={cn(
            'flex h-12 items-center gap-3 rounded-full border-[1.5px] pl-[18px] pr-[6px]',
            c.surface,
            c.strong,
          )}
        >
          <IconSearch size={22} />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label={t.tocFilter}
            placeholder={t.tocFilter}
            className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-[color:var(--r-muted)]"
          />
        </label>
        {roots.length > 1 && (
          <div
            role="group"
            aria-label={x.pitakaChips}
            className="-mx-[14px] flex gap-2 overflow-x-auto px-[14px] md:mx-0 md:px-0 xl:-mx-[14px] xl:px-[14px]"
          >
            <button
              type="button"
              aria-pressed={only === 'all'}
              onClick={() => setOnly('all')}
              className={chip(only === 'all')}
            >
              {x.all}
            </button>
            {roots.map((r) => (
              <button
                key={r.id}
                type="button"
                aria-pressed={only === r.id}
                onClick={() => setOnly(r.id as Pitaka)}
                className={chip(only === r.id)}
              >
                {x.short[r.id as Pitaka] ?? r.label}
              </button>
            ))}
          </div>
        )}
        <div role="group" aria-label={x.depth} className="flex flex-wrap items-center gap-2">
          <span className="text-[14px] text-[color:var(--r-muted)]">{x.depth}</span>
          <div className={cn('inline-flex gap-[2px] rounded-[10px] p-[3px]', c.subtle)}>
            {x.levels.map((label, i) => (
              <button
                key={label}
                type="button"
                aria-pressed={depth === i + 1}
                onClick={() => setDepth(i + 1)}
                className={cn(
                  'min-h-11 rounded-[8px] px-3 text-[14px] font-bold xl:min-h-10',
                  depth === i + 1
                    ? 'bg-[var(--r-surface)] text-[color:var(--r-ink)] shadow-[0_1px_3px_rgba(17,15,13,.12)]'
                    : 'text-[color:var(--r-muted)]',
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-1 pb-6 pt-[6px]">
        {nodes.length ? (
          <TreeList key={depth} nodes={nodes} current={current} depth={depth} query={q.trim()} />
        ) : (
          <p className="px-3 py-2 text-[14px] text-[color:var(--r-muted)]">{t.tocNone}</p>
        )}
      </div>
    </div>
  );
}

function TypeBody({ prefs, change }: { prefs: Prefs; change: (p: Partial<Prefs>) => void }) {
  const tile = (on: boolean) =>
    cn(
      'flex h-14 items-center justify-center gap-2 rounded-[10px] px-1 text-[15px] font-bold',
      on ? c.on : c.off,
    );
  const legend = 'mb-2 text-[14px] font-bold md:mb-[18px]';
  const field = 'm-0 mt-2 border-0 p-0 first:mt-0 md:mt-[6px] md:first:mt-[6px]';
  const dot: Record<Prefs['theme'], string> = {
    light: 'border border-[color:var(--r-strong)] bg-surface',
    paper: 'border border-[color:var(--r-strong)] bg-sand',
    dark: 'bg-ink',
  };
  return (
    <div className="flex flex-col gap-[10px] md:gap-[18px]">
      <fieldset className={field}>
        <legend className={legend}>{t.sizeLabel}</legend>
        <div className="flex items-center gap-[10px]">
          <span aria-hidden="true" className="text-[14px]">
            ก
          </span>
          <div className="grid min-w-0 flex-1 grid-cols-7 gap-2 md:gap-[10px]">
            {SIZES.map((s, i) => (
              <button
                key={s}
                type="button"
                aria-pressed={prefs.size === i}
                aria-label={`${t.sizeLabel} ${thaiNum(s)}`}
                onClick={() => change({ size: i })}
                className={tile(prefs.size === i)}
              >
                {thaiNum(s)}
              </button>
            ))}
          </div>
          <span aria-hidden="true" className="text-[21px]">
            ก
          </span>
        </div>
      </fieldset>
      <fieldset className={field}>
        <legend className={legend}>{t.leading}</legend>
        <div className="grid grid-cols-3 gap-[10px]">
          {(['tight', 'normal', 'loose'] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={prefs.leading === k}
              onClick={() => change({ leading: k })}
              className={tile(prefs.leading === k)}
            >
              {t.leadings[k]}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className={field}>
        <legend className={legend}>{t.measure}</legend>
        <div className="grid grid-cols-2 gap-[10px]">
          <button
            type="button"
            aria-pressed={!prefs.wide}
            onClick={() => change({ wide: false })}
            className={tile(!prefs.wide)}
          >
            {t.measureFit}
          </button>
          <button
            type="button"
            aria-pressed={prefs.wide}
            onClick={() => change({ wide: true })}
            className={tile(prefs.wide)}
          >
            {t.measureFull}
          </button>
        </div>
      </fieldset>
      <fieldset className={field}>
        <legend className={legend}>{t.background}</legend>
        <div className="grid grid-cols-3 gap-[10px]">
          {(['light', 'paper', 'dark'] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={prefs.theme === k}
              onClick={() => change({ theme: k })}
              className={tile(prefs.theme === k)}
            >
              <span aria-hidden="true" className={cn('h-[18px] w-[18px] rounded-full', dot[k])} />
              {t.themes[k]}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="mt-[10px] flex min-h-11 items-center justify-between gap-3 text-[15px] font-bold">
        <span id="nums-l">{t.showNums}</span>
        <button
          type="button"
          role="switch"
          aria-checked={prefs.nums}
          aria-labelledby="nums-l"
          onClick={() => change({ nums: !prefs.nums })}
          className={cn(
            'inline-flex h-8 w-14 flex-none items-center rounded-full p-[3px]',
            prefs.nums ? 'justify-end bg-[var(--r-act)]' : 'justify-start bg-[var(--r-strong)]',
          )}
        >
          <span className="h-[26px] w-[26px] rounded-full bg-surface" />
        </button>
      </div>
      <p className="m-0 text-[14px] leading-[1.9] text-[color:var(--r-muted)]">{t.remember}</p>
    </div>
  );
}
