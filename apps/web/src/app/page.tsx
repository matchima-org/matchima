import Link from 'next/link';
import { MeditationTimer } from '@/components/learn/meditation-timer';
import { WheelArt } from '@/components/learn/wheel-art';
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

const pill =
  'inline-flex min-h-[48px] items-center justify-center rounded-full px-[22px] text-[16px] font-bold no-underline';
const pillWhite = `${pill} border border-border bg-surface text-ink hover:text-ink`;
const tagPill =
  'inline-flex min-h-7 items-center gap-[6px] self-start rounded-full px-[10px] text-[13px] font-bold';
const h2 = 'text-[26px] leading-[1.25] md:text-[34px]';
const shadow = 'shadow-[0_1px_0_var(--line),0_8px_24px_rgba(20,32,27,.05)]';

/** Learning home (boards OnlineHomeV3 1440 · OnlineHomeV3Pad 820 · OnlineHomeV3M 390). */
export default function Home() {
  return (
    <Shell>
      {/* Hero. The wheel fades out at its lower edge; the board leaves a hard line there. */}
      <section className="relative overflow-hidden bg-maroon-deep bg-[radial-gradient(900px_500px_at_80%_0%,var(--kasaya-warm)_0%,transparent_60%),linear-gradient(160deg,var(--maroon-deep),var(--maroon-card)_60%,color-mix(in_srgb,var(--kasaya-deep)_78%,black))] text-surface">
        <WheelArt className="absolute -right-40 top-0 w-full opacity-[.35] [mask-image:linear-gradient(180deg,#000_70%,transparent)] md:-right-10 md:w-[52%] md:opacity-100" />
        <div
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(90deg,var(--maroon-deep)_30%,transparent_75%)]"
        />
        <div className="wrap relative flex flex-col gap-[22px] pb-[60px] pt-14 md:pb-[112px] md:pt-[104px]">
          <span className="text-[14px] font-bold tracking-[.04em] text-brand-cream">
            ☸ {h.eyebrow}
          </span>
          <h1 className="max-w-[640px] text-[34px] leading-[1.12] tracking-[-.01em] text-sand md:text-[44px] lg:text-[56px]">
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
              className={`${pill} bg-brand-cream text-maroon-raised hover:text-maroon-raised`}
            >
              {h.ctaLearn}
            </Link>
            <Link
              href="/knowledge/tipitaka"
              className={`${pill} bg-surface/[.12] text-surface shadow-[inset_0_0_0_1.5px_rgba(255,255,255,.4)] hover:text-surface`}
            >
              {h.ctaRead}
            </Link>
          </div>
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-[14px] leading-[1.55] text-brand-cream">
            {h.checks.map((c) => (
              <li key={c}>✓ {c}</li>
            ))}
          </ul>
        </div>
      </section>

      <div className="wrap flex flex-col gap-11 py-11 md:gap-[72px] md:py-[72px]">
        {/* Three stages + หอไตร */}
        <section aria-labelledby="paths" className="flex flex-col gap-5 md:gap-7">
          <div>
            <h2 id="paths" className={h2}>
              {h.pathsTitle}
            </h2>
            <p className="mt-[6px] text-[17px] leading-[1.7] text-ink-muted md:text-[20px]">
              {h.pathsSub}
            </p>
          </div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
            {h.paths.map((p) => {
              const Icon = ICONS[p.key as keyof typeof ICONS];
              return (
                <Link
                  key={p.key}
                  href={p.href}
                  className="group relative flex min-h-[300px] flex-col md:min-h-[380px] overflow-hidden rounded-[28px] bg-maroon-raised text-sand no-underline hover:text-sand"
                >
                  <WheelArt className="absolute inset-x-0 top-0 w-full opacity-80" />
                  <span
                    aria-hidden
                    className="absolute inset-0 bg-[linear-gradient(180deg,transparent_15%,var(--maroon-raised)_72%)]"
                  />
                  <span className="relative mt-auto flex flex-col gap-2 p-6">
                    <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-brand-cream/[.18] text-brand-cream">
                      <Icon size={26} />
                    </span>
                    <span className="text-[14px] font-bold leading-[1.55] text-brand-cream">
                      {p.kicker}
                    </span>
                    <h3 className="font-sans text-[32px] font-bold leading-[1.25] text-sand">
                      {p.title}
                    </h3>
                    <span className="text-[15px] leading-[1.6] text-cream-soft">{p.body}</span>
                    <span className="inline-flex min-h-touch items-center gap-[6px] text-[16px] font-bold text-brand-cream group-hover:underline md:text-[17px]">
                      {p.cta} <IconArrowRight size={18} />
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* The board's scripture quote block is not rendered: no rights-checked edition is imported yet
            (SECTIONS['home.scriptureQuote'] = false, work order §3). */}

        {/* Ask AI + timer */}
        <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div
            className={`flex flex-col rounded-[24px] bg-brand-maroon p-8 text-cream-soft ${shadow}`}
          >
            <span className={`${tagPill} bg-surface/[.14] text-surface`}>
              <IconSparkle size={16} /> {h.askTag}
            </span>
            <h2 className={`${h2} mt-3 text-sand`}>{h.askTitle}</h2>
            <p className="mb-4 mt-2 text-[15px] leading-[1.6]">{h.askBody}</p>
            <ul className="mt-2 flex flex-col gap-2">
              {h.askExamples.map((q) => (
                <li key={q}>
                  <Link
                    href={`/ai?q=${encodeURIComponent(q)}`}
                    className="flex items-center justify-between gap-3 rounded-[14px] bg-surface/[.06] px-4 py-[14px] text-[16px] text-sand no-underline hover:text-sand md:text-[17px]"
                  >
                    {q} <IconArrowRight size={16} />
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-[14px] text-[14px] leading-[1.55] opacity-80">{h.askNote}</p>
          </div>
          <div className={`flex flex-col rounded-[24px] bg-surface p-8 ${shadow}`}>
            <span className={`${tagPill} bg-sand text-kasaya-deep`}>
              <IconClock size={16} /> {h.timerTag}
            </span>
            <h2 className={`${h2} mt-3`}>{h.timerTitle}</h2>
            <p className="mb-[18px] mt-2 text-[15px] leading-[1.6] text-ink-muted">{h.timerBody}</p>
            <MeditationTimer compact />
            <p className="mt-[18px] rounded-[18px] bg-surface-subtle px-[18px] py-4 text-[15px] text-ink-muted">
              {h.timerNote}
            </p>
          </div>
        </section>

        {/* Sources + giving bands */}
        <section className="flex flex-col gap-4">
          <div
            className={`flex flex-col gap-5 rounded-[24px] bg-surface px-8 py-7 md:flex-row md:items-center md:justify-between ${shadow}`}
          >
            <div>
              <h2 className="text-[19px] leading-[1.4] md:text-[21px]">{h.sourcesTitle}</h2>
              <p className="mt-[6px] text-[15px] leading-[1.6] text-ink-muted">{h.sourcesBody}</p>
            </div>
            <Link href="/knowledge/sources" className={`${pillWhite} flex-none max-md:self-start`}>
              {h.sourcesCta}
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-4 rounded-[24px] bg-sand p-5 md:p-6">
            <div className="min-w-[200px] flex-1">
              <h2 className="font-sans text-[16px] font-bold leading-[1.65] md:text-[17px]">
                {h.givingTitle}
              </h2>
              <p className="text-[14px] leading-[1.55] text-ink-muted">{h.givingBody}</p>
            </div>
            <Link href="/giving/needs" className={`${pillWhite} flex-none max-[480px]:ml-auto`}>
              {h.givingCta}
            </Link>
          </div>
        </section>
      </div>
    </Shell>
  );
}
