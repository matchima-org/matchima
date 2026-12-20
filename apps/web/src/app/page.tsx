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
        <Rings className="absolute -right-48 top-1/2 h-[420px] w-[420px] -translate-y-1/2 opacity-60 md:-right-28 md:-top-10 md:h-[420px] md:w-[420px] md:translate-y-0 md:opacity-100 lg:-right-10 lg:top-0 lg:h-[520px] lg:w-[520px]" />
        <div className="wrap relative flex flex-col gap-5 py-[64px] md:pb-[118px] md:pt-[88px] lg:py-[104px]">
          <span className="text-[14px] font-bold text-brand-cream md:mb-3 lg:mb-0">
            ☸ {h.eyebrow}
          </span>
          <h1 className="font-serif text-[34px] leading-[1.12] text-surface md:text-[44px] lg:text-[56px]">
            {h.title[0]}
            <br />
            {h.title[1]}
          </h1>
          <p className="max-w-[560px] text-[17px] leading-[1.7] text-cream-soft md:text-[20px]">
            {h.lead}
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/pariyatti"
              className="inline-flex min-h-[48px] items-center rounded-full bg-brand-cream px-6 font-bold text-brand-maroon no-underline hover:text-brand-maroon"
            >
              {h.ctaLearn}
            </Link>
            <Link
              href="/knowledge/tipitaka"
              className="inline-flex min-h-[48px] items-center rounded-full border border-surface/40 bg-surface/10 px-6 font-bold text-surface no-underline hover:text-surface"
            >
              {h.ctaRead}
            </Link>
          </div>
          <ul className="flex flex-wrap gap-x-5 gap-y-1 text-[14px] text-cream-soft">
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
            <h2 id="paths" className="text-[26px] leading-[1.35] md:text-[34px]">
              {h.pathsTitle}
            </h2>
            <p className="mt-1 text-[17px] text-ink-muted md:text-[20px]">{h.pathsSub}</p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
            {h.paths.map((p) => {
              const Icon = ICONS[p.key as keyof typeof ICONS];
              return (
                <Link
                  key={p.key}
                  href={p.href}
                  className="group relative flex min-h-[300px] flex-col justify-end lg:min-h-[380px] gap-2 overflow-hidden rounded-[20px] bg-maroon-card p-6 text-surface no-underline hover:text-surface md:p-7"
                >
                  <Rings
                    size={340}
                    className="absolute -right-16 -top-20 h-[280px] w-[280px] opacity-60 md:-right-12 md:-top-20"
                  />
                  <span className="relative flex h-12 w-12 items-center justify-center rounded-[12px] bg-surface/15 text-brand-cream">
                    <Icon size={24} />
                  </span>
                  <span className="relative text-[14px] font-bold text-brand-cream">
                    {p.kicker}
                  </span>
                  <h3 className="relative font-serif text-[32px] font-bold leading-tight text-surface">
                    {p.title}
                  </h3>
                  <p className="relative text-[15px] leading-[1.6] text-cream-soft">{p.body}</p>
                  <span className="relative mt-2 inline-flex min-h-touch items-center gap-1 text-[17px] font-bold text-surface group-hover:underline">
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
          <div className="flex flex-col gap-4 rounded-[20px] bg-maroon-card p-8 text-surface">
            <span className="inline-flex items-center gap-1 self-start rounded-full bg-surface/15 px-2 py-[2px] text-[13px] font-bold text-brand-cream">
              <IconSparkle size={14} /> {h.askTag}
            </span>
            <h2 className="text-[30px] leading-[1.35] text-surface md:text-[34px]">{h.askTitle}</h2>
            <p className="text-[15px] text-cream-soft">{h.askBody}</p>
            <ul className="flex flex-col gap-2">
              {h.askExamples.map((q) => (
                <li key={q}>
                  <Link
                    href={`/ai?q=${encodeURIComponent(q)}`}
                    className="flex min-h-[54px] items-center justify-between rounded-[12px] bg-maroon-raised px-4 text-[16px] md:min-h-[56px] md:text-[17px] text-surface no-underline hover:text-surface"
                  >
                    {q} <IconArrowRight size={16} />
                  </Link>
                </li>
              ))}
            </ul>
            <p className="text-[14px] text-cream-soft">{h.askNote}</p>
          </div>
          <div className="flex flex-col gap-4 rounded-[20px] bg-surface p-8 shadow-[0_8px_28px_rgba(46,22,27,0.08)]">
            <span className="inline-flex items-center gap-1 self-start rounded-full bg-sand px-2 py-[2px] text-[13px] font-bold text-kasaya-deep">
              <IconClock size={14} /> {h.timerTag}
            </span>
            <h2 className="text-[30px] leading-[1.35] md:text-[34px]">{h.timerTitle}</h2>
            <p className="text-[15px] text-ink-muted">{h.timerBody}</p>
            <MeditationTimer compact />
            <p className="rounded-[12px] bg-surface-subtle p-3 text-[15px] text-ink-muted">
              {h.timerNote}
            </p>
          </div>
        </section>

        {/* Sources + giving bands */}
        <section className="flex flex-col gap-3">
          <div className="flex flex-col gap-4 rounded-[20px] bg-surface p-8 shadow-[0_8px_28px_rgba(46,22,27,0.08)] md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="font-serif text-[19px] font-bold md:text-[21px]">{h.sourcesTitle}</h2>
              <p className="mt-1 text-[15px] text-ink-muted">{h.sourcesBody}</p>
            </div>
            <Link
              href="/knowledge/sources"
              className="inline-flex min-h-[48px] flex-none items-center justify-center self-end rounded-full border border-border bg-surface px-5 font-bold text-ink no-underline hover:text-ink md:self-auto"
            >
              {h.sourcesCta}
            </Link>
          </div>
          <div className="flex flex-col gap-3 rounded-[20px] bg-sand p-5 md:flex-row md:p-8 md:items-center md:justify-between">
            <div>
              <h2 className="font-sans text-[17px] font-bold">{h.givingTitle}</h2>
              <p className="text-[14px] text-ink-muted">{h.givingBody}</p>
            </div>
            <Link
              href="/giving/needs"
              className="inline-flex min-h-[48px] flex-none items-center justify-center self-end rounded-full border border-border bg-surface px-5 font-bold text-ink no-underline hover:text-ink md:self-auto"
            >
              {h.givingCta}
            </Link>
          </div>
        </section>
      </div>
    </Shell>
  );
}
