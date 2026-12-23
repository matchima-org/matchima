import type { Metadata } from 'next';
import Link from 'next/link';
import {
  BlankSteps,
  CiteBox,
  LearnPage,
  pillGhostLg,
  pillPrimaryLg,
  Section,
} from '@/components/learn/learn-page';
import { Hotlines, SafeBar } from '@/components/learn/hotlines';
import { learn } from '@/i18n/th-learn';

const t = learn.patipatti;
export const metadata: Metadata = { title: t.start };

/** /patipatti/start (PatipattiStart · M). */
export default function Start() {
  return (
    <LearnPage
      here="/patipatti/start"
      crumbs={[[t.title, '/patipatti'], ['เริ่มต้น']]}
      eyebrow={`${t.title} · เริ่มต้น`}
      title={t.start}
      lead={learn.blank}
    >
      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-16">
        <div className="flex flex-col gap-8">
          <Section id="steps" title={t.steps}>
            <BlankSteps n={5} bare />
          </Section>
          <div className="flex flex-wrap gap-3">
            <Link href="/patipatti#timer" className={pillPrimaryLg}>
              {t.toTimer}
            </Link>
            <Link href="/patipatti/safety" className={pillGhostLg}>
              {t.safety}
            </Link>
          </div>
        </div>
        <Section id="src" title={t.cited}>
          <CiteBox />
        </Section>
      </div>
      <SafeBar soft />
      <Hotlines />
    </LearnPage>
  );
}
