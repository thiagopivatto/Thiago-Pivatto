import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { NextIntlClientProvider, hasLocale } from 'next-intl';
import { getMessages, setRequestLocale } from 'next-intl/server';
import { Inter, Inter_Tight, JetBrains_Mono } from 'next/font/google';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { routing } from '@/i18n/routing';
import { getProfile, type Locale } from '@/lib/profile';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteEffects } from '@/components/layout/SiteEffects';
import '@/styles/globals.css';

const display = Inter_Tight({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-display',
  display: 'swap',
  weight: ['600', '700'],
});

const body = Inter({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-body',
  display: 'swap',
  weight: ['400', '500', '600'],
});

const mono = JetBrains_Mono({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-mono',
  display: 'swap',
  weight: ['400', '500'],
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#07070b' },
    { media: '(prefers-color-scheme: light)', color: '#f6f4fb' },
  ],
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const messages = (await import(`../../../content/i18n/${locale}.json`)).default;
  const languages: Record<string, string> = {
    en: 'https://thiagopivatto.com',
    'pt-br': 'https://thiagopivatto.com/pt-br',
    es: 'https://thiagopivatto.com/es',
    'x-default': 'https://thiagopivatto.com',
  };

  return {
    title: messages.meta.title,
    description: messages.meta.description,
    metadataBase: new URL('https://thiagopivatto.com'),
    alternates: {
      canonical: locale === 'en' ? '/' : `/${locale}`,
      languages,
    },
    openGraph: {
      title: messages.meta.title,
      description: messages.meta.description,
      type: 'profile',
      url: locale === 'en' ? 'https://thiagopivatto.com' : `https://thiagopivatto.com/${locale}`,
      images: [{ url: '/opengraph-image', width: 1200, height: 630 }],
    },
    twitter: {
      card: 'summary_large_image',
      title: messages.meta.title,
      description: messages.meta.description,
    },
    other: {
      'profile:first_name': 'Thiago',
      'profile:last_name': 'Pivatto',
    },
    robots: { index: true, follow: true },
  };
}

const themeBootScript = `
(function(){
  try {
    var stored = localStorage.getItem('theme');
    var systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    var theme = stored === 'light' || stored === 'dark' ? stored : (systemDark ? 'dark' : 'light');
    var root = document.documentElement;
    root.classList.remove('light','dark');
    root.classList.add(theme);
    root.style.colorScheme = theme;
  } catch (e) {}
})();
`;

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  if (!hasLocale(routing.locales, raw)) notFound();
  const locale = raw as Locale;
  setRequestLocale(locale);
  const messages = await getMessages();
  const profile = await getProfile(locale);
  const htmlLang = locale === 'pt-br' ? 'pt-BR' : locale;

  return (
    <html lang={htmlLang} className={`${display.variable} ${body.variable} ${mono.variable} dark`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body className="page-grain antialiased">
        <NextIntlClientProvider messages={messages}>
          <ThemeProvider>
            <a
              href="#main"
              className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-accent focus:px-4 focus:py-2 focus:text-on-accent"
            >
              {messages.nav.skip}
            </a>
            <SiteEffects
              backToTop={
                locale === 'pt-br' ? 'Voltar ao topo' : locale === 'es' ? 'Volver arriba' : 'Back to top'
              }
            />
            <SiteHeader locale={locale} profile={profile} />
            <main id="main" tabIndex={-1}>{children}</main>
            <SiteFooter locale={locale} profile={profile} />
          </ThemeProvider>
        </NextIntlClientProvider>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
