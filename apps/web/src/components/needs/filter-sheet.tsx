'use client';
import * as Dialog from '@radix-ui/react-dialog';
import Link from 'next/link';
import { th } from '@/i18n/th';

/** UI-M-Needs bottom sheet. The form inside is the same GET form as the desktop aside. */
export function FilterSheet({
  activeCount,
  children,
}: {
  activeCount: number;
  children: React.ReactNode;
}) {
  return (
    <Dialog.Root>
      <Dialog.Trigger className="flex min-h-touch flex-1 items-center justify-center gap-[6px] rounded-md border border-border bg-surface text-[15px]">
        {th.needs.filter}
        {activeCount > 0 && (
          <span className="rounded-[10px] bg-kasaya-deep px-[7px] text-[12px] text-surface">
            {activeCount}
          </span>
        )}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/40" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[90dvh] max-w-tablet flex-col gap-1 overflow-y-auto rounded-t-[20px] border border-line bg-surface px-4 pb-4 pt-2"
        >
          <div className="mb-2 h-1 w-10 self-center rounded-sm bg-line" />
          <div className="flex items-center justify-between">
            <Dialog.Title className="font-sans text-[18px] font-bold">
              {th.needs.filterTitle}
            </Dialog.Title>
            <Link href="/giving/needs" className="inline-flex min-h-touch items-center text-[14px]">
              {th.needs.clear}
            </Link>
          </div>
          <form action="/giving/needs" className="flex flex-col gap-2">
            {children}
            <button className="mt-2 flex min-h-[52px] w-full items-center justify-center rounded-md bg-kasaya-deep text-[16px] font-semibold text-surface">
              {th.needs.apply}
            </button>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
