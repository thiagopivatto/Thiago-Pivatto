import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/server', async (importOriginal) => {
  const actual = await importOriginal<typeof import('next/server')>();
  return {
    ...actual,
    after: () => {
      throw new Error('Outside request scope');
    },
  };
});

let fetchMock: ReturnType<typeof vi.fn>;
let logs: string[];

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('MONITORING_ENDPOINT', '');
  vi.stubEnv('MONITORING_TOKEN', '');
  vi.stubEnv('SENTRY_DSN', '');
  vi.stubEnv('RESEND_API_KEY', 'private-resend-secret');
  fetchMock = vi.fn(async () => new Response(null, { status: 200 }));
  vi.stubGlobal('fetch', fetchMock);
  logs = [];
  for (const method of ['info', 'warn', 'error'] as const) {
    vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
      logs.push(args.map(String).join(' '));
    });
  }
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function browserRequest(body: unknown, headers: Record<string, string> = {}) {
  return new Request('http://localhost/api/monitoring', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

describe('monitoring', () => {
  it('logs server errors locally without requiring external services', async () => {
    const { onRequestError } = await import('../../src/instrumentation');
    await onRequestError(
      new Error('Failed for person@example.com private-resend-secret'),
      { path: '/en?email=person@example.com', method: 'GET', headers: { cookie: 'private-cookie' } },
      { routerKind: 'App Router', routePath: '/[locale]', routeType: 'render', revalidateReason: undefined },
    );
    expect(logs).toHaveLength(1);
    expect(JSON.parse(logs[0])).toMatchObject({
      type: 'monitoring',
      source: 'server',
      event: 'server_request_error',
      path: '/[locale]',
    });
    expect(logs[0]).not.toContain('person@example.com');
    expect(logs[0]).not.toContain('private-resend-secret');
    expect(logs[0]).not.toContain('private-cookie');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('forwards sanitized events to a configured endpoint and Sentry', async () => {
    vi.stubEnv('MONITORING_ENDPOINT', 'https://monitor.example.com/events');
    vi.stubEnv('MONITORING_TOKEN', 'monitor-token');
    vi.stubEnv('SENTRY_DSN', 'https://publickey@sentry.example.com/123');
    const { captureServerError } = await import('../../src/lib/monitoring.server');
    await captureServerError({ event: 'test_error', error: new Error('Failure person@example.com') });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [endpoint, options] = fetchMock.mock.calls[0];
    expect(endpoint).toBe('https://monitor.example.com/events');
    expect(options.headers.Authorization).toBe('Bearer monitor-token');
    expect(options.body).not.toContain('person@example.com');

    expect(fetchMock.mock.calls[1][0]).toBe('https://sentry.example.com/api/123/envelope/');
    const envelope = String(fetchMock.mock.calls[1][1].body).trim().split('\n');
    expect(envelope).toHaveLength(3);
    expect(JSON.parse(envelope[2]).exception.values[0].value).toContain('Failure');
  });

  it('does not throw when forwarding fails', async () => {
    vi.stubEnv('MONITORING_ENDPOINT', 'https://monitor.example.com/events');
    fetchMock.mockRejectedValue(new Error('offline'));
    const { captureServerError } = await import('../../src/lib/monitoring.server');
    await expect(captureServerError({ event: 'test_error', error: new Error('boom') })).resolves.toBeUndefined();
    expect(logs.join('\n')).toContain('monitoring_forward_failed');
  });

  it('accepts and redacts browser reports', async () => {
    const { POST } = await import('../../src/app/api/monitoring/route');
    const response = await POST(
      browserRequest({
        event: 'browser_error',
        message: 'Browser failed for person@example.com',
        path: '/pt-br?token=abc',
      }),
    );
    expect(response.status).toBe(204);
    expect(JSON.parse(logs[0])).toMatchObject({ source: 'browser', path: '/pt-br' });
    expect(logs[0]).not.toContain('person@example.com');
  });

  it('rejects invalid, oversized, and cross-origin browser reports', async () => {
    const { POST } = await import('../../src/app/api/monitoring/route');
    expect((await POST(browserRequest({ event: 'unknown' }))).status).toBe(400);
    expect((await POST(browserRequest({ event: 'browser_error', message: 'x'.repeat(20000) }))).status).toBe(413);
    expect(
      (await POST(browserRequest({ event: 'browser_error' }, { origin: 'https://evil.example' }))).status,
    ).toBe(403);
    expect(logs).toHaveLength(0);
  });

  it('limits browser reporting floods', async () => {
    vi.stubEnv('VERCEL', '1');
    const { POST } = await import('../../src/app/api/monitoring/route');
    for (let i = 0; i < 20; i++) {
      expect(
        (await POST(browserRequest({ event: 'browser_error' }, { 'x-vercel-forwarded-for': '203.0.113.1' }))).status,
      ).toBe(204);
    }
    expect(
      (await POST(browserRequest({ event: 'browser_error' }, { 'x-vercel-forwarded-for': '203.0.113.1' }))).status,
    ).toBe(429);
  });

  it('captures browser errors and unhandled rejections', async () => {
    const target = new EventTarget();
    const win = Object.assign(target, { location: { pathname: '/es' } });
    vi.stubGlobal('window', win);
    await import('../../src/instrumentation-client');

    const errorEvent = Object.assign(new Event('error'), { error: new Error('Client crash'), message: 'Client crash' });
    target.dispatchEvent(errorEvent);
    const rejection = Object.assign(new Event('unhandledrejection'), { reason: new Error('Rejected promise') });
    target.dispatchEvent(rejection);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
      event: 'browser_error',
      message: 'Client crash',
      path: '/es',
    });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toMatchObject({
      event: 'unhandled_rejection',
      message: 'Rejected promise',
    });
  });
});

describe('shared contact validation translations', () => {
  it('provides all contact validation and submission messages in each locale', async () => {
    const en = (await import('../../content/i18n/en.json')).default;
    const pt = (await import('../../content/i18n/pt-br.json')).default;
    const es = (await import('../../content/i18n/es.json')).default;
    for (const messages of [en, pt, es]) {
      for (const key of ['name', 'email', 'company', 'message', 'form'] as const) {
        expect(messages.contact.validation[key]).toBeTruthy();
      }
      for (const key of ['too_fast', 'rate_limited', 'bot_check_failed', 'payload_too_large', 'validation_error'] as const) {
        expect(messages.contact.submissionErrors[key]).toBeTruthy();
      }
    }
  });
});
