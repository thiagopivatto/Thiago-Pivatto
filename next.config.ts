import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import { buildAdminCsp, buildCsp } from './src/lib/csp';
import { generateTokens } from './scripts/generate-tokens.mjs';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

generateTokens();

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=()',
  },
  { key: 'X-Frame-Options', value: 'DENY' },
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains; preload',
  },
];

const cacheHeaders = (value: string) => [{ key: 'Cache-Control', value }];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  // Keep metadata in the document head for dynamically rendered pages.
  htmlLimitedBots: /.*/,
  experimental: {
    optimizePackageImports: ['lucide-react', 'motion'],
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
  async headers() {
    const fallback = [{ key: 'Content-Security-Policy', value: buildCsp() }];
    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
      { source: '/api/:path*', headers: fallback },
      { source: '/_next/:path*', headers: fallback },
      { source: '/_vercel/:path*', headers: fallback },
      {
        source: '/:path((?!admin/).+\\..+)',
        headers: fallback,
      },
      {
        source: '/admin/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: buildAdminCsp() },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
          ...cacheHeaders('no-cache'),
        ],
      },
      {
        source: '/:dir(images|logos)/:path*',
        headers: cacheHeaders('public, max-age=86400, stale-while-revalidate=604800'),
      },
    ];
  },
  async redirects() {
    return [
      {
        source: '/cv',
        destination: '/cv/Thiago_Pivatto_Senior_QA_Engineer.pdf',
        permanent: false,
      },
      {
        source: '/pt-br/cv',
        destination: '/cv/Thiago_Pivatto_Senior_QA_Engineer.pdf',
        permanent: false,
      },
      {
        source: '/es/cv',
        destination: '/cv/Thiago_Pivatto_Senior_QA_Engineer.pdf',
        permanent: false,
      },
    ];
  },
};

export default withNextIntl(nextConfig);
