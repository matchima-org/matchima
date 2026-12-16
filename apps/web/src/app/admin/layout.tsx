import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: { default: 'ทีมตรวจสอบ · Matchima.org', template: '%s · ทีมตรวจสอบ · Matchima.org' },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
