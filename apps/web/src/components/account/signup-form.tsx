'use client';
import { CONSENT_KINDS } from '@matchima/shared';
import { useState } from 'react';
import { account } from '@/i18n/th-account';

/**
 * MC-Signup: three consents (texts wait for the lawyer), then LINE sign-in. Consent is recorded on /welcome,
 * after sign-in, so it is tied to the account (POST /me/consents). Nothing is stored before that.
 */
export function SignupForm({ href }: { href: string }) {
  const t = account.signup;
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const all = CONSENT_KINDS.every((k) => checked[k]);
  return (
    <div className="flex flex-col gap-[14px]">
      {/* Board MC-Signup: the LINE button comes first. Consent is still required, so it stays disabled until all
          three boxes are ticked. */}
      {all ? (
        <a
          href={href}
          className="flex min-h-[52px] items-center justify-center rounded-full bg-line-green px-[22px] text-[16px] font-semibold text-surface no-underline hover:text-surface"
        >
          {t.line}
        </a>
      ) : (
        <button
          type="button"
          disabled
          aria-describedby="need-all"
          className="flex min-h-[52px] items-center justify-center rounded-full bg-line-green px-[22px] text-[16px] font-semibold text-surface opacity-50"
        >
          {t.line}
        </button>
      )}
      <fieldset className="flex flex-col gap-1">
        <legend className="sr-only">{t.title}</legend>
        {CONSENT_KINDS.map((k) => (
          <label key={k} className="flex min-h-touch items-start gap-3 text-[15px]">
            <input
              type="checkbox"
              checked={!!checked[k]}
              onChange={(e) => setChecked((c) => ({ ...c, [k]: e.target.checked }))}
              className="mt-[2px] h-[22px] w-[22px] flex-none accent-kasaya-deep"
            />
            <span>{t.consents[k]}</span>
          </label>
        ))}
      </fieldset>
      {!all && (
        <p id="need-all" className="text-[13px] text-ink-muted">
          {t.needAll}
        </p>
      )}
    </div>
  );
}
