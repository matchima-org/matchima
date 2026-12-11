import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { findForbidden } from './forbidden-words';

const SRC = path.resolve(__dirname, '..');
const SKIP = new Set(['forbidden-words.ts', 'forbidden-words.test.ts', 'visibility.ts']);

function* files(dir: string): Generator<string> {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* files(p);
    else if (/\.(tsx?|json)$/.test(e.name) && !SKIP.has(e.name)) yield p;
  }
}

describe('forbidden words (work order §3, §7)', () => {
  it('detects each banned word', () => {
    expect(findForbidden('ARNON footer')).toContain('ARNON');
    expect(findForbidden('login at arnon.site')).toContain('arnon.site');
    expect(findForbidden('เร็ว ๆ นี้')).toContain('เร็ว ๆ นี้');
    expect(findForbidden('เร็วๆนี้')).toContain('เร็ว ๆ นี้');
    expect(findForbidden('Coming Soon')).toContain('coming soon');
    expect(findForbidden('Matchima Academy')).toContain('Academy');
    expect(findForbidden('คำสอนท่านพุทธทาส')).toContain('teacher name');
  });
  it('allows naming the arnon.online corpus as a source', () => {
    expect(findForbidden('ที่มา: คลัง arnon.online')).toEqual([]);
  });
  it('no web source file carries a banned word', () => {
    const hits: string[] = [];
    for (const f of files(SRC)) {
      const found = findForbidden(fs.readFileSync(f, 'utf8'));
      if (found.length) hits.push(`${path.relative(SRC, f)}: ${found.join(', ')}`);
    }
    expect(hits).toEqual([]);
  });
});
