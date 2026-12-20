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
const serifThai = readFileSync(
  path.join(root, 'assets/fonts/NotoSerifThai-SemiBold-thai.woff2'),
).toString('base64');
const serifLatin = readFileSync(
  path.join(root, 'assets/fonts/NotoSerifThai-SemiBold-latin.woff2'),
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

/** Board px → image px (boards are drawn at 390 wide; the image is 2500 wide). */
const K = RICHMENU_SIZE.width / 390;
const px = (n: number) => Math.round(n * K);
const GOLD = color('brand-cream');
const PAPER = color('ground');
const LINE_GRID = '#5A2E36';
const CHECKER = [color('brand-maroon'), color('maroon-raised')];

/** Icons exist only on the sangha board (UI-RM-Sangha). Paths are the board's own. */
const ICON: Partial<Record<RichMenuTile['icon'], string>> = {
  document: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>',
  'check-circle': '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
  home: '<path d="M4 10l8-6 8 6v10H4z"/><path d="M10 20v-6h4v6"/>',
  shield: '<path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z"/><path d="M9 12l2 2 4-4"/>',
  settings:
    '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
};

/**
 * MC-RM-Visitor / MC-RM-Member: two-tone maroon checker, 1px grid, no icons, serif title 19px + sub 12px.
 * UI-RM-Sangha: maroon tiles with 1px borders, kasaya "แจ้งความต้องการ" tile, outline icons, sans titles 17/14px.
 */
function html(def: RichMenuDef) {
  const sangha = def.key === 'sangha';
  const tiles = def.tiles
    .map((t) => {
      const big = !!t.primary;
      const icon = sangha ? ICON[t.icon] : undefined;
      const bg = sangha ? (big ? C.kdeep : C.maroon) : CHECKER[(t.col + t.row * 3) % 2];
      const iconPx = px(big ? 30 : 26);
      return `<div class="tile" style="grid-column:${t.col + 1} / span ${t.span ?? 1};grid-row:${t.row + 1};background:${bg}">
  ${icon ? `<svg viewBox="0 0 24 24" width="${iconPx}" height="${iconPx}" fill="none" stroke="${GOLD}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icon}</svg>` : ''}
  <b style="font-size:${px(sangha ? (big ? 17 : 14) : 19)}px">${t.title}</b><span style="font-size:${px(sangha ? 11 : 12)}px${sangha ? ';opacity:.85' : ''}">${t.sub}</span></div>`;
    })
    .join('');
  return `<!doctype html><html lang="th"><head><meta charset="utf-8"><style>
@font-face{font-family:Plex;src:url(data:font/ttf;base64,${font}) format('truetype');font-weight:600}
@font-face{font-family:Serif;src:url(data:font/woff2;base64,${serifThai}) format('woff2');font-weight:600;unicode-range:U+0E01-0E5B,U+200B-200D,U+25CC}
@font-face{font-family:Serif;src:url(data:font/woff2;base64,${serifLatin}) format('woff2');font-weight:600;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
*{margin:0;box-sizing:border-box}
body{width:${RICHMENU_SIZE.width}px;height:${RICHMENU_SIZE.height}px;background:${sangha ? C.maroon : LINE_GRID};font-family:Plex,sans-serif}
.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:repeat(2,minmax(0,1fr));width:100%;height:100%;${sangha ? '' : `gap:${px(1)}px`}}
.tile{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${px(sangha ? 4 : 6)}px;padding:${px(sangha ? 8 : 2)}px;color:${GOLD};text-align:center;line-height:1.55;${sangha ? `border:${px(1)}px solid ${LINE_GRID}` : ''}}
.tile span{white-space:nowrap}
.tile b{font-weight:600;${sangha ? '' : `font-family:Serif,Georgia,serif;color:${PAPER}`}}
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
