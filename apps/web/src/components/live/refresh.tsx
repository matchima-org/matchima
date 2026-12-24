'use client';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { bff } from '@/lib/bff-client';

const EVERY_MS = 30_000;

/**
 * Looks now and then, while someone is looking at the page, whether a room has opened or closed, and draws the page again
 * when something changed. `path`: what the page itself is made of.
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
      } catch {
        // the next look tries again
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
