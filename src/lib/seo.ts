import type { Metadata } from 'next';
import type { Locale } from './profile';

export const SITE_URL = 'https://thiagopivatto.com';

export function localizedPath(locale: Locale, path = ''): string {
  const prefix = locale === 'en' ? '' : `/${locale}`;
  return `${prefix}${path}` || '/';
}

export function localizedUrl(locale: Locale, path = ''): string {
  const localized = localizedPath(locale, path);
  return localized === '/' ? SITE_URL : `${SITE_URL}${localized}`;
}

export function languageAlternates(path = ''): Record<string, string> {
  return {
    en: localizedUrl('en', path),
    'pt-BR': localizedUrl('pt-br', path),
    es: localizedUrl('es', path),
    'x-default': localizedUrl('en', path),
  };
}

const ogLocales: Record<Locale, string> = {
  en: 'en_US',
  'pt-br': 'pt_BR',
  es: 'es_ES',
};

function shorten(text: string, max = 160): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${cut.slice(0, lastSpace > max * 0.6 ? lastSpace : cut.length).replace(/[\s,.;:]+$/, '')}…`;
}

export function pageMetadata({
  locale,
  path = '',
  title,
  description,
  image = '/opengraph-image',
  type = 'website',
}: {
  locale: Locale;
  path?: string;
  title: string;
  description: string;
  image?: string;
  type?: 'website' | 'article' | 'profile';
}): Metadata {
  const desc = shorten(description);
  const url = localizedUrl(locale, path);
  const images = [{ url: image, width: 1200, height: 630, alt: title }];
  return {
    metadataBase: new URL(SITE_URL),
    title,
    description: desc,
    alternates: {
      canonical: url,
      languages: languageAlternates(path),
    },
    openGraph: {
      title,
      description: desc,
      type,
      url,
      siteName: 'Thiago Pivatto',
      locale: ogLocales[locale],
      alternateLocale: (Object.keys(ogLocales) as Locale[])
        .filter((l) => l !== locale)
        .map((l) => ogLocales[l]),
      images,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description: desc,
      images: [image],
    },
  };
}

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
