import Link from 'next/link';
import { MeditationTimer } from '@/components/learn/meditation-timer';
import { Rings } from '@/components/learn/rings';
import { Shell } from '@/components/site/shell';
import {
  IconArrowRight,
  IconBook,
  IconClock,
  IconLibrary,
  IconPractice,
  IconSparkle,
} from '@/components/ui/icons';
import { site } from '@/i18n/th-site';

const h = site.home;
const ICONS = {
  pariyatti: IconBook,
  patipatti: IconPractice,
  pativedha: IconSparkle,
  knowledge: IconLibrary,
};

/** Learning home (boards OnlineHomeV3 1440 · OnlineHomeV3Pad 820 · OnlineHomeV3M 390). */
export default function Home() {
  return (
    <Shell>
      {/* Hero */}
      <section className="relative overflow-hidden bg-maroon-deep text-surface">
        <div
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(115deg,var(--maroon-deep)_45%,var(--kasaya-warm)_140%)]"
        />
        <Rings className="absolute -right-56 top-1/2 h-[460px] w-[460px] -translate-y-1/2 opacity-35 md:-right-24 md:opacity-90 lg:-right-10 lg:opacity-100" />
        <div className="wrap relative flex flex-col gap-5 py-14 md:py-20 lg:py-28">
          <span className="text-[13px] font-semibold text-brand-cream">● {h.eyebrow}</span>
          <h1 className="font-serif text-[34px] leading-[1.12] text-surface md:text-[44px] lg:text-[56px]">
            {h.title[0]}
            <br />
            {h.title[1]}
          </h1>
          <p className="max-w-[560px] text-[17px] leading-[1.7] text-cream-soft md:text-[19px]">
            {h.lead}
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/pariyatti"
              className="inline-flex min-h-touch items-center rounded-full bg-brand-cream px-6 font-semibold text-brand-maroon no-underline hover:text-brand-maroon"
            >
              {h.ctaLearn}
            </Link>
            <Link
              href="/knowledge/tipitaka"
              className="inline-flex min-h-touch items-center rounded-full border border-cream-soft/60 px-6 font-semibold text-surface no-underline hover:text-surface"
            >
              {h.ctaRead}
            </Link>
          </div>
          <ul className="flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-cream-soft">
            {h.checks.map((c) => (
              <li key={c}>✓ {c}</li>
            ))}
          </ul>
        </div>
      </section>

      <div className="wrap flex flex-col gap-12 py-12 lg:gap-16 lg:py-16">
        {/* Three stages + หอไตร */}
        <section aria-labelledby="paths" className="flex flex-col gap-6">
          <div>
            <h2 id="paths" className="text-[28px] leading-[1.35] md:text-[32px]">
              {h.pathsTitle}
            </h2>
            <p className="mt-1 text-[17px] text-ink-muted">{h.pathsSub}</p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {h.paths.map((p) => {
              const Icon = ICONS[p.key as keyof typeof ICONS];
              return (
                <Link
                  key={p.key}
                  href={p.href}
                  className="group relative flex min-h-[300px] flex-col md:min-h-[260px] justify-end gap-2 overflow-hidden rounded-[20px] bg-maroon-card p-6 text-surface no-underline hover:text-surface"
                >
                  <Rings
                    size={340}
                    className="absolute -right-20 -top-24 opacity-80 md:-right-10 md:-top-16 md:h-[220px] md:w-[220px]"
                  />
                  <span className="relative flex h-10 w-10 items-center justify-center rounded-[10px] bg-surface/15 text-brand-cream">
                    <Icon size={22} />
                  </span>
                  <span className="relative text-[13px] font-semibold text-brand-cream">
                    {p.kicker}
                  </span>
                  <h3 className="relative font-serif text-[30px] leading-tight text-surface">
                    {p.title}
                  </h3>
                  <p className="relative text-[14px] leading-[1.6] text-cream-soft">{p.body}</p>
                  <span className="relative mt-2 inline-flex items-center gap-1 font-semibold text-surface group-hover:underline">
                    {p.cta} <IconArrowRight size={16} />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* The board's scripture quote block is not rendered: no rights-checked edition is imported yet
            (SECTIONS['home.scriptureQuote'] = false, work order §3). */}

        {/* Ask AI + timer */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-4 rounded-[20px] bg-maroon-card p-6 text-surface md:p-8">
            <span className="inline-flex items-center gap-1 self-start rounded-full bg-surface/15 px-2 py-[2px] text-[12px] font-semibold text-brand-cream">
              <IconSparkle size={14} /> {h.askTag}
            </span>
            <h2 className="text-[26px] leading-[1.35] text-surface md:text-[30px]">{h.askTitle}</h2>
            <p className="text-[14px] text-cream-soft">{h.askBody}</p>
            <ul className="flex flex-col gap-2">
              {h.askExamples.map((q) => (
                <li key={q}>
                  <Link
                    href={`/ai?q=${encodeURIComponent(q)}`}
                    className="flex min-h-[52px] items-center justify-between rounded-[12px] bg-maroon-raised px-4 text-[15px] text-surface no-underline hover:text-surface"
                  >
                    {q} <IconArrowRight size={16} />
                  </Link>
                </li>
              ))}
            </ul>
            <p className="text-[12px] text-cream-soft">{h.askNote}</p>
          </div>
          <div className="flex flex-col gap-4 rounded-[20px] bg-surface p-6 shadow-[0_8px_28px_rgba(46,22,27,0.08)] md:p-8">
            <span className="inline-flex items-center gap-1 self-start rounded-full bg-sand px-2 py-[2px] text-[12px] font-semibold text-kasaya-deep">
              <IconClock size={14} /> {h.timerTag}
            </span>
            <h2 className="text-[26px] leading-[1.35] md:text-[30px]">{h.timerTitle}</h2>
            <p className="text-[14px] text-ink-muted">{h.timerBody}</p>
            <MeditationTimer compact />
            <p className="rounded-[12px] bg-surface-subtle p-3 text-[13px] text-ink-muted">
              {h.timerNote}
            </p>
          </div>
        </section>

        {/* Sources + giving bands */}
        <section className="flex flex-col gap-3">
          <div className="flex flex-col gap-4 rounded-[20px] bg-surface px-6 py-6 shadow-[0_8px_28px_rgba(46,22,27,0.08)] md:flex-row md:items-center md:justify-between md:px-8">
            <div>
              <h2 className="font-serif text-[20px]">{h.sourcesTitle}</h2>
              <p className="mt-1 text-[14px] text-ink-muted">{h.sourcesBody}</p>
            </div>
            <Link
              href="/knowledge/sources"
              className="inline-flex min-h-touch flex-none items-center justify-center rounded-full border border-border bg-surface px-5 font-semibold text-ink no-underline hover:text-ink"
            >
              {h.sourcesCta}
            </Link>
          </div>
          <div className="flex flex-col gap-3 rounded-[20px] bg-sand px-6 py-6 md:flex-row md:items-center md:justify-between md:px-8">
            <div>
              <h2 className="font-sans text-[17px] font-semibold">{h.givingTitle}</h2>
              <p className="text-[13px] text-ink-muted">{h.givingBody}</p>
            </div>
            <Link
              href="/giving/needs"
              className="inline-flex min-h-touch flex-none items-center justify-center rounded-full border border-border bg-surface px-5 font-semibold text-ink no-underline hover:text-ink"
            >
              {h.givingCta}
            </Link>
          </div>
        </section>
      </div>
    </Shell>
  );
}
