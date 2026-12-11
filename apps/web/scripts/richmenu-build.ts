/**
 * Renders the three LINE rich menus (MC-RM-Visitor, MC-RM-Member, UI-RM-Sangha) to 2500×1686 PNG with headless Chromium.
 * Output: apps/api/assets/richmenu/{visitor,member,sangha}.png (committed; `pnpm richmenu:deploy` uploads them).
 * Layout + tap areas come from packages/shared/src/richmenu.ts so image and areas never drift apart.
 */
import { chromium } from '@playwright/test';
import { RICH_MENUS, RICHMENU_SIZE, type RichMenuDef, type RichMenuTile } from '@matchima/shared';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import tokens from '../../../docs/design-system/tokens.json';

const root = path.resolve(__dirname, '..');
const out = path.resolve(root, '../api/assets/richmenu');
const font = readFileSync(
  path.join(root, 'assets/fonts/IBMPlexSansThaiLooped-SemiBold.ttf'),
).toString('base64');
const color = (k: string) => {
  const c = (tokens as { color: { tokens: { name: string; value: string }[] } }).color.tokens.find(
    (t) => t.name === k,
  );
  if (!c) throw new Error(`token ${k} missing`);
  return c.value;
};
const C = {
  maroon: color('brand-maroon'),
  cream: color('brand-cream'),
  kdeep: color('kasaya-deep'),
};

const ICON: Record<RichMenuTile['icon'], string> = {
  heart:
    '<path d="M12 21s-7-4.4-9.5-9A5.5 5.5 0 0 1 12 6a5.5 5.5 0 0 1 9.5 6c-2.5 4.6-9.5 9-9.5 9z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  settings:
    '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  plus: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  check: '<path d="M4 12.5 9 17 20 6"/>',
  temple: '<path d="M3 21h18M5 21V11l7-6 7 6v10M10 21v-5h4v5M12 2v3"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M8 7h7"/>',
  lotus:
    '<path d="M12 20c-4 0-8-2-9-6 3 0 6 1 9 6 3-5 6-6 9-6-1 4-5 6-9 6z"/><path d="M12 20c-2-3-2-9 0-14 2 5 2 11 0 14z"/>',
  scroll: '<path d="M6 3h11v15a3 3 0 0 1-3 3H6a3 3 0 0 1 0-6h8"/><path d="M9 7h5M9 10h5"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
};

function html(def: RichMenuDef) {
  const tiles = def.tiles
    .map(
      (
        t,
      ) => `<div class="tile${t.primary ? ' primary' : ''}" style="grid-column:${t.col + 1} / span ${t.span ?? 1};grid-row:${t.row + 1}">
  <svg viewBox="0 0 24 24" width="${t.primary ? 200 : 170}" height="${t.primary ? 200 : 170}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ICON[t.icon]}</svg>
  <b style="font-size:${t.primary ? 150 : 120}px">${t.title}</b><span>${t.sub}</span></div>`,
    )
    .join('');
  return `<!doctype html><html lang="th"><head><meta charset="utf-8"><style>
@font-face{font-family:Plex;src:url(data:font/ttf;base64,${font}) format('truetype');font-weight:600}
*{margin:0;box-sizing:border-box}
body{width:${RICHMENU_SIZE.width}px;height:${RICHMENU_SIZE.height}px;background:${C.maroon};font-family:Plex,sans-serif}
.grid{display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(2,1fr);width:100%;height:100%}
.tile{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;color:${C.cream};border:4px solid rgba(239,217,167,.18);text-align:center;line-height:1.25}
.tile.primary{background:${C.kdeep}}
.tile span{font-size:72px;opacity:.85}
</style></head><body><div class="grid">${tiles}</div></body></html>`;
}

async function main() {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: RICHMENU_SIZE, deviceScaleFactor: 1 });
  for (const def of RICH_MENUS) {
    await page.setContent(html(def), { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    const file = path.join(out, `${def.key}.png`);
    await page.screenshot({ path: file, clip: { x: 0, y: 0, ...RICHMENU_SIZE } });
    console.log(
      `richmenu:build ${def.key} → ${path.relative(process.cwd(), file)} (${RICHMENU_SIZE.width}×${RICHMENU_SIZE.height})`,
    );
  }
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
