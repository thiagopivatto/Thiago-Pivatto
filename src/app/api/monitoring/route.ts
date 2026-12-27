import { NextResponse } from 'next/server';
import { z } from 'zod';
import { recordMonitoringEvent, sanitizeBrowserEvent } from '@/lib/monitoring.server';
import { readLimitedJson } from '../_lib/request-body';

export const runtime = 'nodejs';

const BrowserEventSchema = z.object({
  event: z.enum(['browser_error', 'unhandled_rejection', 'react_error', 'global_error']),
  message: z.string().max(1000).optional(),
  errorName: z.string().max(100).optional(),
  stack: z.string().max(3000).optional(),
  digest: z.string().max(100).optional(),
  path: z.string().max(300).optional(),
});

const WINDOW_MS = 60 * 1000;
const MAX_PER_CLIENT = 20;
const MAX_GLOBAL = 200;
const clients = new Map<string, number>();
let windowStart = Date.now();
let globalCount = 0;

function allow(request: Request): boolean {
  const now = Date.now();
  if (now - windowStart >= WINDOW_MS) {
    windowStart = now;
    globalCount = 0;
    clients.clear();
  }
  const onVercel = process.env.VERCEL === '1' || Boolean(process.env.VERCEL_ENV);
  const ip = onVercel
    ? request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() ||
      request.headers.get('x-real-ip') ||
      'unknown'
    : 'unknown';
  const key = ip.slice(0, 100);
  const count = clients.get(key) ?? 0;
  if (globalCount >= MAX_GLOBAL || count >= (onVercel ? MAX_PER_CLIENT : MAX_GLOBAL)) return false;
  clients.set(key, count + 1);
  globalCount += 1;
  return true;
}

export async function POST(request: Request) {
  const origin = request.headers.get('origin');
  if (origin) {
    let sameOrigin = false;
    try {
      const host = request.headers.get('host') || new URL(request.url).host;
      sameOrigin = new URL(origin).host === host;
    } catch {
      sameOrigin = false;
    }
    if (!sameOrigin) return new NextResponse(null, { status: 403 });
  }

  if (!allow(request)) {
    return new NextResponse(null, { status: 429, headers: { 'Retry-After': '60' } });
  }

  try {
    const body = await readLimitedJson(request, 16 * 1024);
    if (!body.ok) {
      return new NextResponse(null, { status: body.error === 'payload_too_large' ? 413 : 400 });
    }
    const parsed = BrowserEventSchema.safeParse(body.data);
    if (!parsed.success) return new NextResponse(null, { status: 400 });
    await recordMonitoringEvent(sanitizeBrowserEvent(parsed.data));
    return new NextResponse(null, { status: 204 });
  } catch {
    return new NextResponse(null, { status: 400 });
  }
}
