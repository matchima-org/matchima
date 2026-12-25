'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { th } from '@/i18n/th';
import { Select } from '../ui/field';

/** Sort control; navigates on change (the list is server-rendered from the URL). */
export function SortSelect({
  value,
  id,
  className,
}: {
  value: string;
  id: string;
  className?: string;
}) {
  const router = useRouter();
  const sp = useSearchParams();
  return (
    <Select
      id={id}
      value={value}
      className={className}
      onChange={(e) => {
        const p = new URLSearchParams(sp?.toString());
        if (e.target.value === 'deadline') p.delete('sort');
        else p.set('sort', e.target.value);
        p.delete('page');
        // not p.size: Safari has it from 17 on
        const query = p.toString();
        router.push(`/giving/needs${query ? `?${query}` : ''}`);
      }}
    >
      {(Object.keys(th.needs.sort) as (keyof typeof th.needs.sort)[]).map((k) => (
        <option key={k} value={k}>
          {th.needs.sort[k]}
        </option>
      ))}
    </Select>
  );
}
