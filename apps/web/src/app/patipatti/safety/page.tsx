import type { Metadata } from 'next';
import { LearnPage, Section } from '@/components/learn/learn-page';
import { Hotlines } from '@/components/learn/hotlines';
import { learn } from '@/i18n/th-learn';

const s = learn.safety;
export const metadata: Metadata = { title: s.title };

/**
 * /patipatti/safety (PatipattiSafety · M). Hotlines are real (work order §3). The symptom list and advice text
 * are blanks until a qualified reviewer approves them: no health advice, no diagnosis.
 */
export default function Safety() {
  return (
    <LearnPage
      plain
      here="/patipatti/safety"
      crumbs={[[learn.patipatti.title, '/patipatti'], [s.title]]}
      eyebrow={s.eyebrow}
      title={s.title}
      lead={s.lead}
      blank={false}
    >
      <Hotlines />
      <Section id="stop" title={s.stopTitle}>
        <ul className="flex flex-col gap-2">
          {s.stopItems.map((x, i) => (
            <li key={i} className="rounded-md border border-line bg-surface px-4 py-3">
              {x}
            </li>
          ))}
        </ul>
      </Section>
      <Section id="help" title={s.helpTitle}>
        <p>{s.lead}</p>
        <Hotlines compact />
      </Section>
    </LearnPage>
  );
}
