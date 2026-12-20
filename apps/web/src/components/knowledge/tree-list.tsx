'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { TreeNode } from '@/lib/corpus';
import { knowledge } from '@/i18n/th-knowledge';
import { cn } from '@/lib/cn';
import { IconChevronRight } from '@/components/ui/icons';

const t = knowledge.reader;

/** Filters a contents tree by label; keeps the groups that hold a match. */
export function filterTree(nodes: TreeNode[], q: string): TreeNode[] {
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

/** Ids of the groups above the node whose path is `current`. */
function ancestorsOf(nodes: TreeNode[], current?: string, trail: string[] = []): string[] | null {
  if (!current) return null;
  for (const n of nodes) {
    if (n.path === current) return trail;
    const hit = n.children ? ancestorsOf(n.children, current, [...trail, n.id]) : null;
    if (hit) return hit;
  }
  return null;
}

/**
 * Contents tree of the reading room (TipiTreeReader, ReadMobToc): chevron rows that open and close, the count on the
 * right, a guide line per level, the text being read marked with a sand-coloured row and a bar on its left.
 * `depth` = open every level above it (the กางถึง chips); the groups above the current text are always open first.
 * Render with `key={depth}` so a new depth resets rows the reader opened by hand. Colours come from the reader's theme
 * variables, so it only works inside ReaderApp.
 */
export function TreeList({
  nodes,
  current,
  depth,
  query,
}: {
  nodes: TreeNode[];
  current?: string;
  depth: number;
  query: string;
}) {
  const above = useMemo(() => new Set(ancestorsOf(nodes, current) ?? []), [nodes, current]);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const isOpen = (id: string, level: number) =>
    open[id] ?? (query ? true : depth > 0 ? level < depth || above.has(id) : above.has(id));
  const toggle = (id: string, level: number) =>
    setOpen((o) => ({ ...o, [id]: !isOpen(id, level) }));

  const rows = (list: TreeNode[], level: number): React.ReactNode =>
    list.map((n) => {
      const kids = n.children?.length ? n.children : null;
      const expanded = !!kids && isOpen(n.id, level);
      const on = !!n.path && n.path === current;
      const label = cn(
        'flex min-h-12 min-w-0 flex-1 items-center gap-[10px] rounded-[8px] px-3 py-[2px] text-left text-[16px] no-underline',
        'text-[color:var(--r-ink)] hover:bg-[var(--r-subtle)] hover:text-[color:var(--r-ink)]',
        on && 'bg-[var(--r-subtle)] font-bold shadow-[inset_4px_0_0_var(--r-act)]',
        !on && (kids || above.has(n.id)) && 'font-bold',
      );
      const inner = (
        <>
          <span className="min-w-0 flex-1 truncate">{n.label}</span>
          {n.count && (
            <span className="flex-none whitespace-nowrap text-[14px] font-normal text-[color:var(--r-muted)]">
              {n.count}
            </span>
          )}
        </>
      );
      return (
        <li key={n.id} role="none">
          <div
            role="treeitem"
            aria-level={level + 1}
            aria-expanded={kids ? expanded : undefined}
            aria-selected={on}
            className="flex min-h-[52px] items-center pr-[6px]"
          >
            {Array.from({ length: level }, (_, i) => (
              <span
                key={i}
                aria-hidden="true"
                className="ml-[6px] w-[14px] flex-none self-stretch border-l border-[color:var(--r-line)]"
              />
            ))}
            {kids ? (
              <button
                type="button"
                aria-label={`${expanded ? t.tocCollapse : t.tocExpand} ${n.label}`}
                aria-expanded={expanded}
                onClick={() => toggle(n.id, level)}
                className="flex h-11 w-8 flex-none items-center justify-center rounded-[8px] text-[color:var(--r-muted)]"
              >
                <IconChevronRight
                  size={18}
                  className={cn('transition-transform', expanded && 'rotate-90')}
                />
              </button>
            ) : (
              <span aria-hidden="true" className="flex w-8 flex-none justify-center">
                <span className="h-[5px] w-[5px] rounded-full bg-[var(--r-ink)]" />
              </span>
            )}
            {n.path ? (
              <Link
                href={`/knowledge/tipitaka/${n.path}`}
                aria-current={on ? 'page' : undefined}
                className={label}
              >
                {inner}
              </Link>
            ) : (
              <button type="button" onClick={() => kids && toggle(n.id, level)} className={label}>
                {inner}
              </button>
            )}
          </div>
          {expanded && kids && <ul role="group">{rows(kids, level + 1)}</ul>}
        </li>
      );
    });

  return (
    <ul role="tree" aria-label={t.toc}>
      {rows(nodes, 0)}
    </ul>
  );
}
