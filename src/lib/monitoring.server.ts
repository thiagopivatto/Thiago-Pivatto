import { after } from 'next/server';
import { createMonitoringEvent, redact, sanitizePath, type MonitoringEvent } from './monitoring';

function sentryTarget(dsn: string): { url: string; headers: Record<string, string> } | null {
  try {
    const parsed = new URL(dsn);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const segments = parsed.pathname.split('/').filter(Boolean);
    const projectId = segments.pop();
    if (!projectId || !parsed.username) return null;
    const prefix = segments.length ? `/${segments.join('/')}` : '';
    return {
      url: `${parsed.protocol}//${parsed.host}${prefix}/api/${encodeURIComponent(projectId)}/envelope/`,
      headers: {
        'Content-Type': 'application/x-sentry-envelope',
        'X-Sentry-Auth': `Sentry sentry_version=7, sentry_key=${decodeURIComponent(parsed.username)}, sentry_client=portfolio-monitoring/1.0`,
      },
    };
  } catch {
    return null;
  }
}

async function post(url: string, headers: Record<string, string>, body: string): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers,
      body,
      signal: controller.signal,
      redirect: 'error',
      cache: 'no-store',
    });
    if (!response.ok) {
      console.warn(JSON.stringify({ level: 'warn', event: 'monitoring_forward_failed', status: response.status }));
    }
  } catch {
    console.warn(JSON.stringify({ level: 'warn', event: 'monitoring_forward_failed' }));
  } finally {
    clearTimeout(timer);
  }
}

export async function forwardMonitoringEvent(event: MonitoringEvent): Promise<void> {
  const tasks: Promise<void>[] = [];
  try {
    const endpoint = process.env.MONITORING_ENDPOINT;
    if (endpoint) {
      const url = new URL(endpoint);
      if (url.protocol === 'https:' || url.protocol === 'http:') {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (process.env.MONITORING_TOKEN) headers.Authorization = `Bearer ${process.env.MONITORING_TOKEN}`;
        tasks.push(post(url.toString(), headers, JSON.stringify(event)));
      }
    }
  } catch {
    console.warn(JSON.stringify({ level: 'warn', event: 'monitoring_invalid_endpoint' }));
  }

  const dsn = process.env.SENTRY_DSN;
  if (dsn) {
    const target = sentryTarget(dsn);
    if (target) {
      const payload = {
        event_id: event.eventId,
        timestamp: Date.parse(event.timestamp) / 1000,
        platform: 'javascript',
        level: event.level === 'warn' ? 'warning' : event.level,
        environment: process.env.VERCEL_ENV || process.env.NODE_ENV,
        exception: {
          values: [
            {
              type: event.errorName || event.event,
              value: event.message || event.event,
            },
          ],
        },
        tags: { source: event.source, event: event.event },
        extra: {
          requestId: event.requestId,
          digest: event.digest,
          path: event.path,
          stage: event.stage,
          stack: event.stack,
          fields: event.fields,
        },
      };
      const body = [
        JSON.stringify({ event_id: event.eventId, sent_at: new Date().toISOString() }),
        JSON.stringify({ type: 'event' }),
        JSON.stringify(payload),
      ].join('\n');
      tasks.push(post(target.url, target.headers, body + '\n'));
    } else {
      console.warn(JSON.stringify({ level: 'warn', event: 'monitoring_invalid_sentry_dsn' }));
    }
  }
  await Promise.allSettled(tasks);
}

export function sanitizeBrowserEvent(input: {
  event: string;
  message?: string;
  errorName?: string;
  stack?: string;
  digest?: string;
  path?: string;
}): MonitoringEvent {
  const event = createMonitoringEvent({ source: 'browser', event: input.event });
  if (input.message) event.message = redact(input.message).slice(0, 500);
  if (input.errorName) event.errorName = redact(input.errorName).slice(0, 80);
  if (input.stack) event.stack = redact(input.stack).slice(0, 2000);
  if (input.digest && /^[A-Za-z0-9_-]{1,100}$/.test(input.digest)) event.digest = input.digest;
  if (input.path) {
    const path = sanitizePath(input.path);
    if (path) event.path = redact(path);
  }
  return event;
}

export function logMonitoringEvent(event: MonitoringEvent): void {
  const line = JSON.stringify({ type: 'monitoring', ...event });
  if (event.level === 'error') console.error(line);
  else if (event.level === 'warn') console.warn(line);
  else console.info(line);
}

export async function recordMonitoringEvent(
  event: MonitoringEvent,
  options: { wait?: boolean } = {},
): Promise<void> {
  try {
    logMonitoringEvent(event);
    if (event.level !== 'error') return;
    if (!process.env.MONITORING_ENDPOINT && !process.env.SENTRY_DSN) return;
    if (options.wait) {
      await forwardMonitoringEvent(event);
      return;
    }
    try {
      after(() => forwardMonitoringEvent(event));
    } catch {
      await forwardMonitoringEvent(event);
    }
  } catch {
    // Monitoring must never interrupt the application.
  }
}

export function captureServerError(
  options: Omit<Parameters<typeof createMonitoringEvent>[0], 'source'>,
  delivery?: { wait?: boolean },
): Promise<void> {
  return recordMonitoringEvent(createMonitoringEvent({ ...options, source: 'server' }), delivery);
}
