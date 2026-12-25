'use client';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { bff, BffError } from '@/lib/bff-client';

const EVERY_MS = 30_000;

/** What `seen` holds once the api says there is no such thing any more. */
const GONE = 'gone';

/**
 * Looks now and then, while someone is looking at the page, whether a room has opened or closed, and draws the page again
 * when something changed. `path`: what the page itself is made of. A room the team cancelled is gone from the web, so
 * its page is drawn again too, once, and the server answers that it is not there.
 */
export function Refresh({ path }: { path: string }) {
  const router = useRouter();
  useEffect(() => {
    let seen: string | null = null;
    let busy = false;
    const look = async () => {
      if (busy || document.visibilityState !== 'visible') return;
      busy = true;
      try {
        const now = JSON.stringify(await bff<unknown>(path));
        if (now !== seen) router.refresh();
        seen = now;
      } catch (e) {
        // anything else: the next look tries again
        if (e instanceof BffError && e.status === 404 && seen !== GONE) {
          seen = GONE;
          router.refresh();
        }
      } finally {
        busy = false;
      }
    };
    const timer = setInterval(() => void look(), EVERY_MS);
    const back = () => void look();
    document.addEventListener('visibilitychange', back);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', back);
    };
  }, [path, router]);
  return null;
}
