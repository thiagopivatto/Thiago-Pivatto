import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import {
  CONTACT_MIN_SUBMIT_MS,
  ContactBodySchema,
  getContactValidationErrors,
  sanitizeText,
} from '@/lib/contact.schema';
import { captureServerError } from '@/lib/monitoring.server';
import { darkTokens } from '@/lib/tokens';
import { readLimitedJson } from '../_lib/request-body';

export const runtime = 'nodejs';

const SHORT_WINDOW_MS = 10 * 60 * 1000;
const DAY_WINDOW_MS = 24 * 60 * 60 * 1000;
const MAX_MEMORY_ENTRIES = 10000;
const memoryLimits = new Map<string, number[]>();

class TimeoutError extends Error {
  constructor(stage: string) {
    super(`${stage} request timed out`);
    this.name = 'TimeoutError';
  }
}

class ServiceUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ServiceUnavailableError';
  }
}

function hash(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

async function withTimeout<T>(
  operation: (signal: AbortSignal) => Promise<T>,
  ms: number,
  stage: string,
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new TimeoutError(stage));
      controller.abort();
    }, ms);
  });
  try {
    return await Promise.race([
      Promise.resolve().then(() => operation(controller.signal)),
      timeout,
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function getClientIp(request: Request): string {
  const onVercel = process.env.VERCEL === '1' || Boolean(process.env.VERCEL_ENV);
  // Vercel overwrites these headers. Outside Vercel, only use them for local development.
  if (!onVercel && process.env.NODE_ENV === 'production') return 'unknown';

  for (const header of ['x-vercel-forwarded-for', 'x-real-ip', 'x-forwarded-for']) {
    const value = request.headers.get(header)?.split(',')[0]?.trim();
    if (value && isIP(value)) return value;
  }
  return 'unknown';
}

async function verifyTurnstile(token: string | undefined, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    // Allow local/dev without Turnstile configured
    return process.env.NODE_ENV !== 'production';
  }
  if (!token) return false;
  const body = new URLSearchParams({
    secret,
    response: token,
  });
  if (ip !== 'unknown') body.set('remoteip', ip);
  return withTimeout(async (signal) => {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body,
      signal,
    });
    if (!res.ok) throw new ServiceUnavailableError(`Turnstile returned HTTP ${res.status}`);
    const data = (await res.json()) as { success?: boolean };
    return Boolean(data.success);
  }, 5000, 'turnstile');
}

function memoryRateLimit(ip: string, email: string): boolean {
  const now = Date.now();
  const keys = [`ip:${hash(ip)}`, `email:${hash(email.toLowerCase())}`];

  const recent = keys.map((key) =>
    (memoryLimits.get(key) ?? []).filter((time) => now - time < DAY_WINDOW_MS),
  );

  for (const times of recent) {
    const shortCount = times.filter((time) => now - time < SHORT_WINDOW_MS).length;
    if (shortCount >= 3 || times.length >= 10) return false;
  }

  const newEntries = keys.filter((key) => !memoryLimits.has(key)).length;
  if (memoryLimits.size + newEntries > MAX_MEMORY_ENTRIES) {
    for (const [key, times] of Array.from(memoryLimits.entries())) {
      if (!times.length || now - times[times.length - 1] >= DAY_WINDOW_MS) {
        memoryLimits.delete(key);
      }
    }
    const remainingNew = keys.filter((key) => !memoryLimits.has(key)).length;
    if (memoryLimits.size + remainingNew > MAX_MEMORY_ENTRIES) {
      throw new ServiceUnavailableError('In-memory rate limiter capacity exceeded');
    }
  }

  keys.forEach((key, index) => {
    memoryLimits.set(key, [...recent[index], now]);
  });
  return true;
}

async function checkRateLimit(ip: string, email: string, requestId: string): Promise<boolean> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    if (process.env.NODE_ENV !== 'production') return true;
    console.warn(
      JSON.stringify({
        requestId,
        outcome: 'rate_limit_fallback',
        reason: url || token ? 'upstash_partially_configured' : 'upstash_not_configured',
      }),
    );
    return memoryRateLimit(ip, email);
  }

  return withTimeout(async (signal) => {
    const redis = new Redis({ url, token, retry: false, signal });
    // Disable Upstash's built-in fail-open timeout; our timeout fails closed.
    const short = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(3, '10 m'),
      prefix: 'contact:short',
      timeout: 0,
    });
    const day = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(10, '1 d'),
      prefix: 'contact:day',
      timeout: 0,
    });
    const normalizedEmail = email.toLowerCase();
    const checks = [
      () => short.limit(`ip:${ip}`),
      () => short.limit(`email:${normalizedEmail}`),
      () => day.limit(`ip:${ip}`),
      () => day.limit(`email:${normalizedEmail}`),
    ];
    let allowed = true;
    for (const check of checks) {
      if (signal.aborted) throw new TimeoutError('ratelimit');
      const result = await check();
      if (result.reason === 'timeout') throw new TimeoutError('ratelimit');
      if (!result.success) allowed = false;
    }
    return allowed;
  }, 5000, 'ratelimit');
}

export async function POST(request: Request) {
  const requestId = crypto.randomUUID();
  let stage = 'request';
  let sensitive: Array<string | undefined> = [];

  try {
    const body = await readLimitedJson(request);
    if (!body.ok) {
      console.info(JSON.stringify({ requestId, outcome: body.error }));
      return NextResponse.json(
        { ok: false, error: body.error },
        { status: body.error === 'payload_too_large' ? 413 : 400 },
      );
    }

    stage = 'validation';
    const parsed = ContactBodySchema.safeParse(body.data);
    if (!parsed.success) {
      const errors = getContactValidationErrors(parsed.error.issues);
      console.info(
        JSON.stringify({ requestId, outcome: 'validation_error', fields: Object.keys(errors) }),
      );
      return NextResponse.json({ ok: false, error: 'validation_error', errors }, { status: 400 });
    }

    const data = parsed.data;
    sensitive = [
      data.name,
      data.email,
      data.company,
      data.message,
      data.turnstileToken,
      request.headers.get('x-vercel-forwarded-for') ?? undefined,
      request.headers.get('x-real-ip') ?? undefined,
      request.headers.get('x-forwarded-for') ?? undefined,
    ];

    // Honeypot — respond 200 without sending
    if (data.website && data.website.length > 0) {
      console.info(JSON.stringify({ requestId, outcome: 'honeypot' }));
      return NextResponse.json({ ok: true });
    }

    const elapsed = data.elapsedMs ?? Date.now() - data.startedAt;
    if (elapsed < CONTACT_MIN_SUBMIT_MS) {
      const retryAfterMs = Math.min(
        CONTACT_MIN_SUBMIT_MS,
        Math.max(1, CONTACT_MIN_SUBMIT_MS - elapsed),
      );
      console.info(JSON.stringify({ requestId, outcome: 'too_fast' }));
      return NextResponse.json(
        { ok: false, error: 'too_fast', retryAfterMs },
        { status: 429, headers: { 'Retry-After': String(Math.ceil(retryAfterMs / 1000)) } },
      );
    }

    const ip = getClientIp(request);
    sensitive.push(ip !== 'unknown' ? ip : undefined);

    stage = 'turnstile';
    const turnstileOk = await verifyTurnstile(data.turnstileToken, ip);
    if (!turnstileOk) {
      console.info(JSON.stringify({ requestId, outcome: 'turnstile_failed' }));
      return NextResponse.json({ ok: false, error: 'bot_check_failed' }, { status: 400 });
    }

    stage = 'ratelimit';
    const allowed = await checkRateLimit(ip, data.email, requestId);
    if (!allowed) {
      console.info(JSON.stringify({ requestId, outcome: 'rate_limited' }));
      return NextResponse.json(
        { ok: false, error: 'rate_limited' },
        { status: 429, headers: { 'Retry-After': '600' } },
      );
    }

    const name = sanitizeText(data.name);
    const email = sanitizeText(data.email);
    const company = data.company ? sanitizeText(data.company) : undefined;
    const message = sanitizeText(data.message);

    stage = 'resend';
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      await captureServerError({
        event: 'contact_error',
        message: 'RESEND_API_KEY is not configured',
        requestId,
        stage,
        path: '/api/contact',
      });
      return NextResponse.json({ ok: false, error: 'server_misconfigured' }, { status: 500 });
    }

    const resend = new Resend(apiKey);
    const to = process.env.CONTACT_TO_EMAIL ?? 'contact@thiagopivatto.com';
    const from =
      process.env.CONTACT_FROM_EMAIL ??
      'Thiago Pivatto Website <hello@send.thiagopivatto.com>';

    const idempotencyKey = `contact/${hash(
      data.submissionId
        ? JSON.stringify(['submission', data.submissionId])
        : JSON.stringify(['content', name, email.toLowerCase(), company ?? '', message, data.startedAt]),
    )}`;

    await withTimeout(async (signal) => {
      if (typeof resend.fetchRequest === 'function') {
        const originalFetch = resend.fetchRequest.bind(resend);
        resend.fetchRequest = ((path: string, options?: object) =>
          originalFetch(path, { ...options, signal })) as typeof resend.fetchRequest;
      }
      await resend.emails.send(
        {
          from,
          to: [to],
          replyTo: email,
          subject: `New website message from ${name}${company ? ` — ${company}` : ''}`,
          text: [`Name: ${name}`, `Email: ${email}`, company ? `Company: ${company}` : null, '', message]
            .filter(Boolean)
            .join('\n'),
          html: `
        <div style="font-family:Inter,Arial,sans-serif;background:${darkTokens.background};color:${darkTokens.text};padding:24px;border-top:4px solid ${darkTokens.accentSolid}">
          <h1 style="font-size:18px;margin:0 0 16px">New website message</h1>
          <p><strong>Name:</strong> ${name}</p>
          <p><strong>Email:</strong> ${email}</p>
          ${company ? `<p><strong>Company:</strong> ${company}</p>` : ''}
          <p style="white-space:pre-wrap;margin-top:16px;line-height:1.6">${message}</p>
        </div>
      `,
        },
        { idempotencyKey },
      );
    }, 10000, 'resend');

    console.info(JSON.stringify({ requestId, outcome: 'sent' }));
    return NextResponse.json({ ok: true });
  } catch (error) {
    await captureServerError({
      event: 'contact_error',
      error,
      requestId,
      stage,
      path: '/api/contact',
      sensitive,
    });
    const unavailable =
      error instanceof TimeoutError ||
      error instanceof ServiceUnavailableError ||
      stage === 'ratelimit';
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof TimeoutError ? 'timeout' : unavailable ? 'service_unavailable' : 'server_error',
      },
      { status: error instanceof TimeoutError ? 504 : unavailable ? 503 : 500 },
    );
  }
}
