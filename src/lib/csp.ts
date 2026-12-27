export function buildCsp(nonce?: string, host?: string | null): string {
  const isDev = process.env.NODE_ENV === 'development';
  const hostname = (host ?? '').toLowerCase().replace(/:\d+$/, '');
  const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(hostname);
  const script = ["'self'"];
  if (nonce) script.push(`'nonce-${nonce}'`);
  if (isDev) script.push("'unsafe-eval'");

  return [
    "default-src 'self'",
    `script-src ${script.join(' ')} https://challenges.cloudflare.com https://va.vercel-scripts.com`,
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self' https://vitals.vercel-insights.com https://va.vercel-scripts.com https://challenges.cloudflare.com",
    'frame-src https://challenges.cloudflare.com',
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    ...(isDev || isLocal ? [] : ['upgrade-insecure-requests']),
  ].join('; ');
}

export function buildAdminCsp(): string {
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://raw.githubusercontent.com https://avatars.githubusercontent.com https://github.com",
    "font-src 'self' data:",
    "connect-src 'self' https://api.github.com https://github.com https://raw.githubusercontent.com http://localhost:8081 http://127.0.0.1:8081",
    "worker-src 'self' blob:",
    "frame-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join('; ');
}
