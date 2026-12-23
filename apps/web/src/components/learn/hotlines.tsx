import Link from 'next/link';
import { cn } from '@/lib/cn';
import { learn } from '@/i18n/th-learn';
import { IconPhone } from '../ui/icons';

/** 1323 / 1669 on every practice page (work order §3). Tap to call; never a diagnosis or advice. */
export function Hotlines({ compact, strip }: { compact?: boolean; strip?: boolean }) {
  const t = learn.hotlines;
  if (strip)
    return (
      <section aria-label={t.title} data-testid="hotlines" className="flex flex-col gap-[10px]">
        {[t.mental, t.emergency].map(([label, num, when]) => (
          <a
            key={num}
            href={`tel:${num}`}
            className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 rounded-[14px] border border-cream-soft bg-ground px-5 py-2 text-ink no-underline hover:text-ink"
          >
            <IconPhone />
            <b className="text-[15px]">{num}</b>
            <span className="text-[13px] text-ink-muted md:text-[14px]">
              {label} · {when}
            </span>
          </a>
        ))}
        <p className="text-[13px] text-ink-muted">{t.note}</p>
      </section>
    );
  return (
    <section
      aria-label={t.title}
      data-testid="hotlines"
      className="flex flex-col gap-3 rounded-lg border border-alert/40 bg-surface p-5"
    >
      {!compact && <h2 className="font-sans text-[17px] font-semibold">{t.title}</h2>}
      <ul className="flex flex-col gap-2 sm:flex-row sm:gap-4">
        {[t.mental, t.emergency].map(([label, num, when]) => (
          <li key={num} className="flex-1">
            <a
              href={`tel:${num}`}
              className="flex min-h-touch items-center gap-3 rounded-md border border-border px-4 py-2 text-ink no-underline hover:text-ink"
            >
              <IconPhone />
              <span className="flex flex-col">
                <b className="text-[20px]">{num}</b>
                <span className="text-[14px]">
                  {label} · {when}
                </span>
              </span>
            </a>
          </li>
        ))}
      </ul>
      <p className="text-[13px] text-ink-muted">{t.note}</p>
    </section>
  );
}

/**
 * "ฝึกอย่างปลอดภัย" bar. The advice text is blank until a qualified reviewer writes it. `soft`: the pale edge of the
 * pages below the practice home (PatipattiStart, PatipattiWay, PativedhaHome); PatipattiHome has the strong one.
 */
export function SafeBar({ soft }: { soft?: boolean }) {
  const t = learn.patipatti;
  return (
    <div
      className={cn(
        'flex flex-col gap-1 rounded-lg border-l-4 bg-surface text-[14px] md:text-[15px]',
        soft ? 'border-brand-cream px-[22px] py-[18px]' : 'border-kasaya-warm px-6 py-5',
      )}
    >
      <b>{t.safeTitle}</b>
      <p>
        {t.caution}{' '}
        <Link href="/patipatti/safety" className="underline">
          {t.safeCta}
        </Link>
      </p>
    </div>
  );
}
