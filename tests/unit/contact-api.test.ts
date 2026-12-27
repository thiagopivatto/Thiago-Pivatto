import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  send: vi.fn(),
  limit: vi.fn(),
  redis: vi.fn(),
  ratelimit: vi.fn(),
  resend: vi.fn(),
}));

vi.mock('resend', () => ({
  Resend: class {
    emails = { send: mocks.send };
    constructor(key: string) {
      mocks.resend(key);
    }
  },
}));

vi.mock('@upstash/redis', () => ({
  Redis: class {
    constructor(config: unknown) {
      mocks.redis(config);
    }
  },
}));

vi.mock('@upstash/ratelimit', () => ({
  Ratelimit: class {
    static slidingWindow(count: number, window: string) {
      return { count, window };
    }
    constructor(config: unknown) {
      mocks.ratelimit(config);
    }
    limit(key: string) {
      return mocks.limit(key);
    }
  },
}));

vi.mock('next/server', async (importOriginal) => {
  const actual = await importOriginal<typeof import('next/server')>();
  return { ...actual, after: vi.fn() };
});

let POST: typeof import('../../src/app/api/contact/route').POST;
let fetchMock: ReturnType<typeof vi.fn>;
let logs: string[];

const submissionId = '123e4567-e89b-42d3-a456-426614174000';

function payload(overrides: Record<string, unknown> = {}) {
  return {
    name: 'Alice Example',
    email: 'alice@example.com',
    company: 'Example Company',
    message: 'Hello, I would like to discuss a project with you.',
    website: '',
    startedAt: Date.now() - 10000,
    submissionId,
    turnstileToken: 'valid-turnstile-token',
    ...overrides,
  };
}

function request(body: unknown = payload(), headers: Record<string, string> = {}) {
  return new Request('http://localhost/api/contact', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-vercel-forwarded-for': '203.0.113.10',
      ...headers,
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

function enableUpstash() {
  vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://redis.example.com');
  vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'redis-secret-token');
}

beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  for (const key of [
    'UPSTASH_REDIS_REST_URL',
    'UPSTASH_REDIS_REST_TOKEN',
    'MONITORING_ENDPOINT',
    'MONITORING_TOKEN',
    'SENTRY_DSN',
    'VERCEL_ENV',
    'CONTACT_TO_EMAIL',
    'CONTACT_FROM_EMAIL',
  ]) {
    vi.stubEnv(key, '');
  }
  vi.stubEnv('NODE_ENV', 'test');
  vi.stubEnv('VERCEL', '1');
  vi.stubEnv('RESEND_API_KEY', 're_test_secret_key');
  vi.stubEnv('TURNSTILE_SECRET_KEY', 'turnstile-secret');

  mocks.send.mockReset().mockResolvedValue({ data: { id: 'email-id' }, error: null });
  mocks.limit.mockReset().mockResolvedValue({ success: true });
  fetchMock = vi.fn(async (url: string | URL | Request) => {
    if (String(url) === 'https://challenges.cloudflare.com/turnstile/v0/siteverify') {
      return new Response(JSON.stringify({ success: true }), { status: 200 });
    }
    throw new Error('Unexpected network request');
  });
  vi.stubGlobal('fetch', fetchMock);
  logs = [];
  for (const method of ['info', 'warn', 'error', 'log'] as const) {
    vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
      logs.push(args.map(String).join(' '));
    });
  }
  ({ POST } = await import('../../src/app/api/contact/route'));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('POST /api/contact', () => {
  it('sends a valid message with an idempotency key', async () => {
    enableUpstash();
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(mocks.send).toHaveBeenCalledTimes(1);
    expect(mocks.send.mock.calls[0][0]).toMatchObject({
      replyTo: 'alice@example.com',
      subject: 'New website message from Alice Example — Example Company',
    });
    expect(mocks.send.mock.calls[0][1].idempotencyKey).toMatch(/^contact\/[a-f0-9]{64}$/);
    expect(mocks.limit).toHaveBeenCalledTimes(4);
    expect(fetchMock.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
    expect(mocks.redis.mock.calls[0][0]).toMatchObject({ retry: false });
    expect(mocks.ratelimit.mock.calls[0][0]).toMatchObject({ timeout: 0 });
  });

  it('reuses idempotency keys for retries and changes them for new submissions', async () => {
    await POST(request());
    await POST(request());
    await POST(request({ ...payload(), submissionId: '223e4567-e89b-42d3-a456-426614174000' }));
    const keys = mocks.send.mock.calls.map((call) => call[1].idempotencyKey);
    expect(keys[0]).toBe(keys[1]);
    expect(keys[2]).not.toBe(keys[0]);

    const legacy = payload({ submissionId: undefined });
    await POST(request(legacy));
    await POST(request(legacy));
    expect(mocks.send.mock.calls[3][1].idempotencyKey).toBe(mocks.send.mock.calls[4][1].idempotencyKey);
  });

  it('logs Resend exceptions without personal data or secrets', async () => {
    mocks.send.mockRejectedValue(
      new Error(
        'Delivery failed for Alice Example alice@example.com: re_test_secret_key. Hello, I would like to discuss a project with you.',
      ),
    );
    const response = await POST(request());
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ ok: false, error: 'server_error' });
    const output = logs.join('\n');
    expect(output).toContain('Delivery failed');
    expect(output).toContain('"stage":"resend"');
    for (const secret of [
      'Alice Example',
      'alice@example.com',
      're_test_secret_key',
      'Hello, I would like to discuss a project with you.',
    ]) {
      expect(output).not.toContain(secret);
    }
  });

  it('returns 500 when Resend is not configured', async () => {
    vi.stubEnv('RESEND_API_KEY', '');
    const response = await POST(request());
    expect(response.status).toBe(500);
    expect((await response.json()).error).toBe('server_misconfigured');
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it('rejects invalid data and returns field validation codes', async () => {
    const response = await POST(request(payload({ name: 'A', email: 'invalid', message: 'short' })));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      ok: false,
      error: 'validation_error',
      errors: { name: 'name', email: 'email', message: 'message' },
    });
    expect(mocks.send).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects malformed JSON', async () => {
    const response = await POST(request('{bad json'));
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe('invalid_json');
  });

  it('rejects oversized bodies declared by Content-Length', async () => {
    const response = await POST(request(payload(), { 'content-length': '20000' }));
    expect(response.status).toBe(413);
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it('rejects oversized streamed bodies without relying on Content-Length', async () => {
    const response = await POST(request(payload({ message: 'é'.repeat(9000) })));
    expect(response.status).toBe(413);
    expect((await response.json()).error).toBe('payload_too_large');
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it('rejects invalid Turnstile tokens', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ success: false }), { status: 200 }));
    const response = await POST(request());
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe('bot_check_failed');
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it('rejects missing Turnstile tokens', async () => {
    const response = await POST(request(payload({ turnstileToken: '' })));
    expect(response.status).toBe(400);
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it('allows local development without Turnstile or Upstash', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('TURNSTILE_SECRET_KEY', '');
    vi.stubEnv('VERCEL', '');
    for (let i = 0; i < 5; i++) {
      expect((await POST(request(payload({ turnstileToken: undefined })))).status).toBe(200);
    }
    expect(mocks.send).toHaveBeenCalledTimes(5);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('requires Turnstile configuration in production', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('TURNSTILE_SECRET_KEY', '');
    const response = await POST(request());
    expect(response.status).toBe(400);
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it('returns 429 when Upstash limits the request', async () => {
    enableUpstash();
    mocks.limit.mockResolvedValue({ success: false });
    const response = await POST(request());
    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('600');
    expect((await response.json()).error).toBe('rate_limited');
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it('uses an in-memory rate limit in production without Upstash', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    fetchMock.mockImplementation(async () => new Response(JSON.stringify({ success: true })));
    for (let i = 0; i < 3; i++) {
      expect((await POST(request())).status).toBe(200);
    }
    const blocked = await POST(request());
    expect(blocked.status).toBe(429);
    expect(mocks.send).toHaveBeenCalledTimes(3);

    const other = await POST(
      request(payload({ email: 'other@example.com' }), { 'x-vercel-forwarded-for': '203.0.113.20' }),
    );
    expect(other.status).toBe(200);

    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 11 * 60 * 1000);
    expect((await POST(request())).status).toBe(200);
  });

  it('enforces the daily fallback limit', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    fetchMock.mockImplementation(async () => new Response(JSON.stringify({ success: true })));
    vi.useFakeTimers({ toFake: ['Date'] });
    const start = Date.now();
    for (let i = 0; i < 10; i++) {
      vi.setSystemTime(start + i * 11 * 60 * 1000);
      expect((await POST(request())).status).toBe(200);
    }
    vi.setSystemTime(start + 10 * 11 * 60 * 1000);
    expect((await POST(request())).status).toBe(429);
  });

  it('fails closed when Upstash is unavailable', async () => {
    enableUpstash();
    mocks.limit.mockRejectedValue(new Error('Redis unavailable'));
    const response = await POST(request());
    expect(response.status).toBe(503);
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it('prioritizes Vercel IP headers and ignores Cloudflare headers', async () => {
    enableUpstash();
    await POST(
      request(payload(), {
        'cf-connecting-ip': '198.51.100.1',
        'x-vercel-forwarded-for': '203.0.113.10',
        'x-real-ip': '203.0.113.11',
        'x-forwarded-for': '203.0.113.12',
      }),
    );
    expect(mocks.limit).toHaveBeenCalledWith('ip:203.0.113.10');
    expect(mocks.limit).not.toHaveBeenCalledWith('ip:198.51.100.1');
    const body = fetchMock.mock.calls[0][1].body as URLSearchParams;
    expect(body.get('remoteip')).toBe('203.0.113.10');
  });

  it('falls back to x-real-ip and then x-forwarded-for on Vercel', async () => {
    enableUpstash();
    const first = request(payload(), { 'x-real-ip': '2001:db8::1' });
    first.headers.delete('x-vercel-forwarded-for');
    await POST(first);
    expect(mocks.limit).toHaveBeenCalledWith('ip:2001:db8::1');

    mocks.limit.mockClear();
    const second = request(payload(), { 'x-forwarded-for': '203.0.113.12' });
    second.headers.delete('x-vercel-forwarded-for');
    await POST(second);
    expect(mocks.limit).toHaveBeenCalledWith('ip:203.0.113.12');
  });

  it('does not trust forwarded headers in production outside Vercel', async () => {
    enableUpstash();
    vi.stubEnv('VERCEL', '');
    vi.stubEnv('NODE_ENV', 'production');
    await POST(request(payload(), { 'cf-connecting-ip': '198.51.100.1' }));
    expect(mocks.limit).toHaveBeenCalledWith('ip:unknown');
  });

  it('returns an explicit error for submissions that are too fast', async () => {
    const response = await POST(request(payload({ startedAt: Date.now() })));
    expect(response.status).toBe(429);
    const data = await response.json();
    expect(data).toMatchObject({ ok: false, error: 'too_fast' });
    expect(data.retryAfterMs).toBeGreaterThan(0);
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it('accepts submissions based on elapsed time when the client clock differs', async () => {
    const response = await POST(request(payload({ startedAt: Date.now() + 60000, elapsedMs: 5000 })));
    expect(response.status).toBe(200);
    expect(mocks.send).toHaveBeenCalledTimes(1);
  });

  it('silently ignores honeypot submissions', async () => {
    const response = await POST(request(payload({ website: 'https://spam.example' })));
    expect(response.status).toBe(200);
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it.each(['turnstile', 'ratelimit', 'resend'] as const)('times out when %s hangs', async (stage) => {
    vi.useFakeTimers();
    enableUpstash();
    let signal: AbortSignal | undefined;
    const never = () => new Promise<never>(() => undefined);

    if (stage === 'turnstile') {
      fetchMock.mockImplementation((_url: unknown, init: RequestInit) => {
        signal = init.signal ?? undefined;
        return never();
      });
    } else if (stage === 'ratelimit') {
      mocks.limit.mockImplementation(never);
    } else {
      mocks.send.mockImplementation(never);
    }

    const pending = POST(request());
    await vi.waitFor(() => {
      if (stage === 'turnstile') expect(fetchMock).toHaveBeenCalled();
      if (stage === 'ratelimit') expect(mocks.limit).toHaveBeenCalled();
      if (stage === 'resend') expect(mocks.send).toHaveBeenCalled();
    });
    await vi.advanceTimersByTimeAsync(stage === 'resend' ? 10000 : 5000);
    const response = await pending;
    expect(response.status).toBe(504);
    expect((await response.json()).error).toBe('timeout');
    if (stage === 'turnstile') expect(signal?.aborted).toBe(true);
    if (stage === 'ratelimit') expect(mocks.redis.mock.calls[0][0].signal.aborted).toBe(true);
    if (stage !== 'resend') expect(mocks.send).not.toHaveBeenCalled();
  });
});
