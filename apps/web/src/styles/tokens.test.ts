import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
// @ts-expect-error — plain ESM helper without types
import { buildTheme, renderCss, renderTs } from '../../../../scripts/tokens-lib.mjs';

const root = path.resolve(__dirname, '../../../..');
const tokens = JSON.parse(
  fs.readFileSync(path.join(root, 'docs/design-system/tokens.json'), 'utf8'),
);

describe('design tokens', () => {
  it('generated files are in sync with tokens.json (run `pnpm tokens`)', () => {
    const theme = buildTheme(tokens);
    expect(fs.readFileSync(path.join(__dirname, 'tokens.generated.ts'), 'utf8')).toBe(
      renderTs(theme),
    );
    expect(fs.readFileSync(path.join(__dirname, 'tokens.generated.css'), 'utf8')).toBe(
      renderCss(theme),
    );
  });
  it('maps every token 1:1', () => {
    const theme = buildTheme(tokens);
    expect(Object.keys(theme.colors)).toHaveLength(tokens.color.tokens.length);
    expect(theme.colors['kasaya-deep']).toBe('#8F4F14');
    expect(theme.spacing['12']).toBe('48px');
    expect(theme.borderRadius.lg).toBe('16px');
    expect(theme.fontSize.body).toEqual(['16px', { lineHeight: '26px', fontWeight: '400' }]);
  });
});
