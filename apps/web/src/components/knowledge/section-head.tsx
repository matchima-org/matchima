import Link from 'next/link';

/**
 * h2 + lead on the left, one link under them on phones and at the right from 768px (HoTraiHome, HoTraiAttha, and
 * their phone boards): h2 serif 700 24px (21px phone), lead 15px, link 15px/700 underlined with a 44px target.
 */
export function SectionHead({
  id,
  title,
  lead,
  href,
  link,
}: {
  id: string;
  title: string;
  lead?: string;
  href?: string;
  link?: string;
}) {
  return (
    <div className="flex flex-col gap-1 md:flex-row md:flex-wrap md:items-end md:justify-between md:gap-4">
      <div className="flex flex-col gap-[6px]">
        <h2 id={id} className="text-[21px] font-bold md:text-[24px]">
          {title}
        </h2>
        {lead && <p className="text-[14px] text-ink-muted md:text-[15px]">{lead}</p>}
      </div>
      {href && link && (
        <Link
          href={href}
          className="inline-flex min-h-touch items-center text-[15px] font-bold underline"
        >
          {link} ›
        </Link>
      )}
    </div>
  );
}
