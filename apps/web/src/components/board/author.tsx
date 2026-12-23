import { boardTime, initial } from '@/lib/board/text';
import { cn } from '@/lib/cn';
import { thaiDate } from '@/lib/format';

/** Circle beside a name: the first letter of the display name. No photo, no mark for monks (owner decision 7). */
export function Avatar({ name, small = false }: { name: string; small?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex flex-none items-center justify-center rounded-full border border-line bg-ground font-bold text-kasaya-deep',
        small ? 'h-[26px] w-[26px] text-[12px]' : 'h-9 w-9 text-[14px]',
      )}
    >
      {initial(name)}
    </span>
  );
}

export function When({ at, className }: { at: string; className?: string }) {
  return (
    <time dateTime={at} title={thaiDate(at)} className={className}>
      {boardTime(at)}
    </time>
  );
}
