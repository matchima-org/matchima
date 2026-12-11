import Link from 'next/link';
import type { TreeNode } from '@/lib/corpus';
import { cn } from '@/lib/cn';

/** Nested contents (TipiTree): groups as headings, leaves as links into the reader. */
export function TreeList({ nodes, current }: { nodes: TreeNode[]; current?: string }) {
  return (
    <ul className="flex flex-col gap-1">
      {nodes.map((n) => (
        <li key={n.id} className="flex flex-col gap-1">
          {n.path ? (
            <Link
              href={`/knowledge/tipitaka/${n.path}`}
              aria-current={current === n.path ? 'page' : undefined}
              className={cn(
                'flex min-h-touch items-center rounded-md px-3 text-[15px] no-underline',
                current === n.path
                  ? 'bg-sand font-semibold text-ink'
                  : 'text-ink hover:bg-surface-subtle hover:text-ink',
              )}
            >
              {n.label}
            </Link>
          ) : (
            <span className="flex items-baseline gap-2 px-1 pt-2 font-semibold">
              {n.label}
              {n.count && <span className="text-[13px] font-normal text-ink-muted">{n.count}</span>}
            </span>
          )}
          {n.children && (
            <div className="ml-3 border-l border-line pl-2">
              <TreeList nodes={n.children} current={current} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
