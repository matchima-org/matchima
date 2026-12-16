'use client';
import { account } from '@/i18n/th-account';

export type Notify = { lessons: boolean; givingReports: boolean; news: boolean };
const KEYS = ['lessons', 'givingReports', 'news'] as const;

/** Three LINE notification switches (MC-Onboard, MC-Account). */
export function NotifyToggles({
  value,
  onChange,
  disabled,
}: {
  value: Notify;
  onChange: (n: Notify) => void;
  disabled?: boolean;
}) {
  return (
    <ul className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface">
      {KEYS.map((k) => {
        const [title, sub] = account.notify[k];
        return (
          <li key={k}>
            <label className="flex min-h-[60px] cursor-pointer items-center justify-between gap-4 px-4 py-2">
              <span className="flex flex-col">
                <b className="text-[15px]">{title}</b>
                <span className="text-[13px] text-ink-muted">{sub}</span>
              </span>
              <input
                type="checkbox"
                role="switch"
                aria-checked={value[k]}
                checked={value[k]}
                disabled={disabled}
                onChange={(e) => onChange({ ...value, [k]: e.target.checked })}
                className={
                  // Switch look (MC-Onboard-M, MC-Account): a track with a knob; still a native checkbox
                  "relative h-7 w-12 flex-none cursor-pointer appearance-none rounded-full bg-border transition-colors before:absolute before:left-[3px] before:top-[3px] before:h-[22px] before:w-[22px] before:rounded-full before:bg-surface before:shadow before:transition-transform before:content-[''] checked:bg-bodhi checked:before:translate-x-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kasaya-deep disabled:cursor-not-allowed disabled:opacity-50"
                }
              />
            </label>
          </li>
        );
      })}
    </ul>
  );
}
