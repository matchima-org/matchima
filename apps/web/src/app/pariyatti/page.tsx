import type { Metadata } from 'next';
import Link from 'next/link';
import { card, LearnPage, pillGhost, pillPrimary, Section } from '@/components/learn/learn-page';
import { learn } from '@/i18n/th-learn';
import * as L from '@/lib/learning';

const t = learn.pariyatti;
export const metadata: Metadata = { title: t.title };

/** /pariyatti (PariyattiHome · Pad · M). Tracks are structure; their content is blank. */
export default function Pariyatti() {
  return (
    <LearnPage here="/pariyatti" crumbs={[[t.title]]} title={t.title} lead={t.lead}>
      <div className="flex flex-wrap gap-3">
        <Link href="/pariyatti/naktham/tri" className={pillPrimary}>
          {L.TRACKS[0]!.levels[0]!.name}
        </Link>
        <a href="#tracks" className={pillGhost}>
          {t.tracksTitle}
        </a>
      </div>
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
