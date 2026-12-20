import type { Metadata } from 'next';
import { LearnPage, NoteBar, Section } from '@/components/learn/learn-page';
import { Hotlines } from '@/components/learn/hotlines';
import { learn } from '@/i18n/th-learn';

const s = learn.safety;
export const metadata: Metadata = { title: s.title };

const item =
  'flex min-h-16 items-center rounded-[14px] border border-line bg-surface px-5 py-[14px] text-[15px] font-bold';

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
      <div className="grid items-start gap-8 lg:grid-cols-2">
        <Section id="stop" title={s.stopTitle}>
          <ul className="flex flex-col gap-[10px]">
            {s.stopItems.map((x, i) => (
              <li key={i} className={item}>
                {x}
              </li>
            ))}
          </ul>
        </Section>
        <Section id="help" title={s.helpTitle}>
          <p className={item}>{s.lead}</p>
          <Hotlines strip />
        </Section>
      </div>
      <NoteBar white>{s.notice}</NoteBar>
    </LearnPage>
  );
}
