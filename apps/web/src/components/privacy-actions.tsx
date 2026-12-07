'use client';
import { useState } from 'react';
import { th } from '@/i18n/th';
import { bff, BffError } from '@/lib/bff-client';

const CONFIRM = 'ลบบัญชี';

/** PDPA self-service: download my data (JSON) and delete my account (= anonymise; money records are kept). */
export function PrivacyActions() {
  const t = th.privacy;
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const del = async () => {
    setBusy(true);
    setError(null);
    try {
      await bff('/me/delete', { json: { confirm: CONFIRM } });
      // Clear the session cookies the same way the logout button does.
      const csrf = document.cookie.match(/(?:^|; )sd_csrf=([^;]+)/)?.[1] ?? '';
      const f = document.createElement('form');
      f.method = 'post';
      f.action = '/auth/logout';
      const i = document.createElement('input');
      i.type = 'hidden';
      i.name = 'csrf';
      i.value = decodeURIComponent(csrf);
      f.append(i);
      document.body.append(f);
      f.submit();
    } catch (e) {
      setError(e instanceof BffError ? e.message : th.errors.generic);
      setBusy(false);
    }
  };
  return (
    <section
      aria-labelledby="my-data"
      className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4"
    >
      <h2 id="my-data" className="text-[20px]">
        {t.title}
      </h2>
      <a href="/bff/me/data-export" download className="font-semibold">
        {t.export}
      </a>
      <p className="text-[14px] text-ink-muted">{t.exportNote}</p>
      <div className="flex flex-col gap-2 border-t border-line pt-3">
        <b>{t.deleteTitle}</b>
        <p className="text-[14px]">{t.deleteNote}</p>
        <label className="flex flex-col gap-1 text-[14px] font-semibold">
          {t.typeToConfirm(CONFIRM)}
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="min-h-control rounded-md border border-border bg-surface px-3 text-[16px] font-normal"
          />
        </label>
        {error && (
          <p role="alert" className="text-[14px] text-alert">
            {error}
          </p>
        )}
        <button
          type="button"
          disabled={text.trim() !== CONFIRM || busy}
          onClick={del}
          className="min-h-control rounded-md border border-alert bg-surface px-4 font-semibold text-alert disabled:opacity-50"
        >
          {t.delete}
        </button>
      </div>
    </section>
  );
}
