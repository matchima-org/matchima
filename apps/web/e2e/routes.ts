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
