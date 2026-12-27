import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/server', async (importOriginal) => {
  const actual = await importOriginal<typeof import('next/server')>();
  return { ...actual, after: vi.fn() };
});

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('NODE_ENV', 'test');
  vi.stubEnv('RESEND_API_KEY', 're_test_key');
  vi.stubEnv('TURNSTILE_SECRET_KEY', '');
  vi.stubEnv('UPSTASH_REDIS_REST_URL', '');
  vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', '');
  vi.stubEnv('MONITORING_ENDPOINT', '');
  vi.stubEnv('SENTRY_DSN', '');
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function request() {
  return new Request('http://localhost/api/contact', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Test User',
      email: 'test@example.com',
      message: 'This is a test message for the contact form.',
      startedAt: Date.now() - 5000,
      submissionId: '123e4567-e89b-42d3-a456-426614174000',
    }),
  });
}

describe('contact API with installed SDKs and mocked network', () => {
  it('sends the idempotency header through the Resend SDK', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ id: 'mock-id' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const { POST } = await import('../../src/app/api/contact/route');
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const calls = fetchMock.mock.calls as unknown as Array<[unknown, RequestInit]>;
    const init = calls[0][1];
    expect(new Headers(init.headers).get('Idempotency-Key')).toMatch(/^contact\//);
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it('aborts the underlying Resend request after a timeout', async () => {
    vi.useFakeTimers();
    let signal: AbortSignal | undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: unknown, init: RequestInit) => {
        signal = init.signal ?? undefined;
        return new Promise((_resolve, reject) => {
          signal?.addEventListener('abort', () => reject(new Error('aborted')));
        });
      }),
    );
    const { POST } = await import('../../src/app/api/contact/route');
    const pending = POST(request());
    await vi.waitFor(() => expect(signal).toBeDefined());
    await vi.advanceTimersByTimeAsync(10000);
    expect((await pending).status).toBe(504);
    expect(signal?.aborted).toBe(true);
  });

  it('aborts Upstash requests and fails closed after a timeout', async () => {
    vi.useFakeTimers();
    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://redis.example.com');
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'test-token');
    const signals: AbortSignal[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: unknown, init: RequestInit) => {
        if (init?.signal) signals.push(init.signal);
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        });
      }),
    );
    const { POST } = await import('../../src/app/api/contact/route');
    const pending = POST(request());
    await vi.waitFor(() => expect(signals.length).toBeGreaterThan(0));
    await vi.advanceTimersByTimeAsync(5000);
    expect((await pending).status).toBe(504);
    expect(signals.every((signal) => signal.aborted)).toBe(true);
  });
});
