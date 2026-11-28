/** Donor-web routes with stable seed ids (apps/api/prisma/seed.ts). */
export const DONOR_ROUTES = [
  { name: 'home', path: '/' },
  { name: 'needs', path: '/needs' },
  { name: 'need', path: '/needs/seed-need-open-electric' },
  { name: 'need-closed', path: '/needs/seed-need-closed-1' },
  { name: 'give', path: '/needs/seed-need-open-electric/give' },
  { name: 'temple', path: '/temples/seed-temple-1' },
  { name: 'temples', path: '/temples' },
  { name: 'about', path: '/about' },
  { name: 'my-giving', path: '/me/giving', login: 'seed-donor-1' },
] as const;

export const WIDTHS = [
  { label: '390', width: 390, height: 844 },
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
  { name: 'admin-A1-queue', path: '/admin?id=seed-need-endorsed-medical' },
  { name: 'admin-A1-proofs', path: '/admin?tab=proofs&id=seed-need-fulfilled' },
  { name: 'admin-A2-identity', path: '/admin/identities' },
  { name: 'admin-A2-receivers', path: '/admin/identities?tab=receivers' },
  { name: 'admin-A3-slips', path: '/admin/slips' },
  { name: 'admin-A4-overdue', path: '/admin/overdue' },
  { name: 'admin-A5-audit', path: '/admin/audit' },
  { name: 'admin-reports', path: '/admin/reports' },
  { name: 'admin-stats', path: '/admin/stats' },
] as const;
