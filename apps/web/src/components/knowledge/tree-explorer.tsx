'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { Pitaka, TreeNode } from '@/lib/corpus';
import { knowledge as t } from '@/i18n/th-knowledge';
import { cn } from '@/lib/cn';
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
 * Tipitaka explorer (TipiTree · TipiTreeAll · TipiTreeM): filter, pitaka chips and "open to level" chips on a
 * collapsible tree on the left, details of the picked node on the right (on mobile under the tree).
 * Only facts the corpus gives are shown (name, count, where it sits, how many texts); no invented descriptions.
 */
export function TreeExplorer({ roots }: { roots: Root[] }) {
  const [q, setQ] = useState('');
  const [only, setOnly] = useState<Pitaka | 'all'>('all');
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
      'flex min-h-touch flex-none items-center rounded-full border px-4 text-[14px] font-semibold',
      on ? 'border-kasaya-deep bg-kasaya-deep text-surface' : 'border-border bg-surface text-ink',
    );

  const renderNodes = (
    nodes: TreeNode[],
    level: number,
    trail: string[],
    root: Root,
  ): React.ReactNode => (
    <ul className={cn('flex flex-col', level > 0 && 'ml-4 border-l border-line pl-2')}>
      {nodes.map((n) => {
        const kids = n.children?.length ? n.children : null;
        const on = picked?.node.id === n.id;
        const expanded = kids && isOpen(n.id, level);
        return (
          <li key={n.id} className="flex flex-col">
            <div className={cn('flex min-h-touch items-center gap-1 rounded-md', on && 'bg-sand')}>
              {kids ? (
                <button
                  type="button"
                  aria-expanded={!!expanded}
                  aria-label={`${expanded ? t.explorer.collapse : t.explorer.expand} ${n.label}`}
                  onClick={() => toggle(n.id, level)}
                  className="flex h-11 w-9 flex-none items-center justify-center text-ink-muted"
                >
                  <span
                    aria-hidden="true"
                    className={cn('transition-transform', expanded && 'rotate-90')}
                  >
                    ›
                  </span>
                </button>
              ) : (
                <span className="w-9 flex-none" />
              )}
              {n.path ? (
                <Link
                  href={`/knowledge/tipitaka/${n.path}`}
                  className="flex min-h-touch flex-1 items-baseline gap-2 text-[15px] text-ink no-underline hover:text-kasaya-deep"
                >
                  {n.label}
                  {n.count && <span className="text-[13px] text-ink-muted">{n.count}</span>}
                </Link>
              ) : (
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setPicked({ node: n, trail, root });
                    if (kids && !expanded) toggle(n.id, level);
                  }}
                  className="flex min-h-touch flex-1 items-baseline gap-2 text-left text-[15px] font-semibold"
                >
                  {n.label}
                  {n.count && (
                    <span className="text-[13px] font-normal text-ink-muted">{n.count}</span>
                  )}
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
  return (
    <div className="grid gap-6 lg:grid-cols-[420px_minmax(0,1fr)] lg:gap-8">
      <section
        aria-label={t.treeTitle}
        className="flex min-w-0 flex-col gap-4 rounded-lg border border-line bg-surface p-4 lg:p-5"
      >
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label={t.explorer.filter}
          placeholder={t.explorer.filter}
          className="min-h-[52px] rounded-full border border-border bg-ground px-5 text-[15px]"
        />
        <div
          role="group"
          aria-label={t.explorer.pitakaChips}
          className="-mx-4 flex gap-2 overflow-x-auto px-4 lg:-mx-5 lg:px-5"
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
          <span className="text-ink-muted">{t.explorer.depth}</span>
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
                'min-h-11 rounded-full border px-3 font-semibold',
                depth === i + 1
                  ? 'border-kasaya-deep bg-sand text-kasaya-deep'
                  : 'border-line bg-surface text-ink',
              )}
            >
              {label}
            </button>
          ))}
        </div>
        {shown.length === 0 && <p className="text-[14px] text-ink-muted">{t.explorer.none}</p>}
        {shown.map((r) => (
          <div key={r.pitaka} id={r.pitaka} className="flex flex-col gap-1">
            <h2 className="font-sans text-[17px] font-semibold">
              <button
                type="button"
                aria-pressed={picked?.node.id === r.pitaka}
                onClick={() => {
                  // The whole pitaka, not the filtered list
                  const full = roots.find((x) => x.pitaka === r.pitaka) ?? r;
                  setPicked({ node: asNode(full), trail: [], root: full });
                }}
                className={cn(
                  'flex min-h-touch w-full items-center gap-2 rounded-md px-2 text-left',
                  picked?.node.id === r.pitaka && 'bg-sand',
                )}
              >
                {r.name}
                <span className="text-[13px] font-normal text-ink-muted">{r.range}</span>
              </button>
            </h2>
            {renderNodes(r.nodes, 0, [r.name], r)}
          </div>
        ))}
      </section>
      <section
        aria-label={t.explorer.detail}
        aria-live="polite"
        className="flex min-w-0 flex-col gap-4 self-start rounded-lg border border-line bg-surface p-5 lg:sticky lg:top-6 lg:p-8"
      >
        {!p && <p className="text-ink-muted">{t.explorer.pick}</p>}
        {p && (
          <>
            <span className="self-start rounded-full bg-sand px-3 py-1 text-[13px] font-semibold text-kasaya-deep">
              {p.node.id === p.root.pitaka
                ? t.explorer.kindPitaka
                : p.node.path
                  ? t.explorer.kindText
                  : t.explorer.kindGroup}
            </span>
            <h2 className="text-[26px] leading-[1.35] lg:text-[30px]">{p.node.label}</h2>
            {p.trail.length > 0 && (
              <p className="text-[14px] text-ink-muted">{p.trail.join(' › ')}</p>
            )}
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {p.node.count && (
                <div className="rounded-md border border-line bg-ground p-4">
                  <dt className="text-[13px] text-ink-muted">{t.explorer.size}</dt>
                  <dd className="text-[18px] font-semibold">{p.node.count}</dd>
                </div>
              )}
              <div className="rounded-md border border-line bg-ground p-4">
                <dt className="text-[13px] text-ink-muted">{t.explorer.position}</dt>
                <dd className="text-[18px] font-semibold">
                  {p.node.id === p.root.pitaka ? p.root.range : `${p.root.name} · ${p.root.range}`}
                </dd>
              </div>
              {!p.node.path && (
                <div className="rounded-md border border-line bg-ground p-4">
                  <dt className="text-[13px] text-ink-muted">{t.explorer.inside}</dt>
                  <dd className="text-[18px] font-semibold">{t.explorer.texts(thaiNum(texts))}</dd>
                </div>
              )}
            </dl>
            <div className="flex flex-wrap gap-3">
              {leaf && (
                <Link
                  href={`/knowledge/tipitaka/${leaf}`}
                  className="inline-flex min-h-touch items-center rounded-full bg-kasaya-deep px-6 font-semibold text-surface no-underline hover:text-surface"
                >
                  {p.node.path ? t.explorer.read : t.explorer.readFirst}
                </Link>
              )}
              <Link
                href={`/ai?q=${encodeURIComponent(p.node.label)}`}
                className="inline-flex min-h-touch items-center rounded-full border border-border bg-surface px-5 font-semibold text-ink no-underline hover:text-ink"
              >
                {t.explorer.ask}
              </Link>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
