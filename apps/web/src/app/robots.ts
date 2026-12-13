import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/env';
import { isPreview } from '@/lib/site-mode';

/** Read per request so the running SITE_MODE wins (preview: the whole site is closed to crawlers). */
export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  if (isPreview()) return { rules: [{ userAgent: '*', disallow: '/' }] };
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
