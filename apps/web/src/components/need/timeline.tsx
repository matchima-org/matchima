import type { NeedDetailView } from '@matchima/shared';
import { th } from '@/i18n/th';
import { cn } from '@/lib/cn';
import { thaiDate } from '@/lib/format';

type StepState = 'done' | 'current' | 'todo';

/** "ความคืบหน้า": done = bodhi dot (earned), current = kasaya ring, todo = grey ring. */
export function Timeline({ need, proofDays }: { need: NeedDetailView; proofDays: number }) {
  const s = need.status;
  const after = (...xs: string[]) => xs.includes(s);
  const steps: { title: string; short?: [string, string]; hint?: string; state: StepState }[] = [
    {
      title: th.need.timeline.opened,
      hint: need.verifiedAt ? thaiDate(need.verifiedAt) : undefined,
      state: 'done',
    },
    s === 'OPEN'
      ? { title: th.need.timeline.giving, hint: th.need.timeline.givingHint, state: 'current' }
      : {
          title: th.need.timeline.funded,
          hint: need.fundedAt ? thaiDate(need.fundedAt) : undefined,
          state: after('FUNDED', 'FULFILLED', 'CLOSED') ? 'done' : 'todo',
        },
    after('FULFILLED', 'CLOSED')
      ? { title: th.need.timeline.proofDone, state: 'done' }
      : {
          title: th.need.timeline.proof,
          hint: th.need.timeline.proofHint(proofDays),
          state: after('FUNDED', 'EXPIRED') ? 'current' : 'todo',
        },
    {
      title: th.need.timeline.closed,
      // Mobile board: title and hint on two lines ("ปิดรายการ" / "ส่งรายงานทาง LINE")
      short: [th.need.timeline.closedShort, th.need.timeline.closedHint],
      hint: need.closedAt ? thaiDate(need.closedAt) : undefined,
      state: s === 'CLOSED' ? 'done' : s === 'FULFILLED' ? 'current' : 'todo',
    },
  ];
  return (
    <ol className="flex flex-col">
      {steps.map((st, i) => (
        <li
          key={st.title}
          className={cn(
            'flex gap-3 lg:gap-[14px]',
            i < steps.length - 1 && 'pb-[14px] lg:pb-[18px]',
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              'mt-[3px] h-5 w-5 shrink-0 rounded-full lg:mt-[2px] lg:h-6 lg:w-6',
              st.state === 'done' && 'bg-bodhi',
              st.state === 'current' && 'border-[3px] border-kasaya',
              st.state === 'todo' && 'border-2 border-border',
            )}
          />
          <div className={cn(st.state === 'todo' && 'text-ink-muted')}>
            <b className="text-[15px] lg:text-[16px]">
              {st.short ? (
                <>
                  <span className="lg:hidden">{st.short[0]}</span>
                  <span className="hidden lg:inline">{st.title}</span>
                </>
              ) : (
                st.title
              )}
            </b>
            <span className="sr-only">
              {' '}
              — {st.state === 'done' ? 'เสร็จแล้ว' : st.state === 'current' ? 'ขั้นปัจจุบัน' : 'ยังไม่ถึง'}
            </span>
            {st.short && !st.hint && (
              <div className="text-[13px] text-ink-muted lg:hidden">{st.short[1]}</div>
            )}
            {st.hint && <div className="text-[13px] text-ink-muted lg:text-[14px]">{st.hint}</div>}
          </div>
        </li>
      ))}
    </ol>
  );
}
