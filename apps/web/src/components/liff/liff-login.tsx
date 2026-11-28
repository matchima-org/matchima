'use client';
import { useEffect, useState } from 'react';
import { th } from '@/i18n/th';
import { primaryCls } from './frame';

const FAKE = process.env.NEXT_PUBLIC_AUTH_MODE === 'fake';
const LIFF_ID = process.env.NEXT_PUBLIC_LIFF_ID ?? '';

/**
 * Signs the user in inside LINE: LIFF id token → POST /auth/liff (web) → api verifies with LINE → our JWT in httpOnly cookies.
 * Fake mode (development only) shows a link to the dev user picker instead.
 */
export function LiffLogin() {
  const [state, setState] = useState<'idle' | 'busy' | 'error' | 'outside'>(FAKE ? 'idle' : 'busy');

  useEffect(() => {
    if (FAKE || !LIFF_ID) return;
    let stop = false;
    (async () => {
      try {
        const { default: liff } = await import('@line/liff');
        await liff.init({ liffId: LIFF_ID });
        if (!liff.isLoggedIn()) {
          liff.login({ redirectUri: window.location.href });
          return;
        }
        const idToken = liff.getIDToken();
        if (!idToken) throw new Error('no id token');
        const r = await fetch('/auth/liff', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ idToken }),
        });
        if (!r.ok) throw new Error(String(r.status));
        if (!stop) window.location.reload();
      } catch {
        if (!stop) setState('error');
      }
    })();
    return () => {
      stop = true;
    };
  }, []);

  if (FAKE)
    return (
      <a
        className={primaryCls}
        href={`/dev/login?next=${encodeURIComponent(typeof window === 'undefined' ? '/liff' : window.location.pathname + window.location.search)}`}
      >
        {th.liff.devSignIn}
      </a>
    );
  return (
    <p className="text-center text-ink-muted">
      {state === 'error' || !LIFF_ID ? th.liff.openInLine : th.liff.signingIn}
    </p>
  );
}
