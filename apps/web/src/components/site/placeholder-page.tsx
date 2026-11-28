import { Shell } from './shell';

/** Static page whose final text is pending the PO / legal review (DECISIONS_PENDING). */
export function PlaceholderPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Shell narrow="tablet">
      <article className="flex flex-col gap-4 p-4 text-[16px] lg:py-10">
        <h1 className="text-[28px]">{title}</h1>
        {children}
        <p className="rounded-md border border-line bg-surface p-3 text-[14px] text-ink-muted">
          ร่างเบื้องต้น — ข้อความฉบับจริงรอการตรวจทานจากที่ปรึกษากฎหมาย
        </p>
      </article>
    </Shell>
  );
}
