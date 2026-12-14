import type { Metadata } from 'next';
import Link from 'next/link';
import { card, HeroSteps, LearnPage, Section } from '@/components/learn/learn-page';
import { heroGhost, heroPrimary } from '@/components/site/hero';
import { learn } from '@/i18n/th-learn';
import * as L from '@/lib/learning';

const t = learn.pariyatti;
export const metadata: Metadata = { title: t.title };

/** /pariyatti (PariyattiHome · Pad · M). Tracks are structure; their content is blank. */
export default function Pariyatti() {
  return (
    <LearnPage
      here="/pariyatti"
      crumbs={[[t.title]]}
      eyebrow={t.eyebrow}
      title={t.heading}
      lead={t.heroLead}
      actions={
        <>
          <Link href="/pariyatti/naktham/tri" className={heroPrimary}>
            {t.startAt}
          </Link>
          <a href="#tracks" className={heroGhost}>
            {t.seeTracks}
          </a>
        </>
      }
      chips={[{ label: t.readAll }, { label: t.progressNeedsLogin, dashed: true }]}
      aside={<HeroSteps title={t.howTitle} steps={t.how} />}
      asideLabel={t.howTitle}
    >
      <Section id="tracks" title={t.tracksTitle} lead={t.tracksLead}>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {L.TRACKS.map((tr) => (
            <Link key={tr.id} href={`/pariyatti/${tr.id}`} className={card}>
              <b className="font-serif text-[21px]">{tr.name}</b>
              <span className="text-[14px] text-ink-muted">
                {tr.levels.map((l) => l.name).join(' · ')}
              </span>
              <span className="text-[14px]">{tr.forWhom}</span>
            </Link>
          ))}
        </div>
      </Section>
    </LearnPage>
  );
}
