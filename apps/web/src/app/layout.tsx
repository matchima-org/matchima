import type { Metadata, Viewport } from 'next';
import { reading, sans, serif } from './fonts';
import './globals.css';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: 'Matchima · มัชฌิมา', template: '%s · Matchima' },
  description: 'แพลตฟอร์มร่วมบุญที่ตรวจสอบได้ ร่วมบุญตรงกับสิ่งที่วัดขาดแคลนจริง เงินเข้าบัญชีวัดโดยตรง',
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/favicon-32.png', sizes: '32x32' },
    ],
  },
};
export const viewport: Viewport = { themeColor: '#FAF7F0', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" className={`${sans.variable} ${serif.variable} ${reading.variable}`}>
      <body>{children}</body>
    </html>
  );
}
