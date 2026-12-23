import { cn } from '@/lib/cn';

/** Accent-bar note (boards: "ข้อสอบเก่า" on PariyattiTrack and PariyattiLevel). */
export function NoteBar({
  title,
  white = false,
  children,
}: {
  title?: string;
  /** White fill (PatipattiSafety notice); the other boards leave the page colour. */
  white?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'flex flex-col gap-1 rounded-lg border-l-4 border-kasaya-warm px-[22px] py-[18px] text-[14px] md:text-[15px]',
        white ? 'bg-surface' : 'bg-ground',
      )}
    >
      {title && <b>{title}</b>}
      <p>{children}</p>
    </div>
  );
}
