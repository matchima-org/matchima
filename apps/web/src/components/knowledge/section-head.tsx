import Link from 'next/link';
import { cn } from '@/lib/cn';

/**
 * h2 + lead on the left and one link at the right; the link drops under them when both do not fit on a phone
 * (HoTraiHome, HoTraiAttha and their phone boards): h2 serif 700 24px (21px phone, `small` 18px), lead 15 / 14px,
 * link 15 / 14px 700 underlined with a 44px target.
 */
export function SectionHead({
  id,
  title,
  lead,
  href,
  link,
  small,
}: {
  id: string;
  title: string;
  lead?: string;
  href?: string;
  link?: string;
  /** 18px heading on a phone, the link always under the lead there (HoTraiHomeM "พระไตรปิฎก ๔๕ เล่ม"). */
  small?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1',
        small && 'max-md:flex-col max-md:items-start',
      )}
    >
      <div className="flex flex-col gap-[6px]">
        <h2
          id={id}
          className={cn('font-bold md:text-[24px]', small ? 'text-[18px]' : 'text-[21px]')}
        >
          {title}
        </h2>
        {lead && <p className="text-[14px] text-ink-muted md:text-[15px]">{lead}</p>}
      </div>
      {href && link && (
        <Link
          href={href}
          className="inline-flex min-h-touch items-center text-[14px] font-bold underline md:text-[15px]"
        >
          {link} ›
        </Link>
      )}
    </div>
  );
}
