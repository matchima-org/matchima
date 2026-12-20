'use client';
import { CONSENT_KINDS } from '@matchima/shared';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { account } from '@/i18n/th-account';
import { bff, BffError } from '@/lib/bff-client';
import { NotifyToggles, type Notify } from './notify-toggles';

/** MC-Onboard: display name + LINE notification choices. Both buttons record consent (from /signup) first. */
export function WelcomeForm({
  name,
  notify: initial,
  consentVersion,
}: {
  name: string;
  notify: Notify;
  consentVersion: string | null;
}) {
  const t = account.welcome;
  const router = useRouter();
  const [displayName, setName] = useState(name);
  const [notify, setNotify] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const finish = async (save: boolean) => {
    setBusy(true);
    setError(null);
    try {
      if (consentVersion)
        await bff('/me/consents', { json: { version: consentVersion, accepted: CONSENT_KINDS } });
      await bff('/me/account', {
        method: 'PATCH',
        json: save
          ? {
              displayName: displayName.trim() || name,
              notifyLessons: notify.lessons,
              notifyGivingReports: notify.givingReports,
              notifyNews: notify.news,
              onboarded: true,
            }
          : { onboarded: true },
      });
      router.push('/me');
      router.refresh();
    } catch (e) {
      setError(e instanceof BffError ? e.message : 'เกิดข้อผิดพลาด กรุณาลองใหม่');
      setBusy(false);
    }
  };
  return (
    <form
      className="flex flex-col gap-[14px]"
      onSubmit={(e) => {
        e.preventDefault();
        void finish(true);
      }}
    >
      <label className="flex flex-col gap-[6px] text-[14px] font-semibold">
        {t.name}
        <input
          value={displayName}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          className="min-h-[48px] rounded-[10px] border border-border bg-surface px-[14px] text-[16px] font-normal placeholder:text-ink-muted"
        />
      </label>
      <fieldset className="flex flex-col">
        <legend className="mb-[14px] font-serif text-[18px] font-bold leading-[1.4]">
          {t.notifyTitle}
        </legend>
        <NotifyToggles value={notify} onChange={setNotify} />
      </fieldset>
      {error && (
        <p role="alert" className="text-[14px] text-alert">
          {error}
        </p>
      )}
      <div className="mt-[6px] flex gap-[10px]">
        <button
          type="button"
          disabled={busy}
          onClick={() => void finish(false)}
          className="min-h-[48px] rounded-full border border-border bg-surface px-[22px] text-[16px] font-semibold text-ink"
        >
          {t.skip}
        </button>
        <button
          type="submit"
          disabled={busy}
          className="min-h-[48px] flex-1 rounded-full bg-kasaya-deep px-[22px] text-[16px] font-semibold text-surface"
        >
          {t.next}
        </button>
      </div>
    </form>
  );
}
