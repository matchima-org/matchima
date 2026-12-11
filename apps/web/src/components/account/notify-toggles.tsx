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
                className="h-6 w-6 flex-none accent-kasaya-deep"
              />
            </label>
          </li>
        );
      })}
    </ul>
  );
}
