/** Matchima.org learning-side and shared pages, extended step by step (work order §5). */
export const SITE_ROUTES: { name: string; path: string; login?: string }[] = [
  { name: 'site-home', path: '/' },
  { name: 'site-about', path: '/about' },
  { name: 'site-methodology', path: '/methodology' },
  { name: 'site-changelog', path: '/changelog' },
  { name: 'site-contact', path: '/contact' },
  { name: 'site-privacy', path: '/privacy' },
  { name: 'site-terms', path: '/terms' },
  { name: 'site-404', path: '/this-page-does-not-exist' },
];

/** Designed but hidden until real content exists: must answer 404 and be absent from menus. */
export const HIDDEN_ROUTES: string[] = [];

export const THREE_WIDTHS = [
  { label: '390', width: 390, height: 844 },
  { label: '820', width: 820, height: 1180 },
  { label: '1440', width: 1440, height: 900 },
] as const;
