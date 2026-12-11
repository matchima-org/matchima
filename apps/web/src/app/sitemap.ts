import type { NeedCardView, Page } from '@matchima/shared';
import type { MetadataRoute } from 'next';
import { api } from '@/lib/api';
import { SITE_URL } from '@/lib/env';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const needs = await api<Page<NeedCardView>>('/needs?pageSize=100').catch(() => ({
    items: [] as NeedCardView[],
  }));
  return [
    ...['', '/giving', '/giving/needs', '/giving/temples', '/giving/transparency'].map((p) => ({
      url: `${SITE_URL}${p}`,
      changeFrequency: 'daily' as const,
    })),
    ...needs.items.map((n) => ({
      url: `${SITE_URL}/giving/needs/${n.id}`,
      changeFrequency: 'hourly' as const,
    })),
    ...[...new Set(needs.items.map((n) => n.templeId))].map((t) => ({
      url: `${SITE_URL}/giving/temples/${t}`,
    })),
  ];
}
