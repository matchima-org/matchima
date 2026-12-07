import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildTheme, renderCss, renderTs } from './tokens-lib.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tokens = JSON.parse(
  fs.readFileSync(path.join(root, 'docs/design-system/tokens.json'), 'utf8'),
);
const theme = buildTheme(tokens);
const out = path.join(root, 'apps/web/src/styles');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'tokens.generated.ts'), renderTs(theme));
fs.writeFileSync(path.join(out, 'tokens.generated.css'), renderCss(theme));
console.log('tokens → apps/web/src/styles/tokens.generated.{ts,css}');
