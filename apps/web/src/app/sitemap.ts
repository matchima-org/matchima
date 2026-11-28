import type { NeedCardView, Page } from '@sahadhammika/shared';
import type { MetadataRoute } from 'next';
import { api } from '@/lib/api';
import { SITE_URL } from '@/lib/env';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const needs = await api<Page<NeedCardView>>('/needs?pageSize=100').catch(() => ({
    items: [] as NeedCardView[],
  }));
  return [
    ...['', '/needs', '/temples', '/about'].map((p) => ({
      url: `${SITE_URL}${p}`,
      changeFrequency: 'daily' as const,
    })),
    ...needs.items.map((n) => ({
      url: `${SITE_URL}/needs/${n.id}`,
      changeFrequency: 'hourly' as const,
    })),
    ...[...new Set(needs.items.map((n) => n.templeId))].map((t) => ({
      url: `${SITE_URL}/temples/${t}`,
    })),
  ];
}
