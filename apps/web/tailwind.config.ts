import type { Config } from 'tailwindcss';
import { tokens } from './src/styles/tokens.generated';

/**
 * Theme maps 1:1 to docs/design-system/tokens.json (generated, see scripts/gen-tokens.mjs).
 * Colours are replaced, not extended: only design-system colours exist in this app.
 */
const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    screens: { sm: '640px', md: '768px', lg: '1024px', xl: '1280px' },
    colors: { transparent: 'transparent', current: 'currentColor', ...tokens.colors },
    borderRadius: { none: '0', ...tokens.borderRadius, full: '9999px' },
    fontFamily: {
      serif: ['var(--font-serif)', ...tokens.fontFamily.serif],
      sans: ['var(--font-sans)', ...tokens.fontFamily.sans],
      reading: ['"TH Sarabun New"', 'var(--font-reading)', ...tokens.fontFamily.reading.slice(1)],
    },
    fontSize: tokens.fontSize as unknown as NonNullable<Config['theme']>['fontSize'],
    extend: {
      spacing: tokens.spacing,
      maxWidth: { page: '1280px', content: '1200px', tablet: '720px', liff: '480px' },
      minHeight: { touch: '44px', control: tokens.spacing['12'] },
      minWidth: { touch: '44px' },
    },
  },
  plugins: [],
};
export default config;
