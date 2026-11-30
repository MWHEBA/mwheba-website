import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/shared/lib/seo';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: [
          '/ar',
          '/ar/',
          '/en',
          '/en/',
          '/icon.png',
          '/apple-icon.png',
        ],
        disallow: [
          '/admin',
          '/admin/',
          '/api/',
          '/ar/checkout',
          '/ar/checkout/',
          '/en/checkout',
          '/en/checkout/',
          '/ar/account',
          '/ar/account/',
          '/en/account',
          '/en/account/',
          '/ar/finance',
          '/ar/finance/',
          '/en/finance',
          '/en/finance/',
          '/account',
          '/account/',
          '/*preview*',
          '/*token*',
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
