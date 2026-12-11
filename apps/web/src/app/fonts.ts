import { IBM_Plex_Sans_Thai_Looped, Noto_Serif_Thai, Sarabun } from 'next/font/google';

export const serif = Noto_Serif_Thai({
  weight: '600',
  subsets: ['thai', 'latin'],
  variable: '--font-serif',
  display: 'swap',
});
export const sans = IBM_Plex_Sans_Thai_Looped({
  weight: ['400', '600'],
  subsets: ['thai', 'latin'],
  variable: '--font-sans',
  display: 'swap',
});
/**
 * Reading rooms use TH Sarabun New (work order §3). It is not on Google Fonts, so the stack tries an installed
 * TH Sarabun New first and falls back to Sarabun (same SIPA design family, OFL), self-hosted by next/font.
 */
export const reading = Sarabun({
  weight: ['400', '600'],
  subsets: ['thai', 'latin'],
  variable: '--font-reading',
  display: 'swap',
});
