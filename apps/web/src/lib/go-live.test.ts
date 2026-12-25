// @vitest-environment node
import { BOARD_TEXTS, blankBoardTexts, blankLiveTexts, LIVE_TEXTS } from '@matchima/shared';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error — plain ESM helper without types
import * as lib from '../../../../scripts/go-live-lib.mjs';
import { SECTIONS } from './visibility';

interface Code {
  blanks: { file: string; key: string; text: string[] }[];
  sections: Record<string, boolean>;
  standIns: string[];
}
const { mismatches, readCode, renderGoLive, SWITCHES } = lib as {
  mismatches: (code: Code) => string[];
  readCode: (root: string) => Code;
  renderGoLive: (root: string) => string;
  SWITCHES: { name: string; api: string[]; web: string[] }[];
};
const root = path.resolve(__dirname, '../../../..');
const file = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');
const code = readCode(root);

describe('docs/GO_LIVE.md (PO 2026-12-25, order ก9)', () => {
  it('says what the code says (run `node scripts/go-live-check.mjs`)', () => {
    expect(file('docs/GO_LIVE.md')).toBe(renderGoLive(root));
  });
  it('has someone to ask for every blank, hidden part and stand-in, and nothing that is gone', () => {
    expect(mismatches(code)).toEqual([]);
    const more: Code = {
      blanks: [...code.blanks, { file: 'apps/web/src/i18n/th.ts', key: 'th.x', text: ['[ใหม่]'] }],
      sections: { ...code.sections, 'new.part': false },
      standIns: [...code.standIns, 'FakeThing'],
    };
    expect(mismatches(more)).toHaveLength(3);
    const fewer: Code = {
      blanks: code.blanks.filter((b) => b.key !== 'site.legal.updated'),
      sections: code.sections,
      standIns: code.standIns.slice(1),
    };
    expect(mismatches(fewer)).toHaveLength(2);
  });
  it('finds what the start checks find, and what lib/visibility.ts hides', () => {
    const keys = (name: string) =>
      code.blanks.filter((b) => b.key.startsWith(`${name}.`)).map((b) => b.key.split('.')[1]);
    expect(keys('BOARD_TEXTS').sort()).toEqual([...blankBoardTexts(BOARD_TEXTS)].sort());
    expect(keys('LIVE_TEXTS').sort()).toEqual([...blankLiveTexts(LIVE_TEXTS)].sort());
    expect(code.sections).toEqual(SECTIONS);
  });
  it('names only env keys that the .env.example files know', () => {
    const known = (p: string) =>
      [...file(p).matchAll(/^([A-Z][A-Z0-9_]+)=/gm)].map((m) => m[1] ?? '');
    const [api, web] = [known('apps/api/.env.example'), known('apps/web/.env.example')];
    for (const s of SWITCHES) {
      expect(web, s.name).toContain(s.name.split('=')[0]);
      for (const k of s.api) expect(api, s.name).toContain(k);
      for (const k of s.web) expect(web, s.name).toContain(k);
    }
  });
});
