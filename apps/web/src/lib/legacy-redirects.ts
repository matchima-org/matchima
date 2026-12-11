/**
 * Giving (Sangha Needs Board) moved from the site root to /giving when Matchima.org became a learning site
 * with giving as one section (docs/WORK_ORDER_MATCHIMA_ORG.md step 0). Old links in LINE messages, shares and
 * bookmarks must keep working, so every old path redirects permanently. Query strings are kept by Next.js.
 * Used by next.config.ts and tested in legacy-redirects.test.ts + e2e/legacy-redirects.spec.ts.
 */
export interface LegacyRedirect {
  source: string;
  destination: string;
  permanent: boolean;
}

export const LEGACY_REDIRECTS: LegacyRedirect[] = [
  { source: '/needs', destination: '/giving/needs', permanent: true },
  { source: '/needs/:id', destination: '/giving/needs/:id', permanent: true },
  { source: '/needs/:id/give', destination: '/giving/needs/:id/give', permanent: true },
  { source: '/temples', destination: '/giving/temples', permanent: true },
  { source: '/temples/:id', destination: '/giving/temples/:id', permanent: true },
  { source: '/report', destination: '/giving/report', permanent: true },
  { source: '/admin/identities', destination: '/admin/giving/identity', permanent: true },
  { source: '/admin/slips', destination: '/admin/giving/slips', permanent: true },
  { source: '/admin/overdue', destination: '/admin/giving/overdue', permanent: true },
  { source: '/admin/reports', destination: '/admin/giving/reports', permanent: true },
  { source: '/admin/stats', destination: '/admin/giving/stats', permanent: true },
];
