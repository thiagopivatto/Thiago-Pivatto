import type { MetadataRoute } from 'next';
import { getProfile } from '@/lib/profile';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const profile = await getProfile('en');
  const base = 'https://thiagopivatto.com';
  const locales = ['', '/pt-br', '/es'];

  const staticPaths = ['', '/quality'];
  const casePaths = profile.caseStudies.map((c) => `/case-studies/${c.slug}`);

  return [...staticPaths, ...casePaths].flatMap((path) =>
    locales.map((locale) => ({
      url: `${base}${locale}${path}`,
      lastModified: profile.meta.syncedAt,
      alternates: {
        languages: {
          en: `${base}${path}`,
          'pt-BR': `${base}/pt-br${path}`,
          es: `${base}/es${path}`,
          'x-default': `${base}${path}`,
        },
      },
    })),
  );
}
