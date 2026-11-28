/** Numbered verification step card (Home + About). The last step (closed with proof) is the only bodhi one. */
export function Step({
  n,
  title,
  body,
  last,
  size = 'md',
}: {
  n: number;
  title: string;
  body: string;
  last?: boolean;
  size?: 'md' | 'lg';
}) {
  return (
    <div className="flex flex-col gap-[10px] rounded-lg border border-line bg-surface p-6">
      <span
        className={`flex items-center justify-center rounded-full font-semibold ${size === 'lg' ? 'h-11 w-11 text-[18px]' : 'h-10 w-10'} ${last ? 'bg-bodhi text-surface' : 'bg-brand-maroon text-brand-cream'}`}
      >
        {n}
      </span>
      <b className={size === 'lg' ? 'text-[18px]' : 'text-[17px]'}>{title}</b>
      <span className="text-[15px] text-ink-muted">{body}</span>
    </div>
  );
}
