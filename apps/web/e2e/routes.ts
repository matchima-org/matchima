/** Donor-web routes with stable seed ids (apps/api/prisma/seed.ts). */
export const DONOR_ROUTES = [
  { name: 'home', path: '/' },
  { name: 'needs', path: '/giving/needs' },
  { name: 'need', path: '/giving/needs/seed-need-open-electric' },
  { name: 'need-closed', path: '/giving/needs/seed-need-closed-1' },
  { name: 'give', path: '/giving/needs/seed-need-open-electric/give' },
  { name: 'temple', path: '/giving/temples/seed-temple-1' },
  { name: 'temples', path: '/giving/temples' },
  { name: 'about', path: '/giving/transparency' },
  { name: 'my-giving', path: '/me/giving', login: 'seed-donor-1' },
] as const;

export const WIDTHS = [
  { label: '390', width: 390, height: 844 },
  { label: '820', width: 820, height: 1180 },
  { label: '1440', width: 1440, height: 900 },
] as const;

/** LIFF screens (mobile only, 390px), each as the seeded user who would see it. */
export const LIFF_ROUTES = [
  { name: 'liff-L0-role', path: '/liff/role', login: 'seed-new-user' },
  { name: 'liff-L1-merit', path: '/liff/merit', login: 'seed-donor-1' },
  { name: 'liff-M0-verify', path: '/liff/verify', login: 'seed-new-user' },
  { name: 'liff-M2-requests', path: '/liff/requests', login: 'seed-t1-monk' },
  { name: 'liff-monk-request', path: '/liff/request', login: 'seed-t1-monk' },
  { name: 'liff-T0-register', path: '/liff/temple/register', login: 'seed-new-user' },
  { name: 'liff-T1-temple', path: '/liff/temple', login: 'seed-t1-steward' },
  { name: 'liff-T2-new-need', path: '/liff/temple/new', login: 'seed-t1-steward' },
  { name: 'liff-T3-endorse', path: '/liff/temple/endorse', login: 'seed-t1-abbot' },
  { name: 'liff-T4-proof', path: '/liff/temple/proof/seed-need-funded', login: 'seed-t1-steward' },
  { name: 'liff-T5-members', path: '/liff/temple/members', login: 'seed-t1-abbot' },
] as const;

/** Verifier console (desktop only, 1440px). */
export const ADMIN_ROUTES = [
  { name: 'admin-A1-queue', path: '/admin/giving?id=seed-need-endorsed-medical' },
  { name: 'admin-A1-proofs', path: '/admin/giving?tab=proofs&id=seed-need-fulfilled' },
  { name: 'admin-A2-identity', path: '/admin/giving/identity' },
  { name: 'admin-A2-receivers', path: '/admin/giving/identity?tab=receivers' },
  { name: 'admin-A3-slips', path: '/admin/giving/slips' },
  { name: 'admin-A4-overdue', path: '/admin/giving/overdue' },
  { name: 'admin-A5-audit', path: '/admin/audit' },
  { name: 'admin-reports', path: '/admin/giving/reports' },
  { name: 'admin-stats', path: '/admin/giving/stats' },
  // step 7 · learning admin + members (MC-Admin-*)
  { name: 'admin-texts', path: '/admin/texts' },
  { name: 'admin-courses', path: '/admin/courses' },
  { name: 'admin-ai', path: '/admin/ai' },
  { name: 'admin-members', path: '/admin/members' },
  { name: 'admin-member', path: '/admin/members/seed-donor-1' },
] as const;
