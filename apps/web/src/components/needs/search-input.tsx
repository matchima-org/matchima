'use client';
import { useSyncExternalStore } from 'react';
import { th } from '@/i18n/th';

const QUERY = '(min-width: 1024px)';
const subscribe = (cb: () => void) => {
  const m = window.matchMedia(QUERY);
  m.addEventListener('change', cb);
  return () => m.removeEventListener('change', cb);
};

/** Needs search box: the long placeholder from lg, the short one below (boards UI-Web-Needs / UI-M-Needs). */
export function NeedsSearchInput({ defaultValue }: { defaultValue?: string }) {
  const wide = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => true,
  );
  return (
    <input
      type="search"
      name="q"
      defaultValue={defaultValue}
      aria-label="ค้นหา"
      placeholder={wide ? th.needs.search : th.needs.searchShort}
      className="min-h-touch flex-grow bg-transparent text-[16px] outline-none"
    />
  );
}
