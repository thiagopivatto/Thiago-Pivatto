import createMiddleware from 'next-intl/middleware';
import { routing } from './i18n/routing';

export default createMiddleware(routing);

export const config = {
  // Match all pages except API, Next internals, and static files with dots.
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
};
