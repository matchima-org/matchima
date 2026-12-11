import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LearnPage, pillPrimary, Section } from '@/components/learn/learn-page';
import { learn } from '@/i18n/th-learn';
import * as L from '@/lib/learning';

const t = learn.pariyatti;
type P = { params: Promise<{ track: string; level: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const p = await params;
  return { title: L.findLevel(p.track, p.level)?.level.name ?? t.title };
}

/** /pariyatti/[track]/[level] (PariyattiLevel · M): subjects and their lessons. */
export default async function LevelPage({ params }: P) {
  const p = await params;
  const f = L.findLevel(p.track, p.level);
  if (!f) notFound();
  const { track, level } = f;
  const base = `/pariyatti/${track.id}/${level.id}`;
  return (
    <LearnPage
      here={base}
      crumbs={[[t.title, '/pariyatti'], [track.name, `/pariyatti/${track.id}`], [level.name]]}
      eyebrow={`${t.title} · ชั้น`}
      title={level.name}
      lead={t.readAll}
    >
      <div>
        <Link href={`${base}/${level.subjects[0]!.id}-1`} className={pillPrimary}>
          {t.start} ›
        </Link>
      </div>
      {level.subjects.map((s) => (
        <Section key={s.id} id={s.id} title={s.name}>
          <ol className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface">
            {s.lessons.map((l) => (
              <li key={l.id}>
                <Link
                  href={`${base}/${s.id}-${l.id}`}
                  className="flex min-h-[56px] items-center justify-between gap-3 px-4 text-ink no-underline hover:text-ink"
                >
                  <span>
                    บทที่ {L.thaiNumber(Number(l.id))} · {l.title}
                  </span>
                  <span className="text-[13px] text-ink-muted">{t.readAll}</span>
                </Link>
              </li>
            ))}
          </ol>
        </Section>
      ))}
    </LearnPage>
  );
}
