import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { NextIntlClientProvider, hasLocale } from 'next-intl';
import { getMessages, setRequestLocale } from 'next-intl/server';
import { Inter, Inter_Tight, JetBrains_Mono } from 'next/font/google';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { routing } from '@/i18n/routing';
import { getProfile, type Locale } from '@/lib/profile';
import { pageMetadata } from '@/lib/seo';
import { darkTokens, lightTokens } from '@/lib/tokens';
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
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
  weight: ['400', '500'],
  preload: false,
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: darkTokens.background },
    { media: '(prefers-color-scheme: light)', color: lightTokens.background },
  ],
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: raw } = await params;
  if (!hasLocale(routing.locales, raw)) notFound();
  const locale = raw as Locale;
  const messages = await getMessages({ locale });

  return {
    ...pageMetadata({
      locale,
      title: messages.meta.title,
      description: messages.meta.description,
      type: 'profile',
    }),
    metadataBase: new URL('https://thiagopivatto.com'),
    manifest: '/site.webmanifest',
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
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  const messages = await getMessages();
  const profile = await getProfile(locale);
  const htmlLang = locale === 'pt-br' ? 'pt-BR' : locale;

  // Only send the translations used by interactive client components.
  const clientMessages = {
    nav: messages.nav,
    theme: messages.theme,
    common: messages.common,
    contact: messages.contact,
    testimonials: messages.testimonials,
  };

  return (
    <html lang={htmlLang} className={`${display.variable} ${body.variable} ${mono.variable} dark`} suppressHydrationWarning>
      <head>
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body className="page-grain antialiased">
        <NextIntlClientProvider messages={clientMessages}>
          <ThemeProvider nonce={nonce}>
            <a
              href="#main"
              className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-accent-solid focus:px-4 focus:py-2 focus:text-on-accent"
            >
              {messages.nav.skip}
            </a>
            <SiteEffects backToTop={messages.footer.backToTop} />
            <SiteHeader locale={locale} />
            <main id="main" tabIndex={-1}>{children}</main>
            <SiteFooter locale={locale} profile={profile} />
          </ThemeProvider>
        </NextIntlClientProvider>
        {process.env.VERCEL === '1' ? (
          <>
            <Analytics />
            <SpeedInsights />
          </>
        ) : null}
      </body>
    </html>
  );
}
