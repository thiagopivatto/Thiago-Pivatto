import createMiddleware from 'next-intl/middleware';
import type { NextRequest } from 'next/server';
import { routing } from './i18n/routing';
import { buildCsp } from './lib/csp';

const intlMiddleware = createMiddleware(routing);

export default function middleware(request: NextRequest) {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const nonce = btoa(String.fromCharCode(...bytes));
  const csp = buildCsp(nonce, request.headers.get('host') ?? request.nextUrl.host);

  const response = intlMiddleware(request);

  // Forward the nonce to Next.js while preserving the original request and locale rewrite.
  const existing = response.headers.get('x-middleware-override-headers');
  const forwarded = new Headers(request.headers);
  if (existing !== null) {
    const names = existing.split(',').map((name) => name.trim()).filter(Boolean);
    for (const name of [...forwarded.keys()]) {
      if (!names.includes(name)) forwarded.delete(name);
    }
    for (const name of names) {
      const value = response.headers.get(`x-middleware-request-${name}`);
      if (value !== null) forwarded.set(name, value);
    }
  }

  forwarded.set('x-nonce', nonce);
  forwarded.set('Content-Security-Policy', csp);

  const names: string[] = [];
  forwarded.forEach((value, name) => {
    response.headers.set(`x-middleware-request-${name}`, value);
    names.push(name);
  });
  response.headers.set('x-middleware-override-headers', names.join(','));
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

export const config = {
  // Match all pages except API, admin, Next internals, and static files with dots.
  matcher: ['/((?!api(?:/|$)|admin(?:/|$)|_next|_vercel|.*\\..*).*)'],
};
