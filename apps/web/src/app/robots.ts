import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/env';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin', '/liff', '/me', '/bff', '/auth', '/dev', '/giving/needs/*/give'],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
