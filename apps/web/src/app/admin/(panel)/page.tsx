import { redirect } from 'next/navigation';

/**
 * The giving queue (UI-A1) moved to /admin/giving. Old links such as /admin?id=… keep their query.
 * The learning-side admin pages (/admin/texts, /admin/courses, /admin/ai, /admin/members) share the same sidebar.
 */
export default async function AdminIndex({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(await searchParams)) {
    for (const x of Array.isArray(v) ? v : v ? [v] : []) sp.append(k, x);
  }
  redirect(`/admin/giving${sp.size ? `?${sp}` : ''}`);
}
