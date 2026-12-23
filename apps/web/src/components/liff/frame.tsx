import Link from 'next/link';
import { th } from '@/i18n/th';
import { cn } from '@/lib/cn';
import { IconBack } from '../ui/icons';

/** LIFF page frame: mobile only, max 480px centred (BUILD_MVP Phase 6). */
export function LiffFrame({
  title,
  back,
  children,
  footer,
  nav,
  className,
}: {
  title?: string;
  back?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  nav?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-liff flex-col bg-ground">
      {title && (
        <header className="sticky top-0 z-10 flex h-14 items-center gap-1 border-b border-line bg-surface px-2">
          {back && (
            <Link
              href={back}
              aria-label={th.back}
              className="flex h-11 w-11 items-center justify-center text-ink"
            >
              <IconBack />
            </Link>
          )}
          <h1 className={cn('font-sans text-[17px] font-bold', !back && 'px-2')}>{title}</h1>
        </header>
      )}
      <main id="main" className={cn('flex flex-1 flex-col gap-4 px-4 py-4', className)}>
        {children}
      </main>
      {footer && (
        <div className="sticky bottom-0 border-t border-line bg-surface px-4 pb-5 pt-3">
          {footer}
        </div>
      )}
      {nav}
    </div>
  );
}

export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'flex flex-col gap-2 rounded-lg border border-line bg-surface p-[14px]',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Notice({
  children,
  tone = 'neutral',
  className,
}: {
  children: React.ReactNode;
  tone?: 'neutral' | 'alert' | 'ok';
  className?: string;
}) {
  return (
    <p
      role={tone === 'alert' ? 'alert' : undefined}
      className={cn(
        'p-3 text-[14px] leading-[1.6]',
        tone === 'neutral'
          ? 'rounded-[12px] bg-surface-subtle px-[14px] text-ink'
          : tone === 'alert'
            ? 'rounded-md border border-alert bg-surface text-alert'
            : 'rounded-md border border-bodhi bg-surface text-bodhi',
        className,
      )}
    >
      {children}
    </p>
  );
}

export const primaryCls =
  'flex min-h-[52px] w-full items-center justify-center rounded-[10px] bg-kasaya-deep px-[22px] text-[16px] font-semibold text-surface no-underline hover:text-surface disabled:bg-line disabled:text-ink-muted';
export const secondaryCls =
  'flex min-h-[52px] items-center justify-center rounded-[10px] border border-border bg-surface px-4 text-[15px] font-semibold text-ink no-underline hover:text-ink disabled:opacity-60';

/**
 * Submit bar pinned to the bottom of the screen inside a form (UI-M0-Verify, UI-Mobile-MonkRequest,
 * UI-T0-Onboard, UI-T2-NewNeed, UI-T3-Endorse, UI-T4-Proof). Stays inside the <form>, so the button still submits it.
 */
export function StickyBar({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'sticky bottom-0 z-10 -mx-4 -mb-4 mt-auto flex flex-col gap-2 border-t border-line bg-surface px-4 pb-5 pt-3',
        className,
      )}
    >
      {children}
    </div>
  );
}
