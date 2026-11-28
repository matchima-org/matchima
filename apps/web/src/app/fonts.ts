import { IBM_Plex_Sans_Thai_Looped, Noto_Serif_Thai } from 'next/font/google';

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
