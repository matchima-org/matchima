/**
 * What is still missing before Matchima.org can open (PO 2026-12-25, order ก9).
 *   node scripts/go-live-check.mjs                       writes docs/GO_LIVE.md from the code
 *   node scripts/go-live-check.mjs --check               says whether docs/GO_LIVE.md is up to date
 *   node scripts/go-live-check.mjs --api <f> --web <f>   says what would stop the apps with these env files (either or both)
 * The last one needs `pnpm install` and `pnpm --filter @matchima/shared build`. No values are printed, nothing is started.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { renderGoLive } from './go-live-lib.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { values } = parseArgs({
  options: { check: { type: 'boolean' }, api: { type: 'string' }, web: { type: 'string' } },
});

if (values.api || values.web) {
  const files = ['api', 'web'].flatMap((k) =>
    values[k] ? [`--${k}`, path.resolve(values[k])] : [],
  );
  const api = path.join(root, 'apps/api');
  const r = spawnSync(
    path.join(api, 'node_modules/.bin/tsx'),
    ['scripts/go-live-env.ts', ...files],
    { cwd: api, stdio: 'inherit' },
  );
  if (r.error) console.error(r.error.message);
  process.exitCode = r.status ?? 1;
} else {
  const file = path.join(root, 'docs/GO_LIVE.md');
  const text = renderGoLive(root);
  if (!values.check) fs.writeFileSync(file, text);
  else if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) {
    console.error('docs/GO_LIVE.md is out of date: run node scripts/go-live-check.mjs');
    process.exitCode = 1;
  }
}
