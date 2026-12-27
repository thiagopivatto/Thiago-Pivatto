import { createMonitoringEvent } from './monitoring';

type BrowserEventName = 'browser_error' | 'unhandled_rejection' | 'react_error' | 'global_error';

const reported = new WeakSet<object>();
const recent = new Map<string, number>();
let sentCount = 0;
let windowStart = Date.now();

export function reportBrowserError(error: unknown, eventName: BrowserEventName = 'browser_error'): void {
  try {
    if (typeof window === 'undefined') return;
    if (typeof error === 'object' && error !== null) {
      if (reported.has(error)) return;
      reported.add(error);
    }

    const now = Date.now();
    if (now - windowStart > 60_000) {
      windowStart = now;
      sentCount = 0;
      recent.clear();
    }
    if (sentCount >= 10) return;

    const event = createMonitoringEvent({
      source: 'browser',
      event: eventName,
      error,
      path: window.location.pathname,
    });
    const fingerprint = `${event.errorName ?? ''}:${event.message ?? ''}:${event.digest ?? ''}`;
    const previous = recent.get(fingerprint);
    if (previous !== undefined && now - previous < 10_000) return;
    recent.set(fingerprint, now);
    sentCount += 1;

    const payload = {
      event: eventName,
      message: event.message,
      errorName: event.errorName,
      stack: event.stack,
      digest: event.digest,
      path: event.path,
    };
    console.error(JSON.stringify({ type: 'monitoring', ...event }));
    void fetch('/api/monitoring', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
      credentials: 'same-origin',
    }).catch(() => undefined);
  } catch {
    // Ignore monitoring failures to avoid recursive errors.
  }
}
