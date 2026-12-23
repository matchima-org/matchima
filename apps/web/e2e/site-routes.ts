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
  // step 2 · account
  { name: 'account-login', path: '/login' },
  { name: 'account-signup', path: '/signup' },
  { name: 'account-welcome', path: '/welcome', login: 'seed-donor-1' },
  { name: 'account-me', path: '/me', login: 'seed-donor-1' },
  { name: 'account-settings', path: '/me/account', login: 'seed-donor-1' },
  // step 4 · หอไตร (sample data from the fake connector)
  { name: 'knowledge-home', path: '/knowledge' },
  { name: 'knowledge-tree', path: '/knowledge/tipitaka' },
  { name: 'knowledge-volumes', path: '/knowledge/tipitaka/volumes' },
  { name: 'knowledge-reader', path: '/knowledge/tipitaka/sutta/s1/s1-2' },
  { name: 'knowledge-atthakatha', path: '/knowledge/atthakatha' },
  { name: 'knowledge-dict', path: '/knowledge/dict' },
  { name: 'knowledge-sources', path: '/knowledge/sources' },
  { name: 'knowledge-source', path: '/knowledge/sources/main' },
  { name: 'knowledge-ref', path: '/knowledge/ref/notes/n-1' },
  { name: 'library-doc', path: '/library/notes/n-1' },
  { name: 'library-down', path: '/library/unavailable/n-1' },
  // step 5 · ปริยัติ ปฏิบัติ ปฏิเวธ (templates, content blank)
  { name: 'pariyatti-home', path: '/pariyatti' },
  { name: 'pariyatti-track', path: '/pariyatti/naktham' },
  { name: 'pariyatti-level', path: '/pariyatti/naktham/tri' },
  { name: 'pariyatti-lesson', path: '/pariyatti/naktham/tri/s1-1' },
  { name: 'patipatti-home', path: '/patipatti' },
  { name: 'patipatti-start', path: '/patipatti/start' },
  { name: 'patipatti-safety', path: '/patipatti/safety' },
  { name: 'patipatti-way', path: '/patipatti/samatha/m1' },
  { name: 'patipatti-course', path: '/patipatti/course/sample' },
  { name: 'pativedha', path: '/pativedha' },
  // step 6 · ถาม AI and search (fake providers)
  { name: 'ai-home', path: '/ai' },
  {
    name: 'search-results',
    path: '/search?q=%E0%B9%80%E0%B8%A3%E0%B8%B7%E0%B9%88%E0%B8%AD%E0%B8%87%E0%B8%95%E0%B8%B1%E0%B8%A7%E0%B8%AD%E0%B8%A2%E0%B9%88%E0%B8%B2%E0%B8%87',
  },
  { name: 'search-empty', path: '/search?q=xyz' },
];

/** Designed but hidden until real content exists: must answer 404 and be absent from menus. */
export const HIDDEN_ROUTES: string[] = ['/knowledge/mahayana', '/knowledge/vajrayana'];

export const THREE_WIDTHS = [
  { label: '390', width: 390, height: 844 },
  { label: '820', width: 820, height: 1180 },
  { label: '1440', width: 1440, height: 900 },
] as const;
