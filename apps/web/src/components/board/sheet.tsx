'use client';
import * as Dialog from '@radix-ui/react-dialog';
import { cn } from '@/lib/cn';

/** The window of the MC-Board-Report and MC-Live-Join boards: centred from 768px, a sheet from the bottom on phones. */
export function Sheet({
  trigger,
  returnTo,
  open,
  onOpenChange,
  title,
  lead,
  close,
  children,
}: {
  /** The button that opens it; focus goes back there. */
  trigger?: React.ReactElement;
  /** Where focus goes back to when it is opened by a button that does other things too. */
  returnTo?: React.RefObject<HTMLElement | null>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  lead: string;
  close: string;
  children: React.ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>}
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 flex bg-[rgba(30,20,22,.45)] max-md:items-end md:items-start md:justify-center md:overflow-y-auto md:px-5 md:py-[120px]">
          <Dialog.Content
            onCloseAutoFocus={(e) => {
              if (!returnTo) return;
              e.preventDefault();
              returnTo.current?.focus();
            }}
            className="flex w-full flex-col gap-[14px] bg-surface p-6 text-[15px] shadow-[0_20px_60px_rgba(30,20,22,.25)] focus:outline-none max-md:max-h-[90dvh] max-md:overflow-y-auto max-md:rounded-t-[20px] max-md:pb-[calc(24px+env(safe-area-inset-bottom))] md:max-w-[568px] md:rounded-[20px]"
          >
            <div className="flex items-center justify-between gap-3">
              <Dialog.Title className="text-[21px] md:text-[24px]">{title}</Dialog.Title>
              <Dialog.Close className="inline-flex min-h-touch items-center text-[14px] text-ink-muted underline hover:text-ink">
                {close}
              </Dialog.Close>
            </div>
            <Dialog.Description className="text-[14px] text-ink-muted md:text-[15px]">
              {lead}
            </Dialog.Description>
            {children}
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** One reason out of a list, drawn as the boards draw it. */
export function Reasons<R extends string>({
  legend,
  reasons,
  labels,
  value,
  onChange,
}: {
  legend: string;
  reasons: readonly R[];
  labels: Record<R, string>;
  value: R | null;
  onChange: (r: R) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-[14px]">
      <legend className="sr-only">{legend}</legend>
      {reasons.map((r) => (
        <label
          key={r}
          className={cn(
            'flex min-h-[46px] cursor-pointer items-center gap-[10px] rounded-[12px] border px-[14px] py-1 text-[15px] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink',
            value === r ? 'border-kasaya bg-ground' : 'border-line',
          )}
        >
          <input
            type="radio"
            name="reason"
            value={r}
            checked={value === r}
            onChange={() => onChange(r)}
            className="h-5 w-5 flex-none appearance-none rounded-full border border-line bg-surface checked:border-[5px] checked:border-kasaya-deep focus-visible:outline-none"
          />
          {labels[r]}
        </label>
      ))}
    </fieldset>
  );
}
