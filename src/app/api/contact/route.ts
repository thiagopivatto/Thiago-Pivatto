import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import { ContactBodySchema, sanitizeText } from '@/lib/contact.schema';

export const runtime = 'nodejs';

function getClientIp(request: Request): string {
  return (
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown'
  );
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
    remoteip: ip,
  });
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body,
  });
  const data = (await res.json()) as { success?: boolean };
  return Boolean(data.success);
}

function getRateLimiter() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  const redis = new Redis({ url, token });
  return {
    short: new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(3, '10 m'), prefix: 'contact:short' }),
    day: new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(10, '1 d'), prefix: 'contact:day' }),
  };
}

export async function POST(request: Request) {
  const requestId = crypto.randomUUID();
  try {
    const json = await request.json();
    const parsed = ContactBodySchema.safeParse(json);
    if (!parsed.success) {
      console.info(JSON.stringify({ requestId, outcome: 'validation_error' }));
      return NextResponse.json({ ok: false, error: 'validation_error' }, { status: 400 });
    }

    const data = parsed.data;

    // Honeypot / timing — respond 200 without sending
    if (data.website && data.website.length > 0) {
      console.info(JSON.stringify({ requestId, outcome: 'honeypot' }));
      return NextResponse.json({ ok: true });
    }
    if (Date.now() - data.startedAt < 3000) {
      console.info(JSON.stringify({ requestId, outcome: 'too_fast' }));
      return NextResponse.json({ ok: true });
    }

    const ip = getClientIp(request);
    const turnstileOk = await verifyTurnstile(data.turnstileToken, ip);
    if (!turnstileOk) {
      console.info(JSON.stringify({ requestId, outcome: 'turnstile_failed' }));
      return NextResponse.json({ ok: false, error: 'bot_check_failed' }, { status: 400 });
    }

    const limiter = getRateLimiter();
    if (limiter) {
      const shortIp = await limiter.short.limit(`ip:${ip}`);
      const shortEmail = await limiter.short.limit(`email:${data.email.toLowerCase()}`);
      const dayIp = await limiter.day.limit(`ip:${ip}`);
      const dayEmail = await limiter.day.limit(`email:${data.email.toLowerCase()}`);
      if (![shortIp, shortEmail, dayIp, dayEmail].every((r) => r.success)) {
        console.info(JSON.stringify({ requestId, outcome: 'rate_limited' }));
        return NextResponse.json(
          { ok: false, error: 'rate_limited' },
          { status: 429, headers: { 'Retry-After': '600' } },
        );
      }
    }

    const name = sanitizeText(data.name);
    const email = sanitizeText(data.email);
    const company = data.company ? sanitizeText(data.company) : undefined;
    const message = sanitizeText(data.message);

    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      console.info(JSON.stringify({ requestId, outcome: 'missing_resend' }));
      return NextResponse.json({ ok: false, error: 'server_misconfigured' }, { status: 500 });
    }

    const resend = new Resend(apiKey);
    const to = process.env.CONTACT_TO_EMAIL ?? 'contact@thiagopivatto.com';
    const from =
      process.env.CONTACT_FROM_EMAIL ??
      'Thiago Pivatto Website <hello@send.thiagopivatto.com>';

    await resend.emails.send({
      from,
      to: [to],
      replyTo: email,
      subject: `New website message from ${name}${company ? ` — ${company}` : ''}`,
      text: [`Name: ${name}`, `Email: ${email}`, company ? `Company: ${company}` : null, '', message]
        .filter(Boolean)
        .join('\n'),
      html: `
        <div style="font-family:Inter,Arial,sans-serif;background:#120d0c;color:#f4ece6;padding:24px">
          <h1 style="font-size:18px;margin:0 0 16px">New website message</h1>
          <p><strong>Name:</strong> ${name}</p>
          <p><strong>Email:</strong> ${email}</p>
          ${company ? `<p><strong>Company:</strong> ${company}</p>` : ''}
          <p style="white-space:pre-wrap;margin-top:16px;line-height:1.6">${message}</p>
        </div>
      `,
    });

    console.info(JSON.stringify({ requestId, outcome: 'sent' }));
    return NextResponse.json({ ok: true });
  } catch {
    console.info(JSON.stringify({ requestId, outcome: 'error' }));
    return NextResponse.json({ ok: false, error: 'server_error' }, { status: 500 });
  }
}
