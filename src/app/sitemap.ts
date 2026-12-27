import type { MetadataRoute } from 'next';
import { getProfile, locales } from '@/lib/profile';
import { languageAlternates, localizedUrl } from '@/lib/seo';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const profile = await getProfile('en');
  const staticPaths = ['', '/quality', '/privacy'];
  const casePaths = profile.caseStudies.map((c) => `/case-studies/${c.slug}`);

  return [...staticPaths, ...casePaths].flatMap((path) =>
    locales.map((locale) => ({
      url: localizedUrl(locale, path),
      lastModified: profile.meta.syncedAt,
      alternates: { languages: languageAlternates(path) },
    })),
  );
}
