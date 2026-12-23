'use client';
import { account } from '@/i18n/th-account';

export type Notify = { lessons: boolean; givingReports: boolean; news: boolean };
const KEYS = ['lessons', 'givingReports', 'news'] as const;

/** Three LINE notification switches (MC-Onboard, MC-Account). */
export function NotifyToggles({
  value,
  onChange,
  disabled,
  variant = 'welcome',
}: {
  value: Notify;
  onChange: (n: Notify) => void;
  disabled?: boolean;
  /** `account` uses the short sub-lines of board MC-Account. */
  variant?: 'welcome' | 'account';
}) {
  return (
    <ul className="flex flex-col gap-[14px]">
      {KEYS.map((k) => {
        const [title, sub] = (variant === 'account' ? account.notifyAccount : account.notify)[k];
        return (
          <li key={k} className="border-b border-line">
            <label className="flex min-h-[54px] cursor-pointer items-center justify-between gap-3 py-3">
              <span className="flex flex-col">
                <b className="text-[15px]">{title}</b>
                {sub && <span className="text-[14px] text-ink-muted">{sub}</span>}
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
                  "relative h-7 w-12 flex-none cursor-pointer appearance-none rounded-full bg-line transition-colors before:absolute before:left-[3px] before:top-[3px] before:h-[22px] before:w-[22px] before:rounded-full before:bg-surface before:shadow before:transition-transform before:content-[''] checked:bg-bodhi checked:before:translate-x-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kasaya-deep disabled:cursor-not-allowed disabled:opacity-50"
                }
              />
            </label>
          </li>
        );
      })}
    </ul>
  );
}
