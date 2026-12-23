'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { Pitaka, TreeNode } from '@/lib/corpus';
import { knowledge as t } from '@/i18n/th-knowledge';
import { cn } from '@/lib/cn';
import { IconSearch, IconSparkle } from '@/components/ui/icons';
import { thaiNum } from '@/lib/thai-num';

type Root = { pitaka: Pitaka; name: string; range: string; nodes: TreeNode[] };
type Picked = { node: TreeNode; trail: string[]; root: Root };
const asNode = (r: Root): TreeNode => ({ id: r.pitaka, label: r.name, children: r.nodes });

const firstLeaf = (n: TreeNode): string | undefined =>
  n.path ?? n.children?.map(firstLeaf).find(Boolean);
const leafCount = (n: TreeNode): number =>
  n.path ? 1 : (n.children ?? []).reduce((a, c) => a + leafCount(c), 0);

function filterNodes(nodes: TreeNode[], q: string): TreeNode[] {
  if (!q) return nodes;
  return nodes.flatMap((n) => {
    if (n.label.includes(q)) return [n];
    const kids = n.children ? filterNodes(n.children, q) : [];
    return kids.length ? [{ ...n, children: kids }] : [];
  });
}

/**
 * Tipitaka explorer (TipiTree · TipiTreeAll · TipiTreePad · TipiTreeM): an app split from 1024px, a 420px tree panel
 * (head, filter, pitaka chips, level control, tree scrolling inside) and the picked node's details at the right;
 * one column below that, the details under the tree from 768px and not at all on phones (a row tap navigates).
 * Only facts the corpus gives are shown (name, count, where it sits, how many texts); no invented descriptions.
 */
export function TreeExplorer({
  roots,
  head,
  banner,
  initialOnly = 'all',
}: {
  roots: Root[];
  /** Crumb, title and view switch, shown at the top of the tree panel. */
  head: React.ReactNode;
  banner?: React.ReactNode;
  initialOnly?: Pitaka | 'all';
}) {
  const [q, setQ] = useState('');
  const [only, setOnly] = useState<Pitaka | 'all'>(initialOnly);
  const [depth, setDepth] = useState(2);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [picked, setPicked] = useState<Picked | null>(() =>
    roots[0] ? { node: asNode(roots[0]), trail: [], root: roots[0] } : null,
  );
  const query = q.trim();
  const shown = useMemo(
    () =>
      roots
        .filter((r) => only === 'all' || r.pitaka === only)
        .map((r) => ({ ...r, nodes: filterNodes(r.nodes, query) }))
        .filter((r) => !query || r.nodes.length),
    [roots, only, query],
  );
  const isOpen = (id: string, level: number) => (query ? true : (open[id] ?? level < depth));
  const toggle = (id: string, level: number) =>
    setOpen((o) => ({ ...o, [id]: !isOpen(id, level) }));

  const chip = (on: boolean) =>
    cn(
      'flex min-h-10 flex-none items-center rounded-full border px-4 text-[15px] font-bold',
      on ? 'border-kasaya-deep bg-kasaya-deep text-surface' : 'border-border bg-surface text-ink',
    );
  const chevron = (expanded: boolean, label: string, onClick: () => void) => (
    <button
      type="button"
      aria-expanded={expanded}
      aria-label={label}
      onClick={onClick}
      className="flex h-11 w-8 flex-none items-center justify-center rounded-[8px] text-ink-muted"
    >
      <span aria-hidden="true" className={cn('transition-transform', expanded && 'rotate-90')}>
        ›
      </span>
    </button>
  );
  const rowCls = (on: boolean) =>
    cn(
      'flex min-h-[52px] items-center gap-1 rounded-[10px] border-l-[3px] pr-3',
      on ? 'border-kasaya-deep bg-surface-subtle' : 'border-transparent',
    );
  const countCls = 'flex-none whitespace-nowrap text-[13px] font-normal text-ink-muted';

  const renderNodes = (
    nodes: TreeNode[],
    level: number,
    trail: string[],
    root: Root,
  ): React.ReactNode => (
    <ul className={cn('flex flex-col', level > 0 && 'ml-5 border-l border-line')}>
      {nodes.map((n) => {
        const kids = n.children?.length ? n.children : null;
        const on = picked?.node.id === n.id;
        const expanded = !!kids && isOpen(n.id, level);
        return (
          <li key={n.id} className="flex flex-col">
            <div className={rowCls(on)}>
              {kids ? (
                chevron(
                  expanded,
                  `${expanded ? t.explorer.collapse : t.explorer.expand} ${n.label}`,
                  () => toggle(n.id, level),
                )
              ) : (
                <span aria-hidden="true" className="flex w-8 flex-none justify-center">
                  <span className="h-[5px] w-[5px] rounded-full bg-ink" />
                </span>
              )}
              {n.path ? (
                <Link
                  href={`/knowledge/tipitaka/${n.path}`}
                  className="flex min-h-[52px] min-w-0 flex-1 items-center justify-between gap-3 text-[16px] text-ink no-underline hover:text-kasaya-deep"
                >
                  <span className="min-w-0 truncate">{n.label}</span>
                  {n.count && <span className={countCls}>{n.count}</span>}
                </Link>
              ) : (
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setPicked({ node: n, trail, root });
                    if (kids && !expanded) toggle(n.id, level);
                  }}
                  className={cn(
                    'flex min-h-[52px] min-w-0 flex-1 items-center justify-between gap-3 text-left text-[16px]',
                    level === 0 && 'font-bold',
                  )}
                >
                  <span className="min-w-0 truncate">{n.label}</span>
                  {n.count && <span className={countCls}>{n.count}</span>}
                </button>
              )}
            </div>
            {expanded && renderNodes(kids, level + 1, [...trail, n.label], root)}
          </li>
        );
      })}
    </ul>
  );

  const p = picked;
  const leaf = p ? firstLeaf(p.node) : undefined;
  const texts = p ? leafCount(p.node) : 0;
  const tile = 'flex flex-col gap-1 rounded-[14px] bg-surface-subtle p-4';
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
      <section
        aria-label={t.treeTitle}
        className="flex min-w-0 flex-none flex-col md:bg-surface lg:min-h-0 lg:w-[420px] lg:border-r lg:border-line"
      >
        <div className="flex-none px-4 pb-1 pt-4">{head}</div>
        <div className="flex flex-none flex-col gap-[10px] border-b border-line px-[14px] py-3">
          <label className="flex h-12 items-center gap-3 rounded-full border-[1.5px] border-border bg-surface pl-[18px] pr-[6px]">
            <IconSearch className="flex-none text-ink-muted" size={20} />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label={t.explorer.filter}
              placeholder={t.explorer.filter}
              className="min-w-0 flex-1 bg-transparent text-[15px] outline-none"
            />
          </label>
          <div
            role="group"
            aria-label={t.explorer.pitakaChips}
            className="flex gap-2 overflow-x-auto"
          >
            <button
              type="button"
              aria-pressed={only === 'all'}
              onClick={() => setOnly('all')}
              className={chip(only === 'all')}
            >
              {t.explorer.all}
            </button>
            {roots.map((r) => (
              <button
                key={r.pitaka}
                type="button"
                aria-pressed={only === r.pitaka}
                onClick={() => setOnly(r.pitaka)}
                className={chip(only === r.pitaka)}
              >
                {t.explorer.short[r.pitaka]}
              </button>
            ))}
          </div>
          <div
            role="group"
            aria-label={t.explorer.depth}
            className="flex flex-wrap items-center gap-2 text-[14px]"
          >
            <span className="text-[13px] text-ink-muted md:text-[14px]">{t.explorer.depth}</span>
            <div className="inline-flex gap-[2px] rounded-[10px] bg-surface-subtle p-[3px]">
              {t.explorer.levels.map((label, i) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={depth === i + 1}
                  onClick={() => {
                    setDepth(i + 1);
                    setOpen({});
                  }}
                  className={cn(
                    'min-h-10 rounded-[8px] px-3 text-[15px]',
                    depth === i + 1
                      ? 'bg-surface font-bold text-ink shadow-[0_1px_3px_rgba(17,15,13,.12)]'
                      : 'font-semibold text-ink-muted',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-1 px-2 pb-6 pt-2 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          {banner}
          {shown.length === 0 && (
            <p className="px-2 text-[14px] text-ink-muted">{t.explorer.none}</p>
          )}
          {shown.map((r) => {
            const rootOpen = isOpen(`root-${r.pitaka}`, 0);
            return (
              <div key={r.pitaka} id={r.pitaka} className="flex flex-col">
                <div className={rowCls(picked?.node.id === r.pitaka)}>
                  {chevron(
                    rootOpen,
                    `${rootOpen ? t.explorer.collapse : t.explorer.expand} ${r.name}`,
                    () => toggle(`root-${r.pitaka}`, 0),
                  )}
                  <h2 className="min-w-0 flex-1 font-sans text-[16px] font-bold">
                    <button
                      type="button"
                      aria-pressed={picked?.node.id === r.pitaka}
                      onClick={() => {
                        // The whole pitaka, not the filtered list
                        const full = roots.find((x) => x.pitaka === r.pitaka) ?? r;
                        setPicked({ node: asNode(full), trail: [], root: full });
                      }}
                      className="flex min-h-[52px] w-full items-center justify-between gap-3 text-left"
                    >
                      <span className="min-w-0 truncate">{r.name}</span>
                      <span className={countCls}>{r.range}</span>
                    </button>
                  </h2>
                </div>
                {rootOpen && renderNodes(r.nodes, 0, [r.name], r)}
              </div>
            );
          })}
        </div>
      </section>
      <section
        aria-label={t.explorer.detail}
        aria-live="polite"
        className="hidden min-w-0 flex-col gap-4 px-6 py-8 md:flex lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:px-10"
      >
        {!p && <p className="text-ink-muted">{t.explorer.pick}</p>}
        {p && (
          <>
            {p.trail.length > 0 && (
              <p className="text-[15px] text-ink-muted">{p.trail.join(' › ')}</p>
            )}
            <span className="inline-flex min-h-7 items-center self-start rounded-full bg-kasaya/[.22] px-3 text-[14px] font-bold text-kasaya-deep">
              {p.node.id === p.root.pitaka
                ? t.explorer.kindPitaka
                : p.node.path
                  ? t.explorer.kindText
                  : t.explorer.kindGroup}
            </span>
            <h2 className="text-[26px] font-bold leading-[1.35] lg:text-[30px]">{p.node.label}</h2>
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {p.node.count && (
                <div className={tile}>
                  <dt className="text-[14px] text-ink-muted">{t.explorer.size}</dt>
                  <dd className="text-[15px] font-bold">{p.node.count}</dd>
                </div>
              )}
              <div className={tile}>
                <dt className="text-[14px] text-ink-muted">{t.explorer.position}</dt>
                <dd className="text-[15px] font-bold">
                  {p.node.id === p.root.pitaka ? p.root.range : `${p.root.name} · ${p.root.range}`}
                </dd>
              </div>
              {!p.node.path && (
                <div className={tile}>
                  <dt className="text-[14px] text-ink-muted">{t.explorer.inside}</dt>
                  <dd className="text-[15px] font-bold">{t.explorer.texts(thaiNum(texts))}</dd>
                </div>
              )}
            </dl>
            <div className="flex flex-wrap gap-3">
              {leaf && (
                <Link
                  href={`/knowledge/tipitaka/${leaf}`}
                  className="inline-flex min-h-[52px] items-center rounded-[14px] bg-kasaya-deep px-6 text-[15px] font-bold text-surface no-underline hover:text-surface"
                >
                  {p.node.path ? t.explorer.read : t.explorer.readFirst}
                </Link>
              )}
              <Link
                href={`/ai?q=${encodeURIComponent(p.node.label)}`}
                className="inline-flex min-h-[52px] items-center gap-2 rounded-[14px] border-[1.5px] border-border bg-ground px-5 text-[15px] font-bold text-ink no-underline hover:text-ink"
              >
                <IconSparkle size={20} className="text-kasaya-deep" />
                {t.explorer.ask}
              </Link>
            </div>
            <p className="hidden text-[14px] leading-[1.6] text-ink-muted lg:block">
              {t.explorer.hint}
            </p>
          </>
        )}
      </section>
    </div>
  );
}
