export type MonitoringLevel = 'info' | 'warn' | 'error';

export type MonitoringEvent = {
  eventId: string;
  timestamp: string;
  level: MonitoringLevel;
  source: 'server' | 'browser';
  event: string;
  message?: string;
  errorName?: string;
  stack?: string;
  requestId?: string;
  digest?: string;
  path?: string;
  stage?: string;
  fields?: string[];
};

export function sanitizePath(value: string | undefined): string | undefined {
  if (!value) return undefined;
  try {
    return new URL(value, 'http://localhost').pathname.slice(0, 200);
  } catch {
    return undefined;
  }
}

export function redact(value: string, sensitive: Array<string | undefined> = []): string {
  let result = value;
  const values = [...sensitive];
  if (typeof process !== 'undefined' && typeof window === 'undefined') {
    for (const [key, envValue] of Object.entries(process.env)) {
      if (/SECRET|TOKEN|PASSWORD|PASSWD|KEY|DSN|CREDENTIAL|AUTH|EMAIL|UPSTASH|MONITORING_ENDPOINT/i.test(key)) {
        values.push(envValue);
      }
    }
  }
  const unique = Array.from(new Set(values.filter((v): v is string => typeof v === 'string' && v.length >= 2)));
  unique.sort((a, b) => b.length - a.length);
  for (const item of unique) {
    result = result.split(item).join('[redacted]');
    const lower = item.toLowerCase();
    if (lower !== item) result = result.split(lower).join('[redacted]');
  }

  return result
    .replace(/\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, '[redacted]')
    .replace(/[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted-email]')
    .replace(/\b(?:https?|wss?):\/\/[^\s"'<>]+/gi, (match) => {
      try {
        const url = new URL(match);
        return `${url.protocol}//${url.host}${url.pathname}`;
      } catch {
        return '[redacted-url]';
      }
    })
    .replace(
      /\b(authorization|cookie|set-cookie|password|secret|token|api[_-]?key|access[_-]?token)\b\s*[:=]\s*(?:"[^"]*"|'[^']*'|[^\s,;]+)/gi,
      '$1=[redacted]',
    )
    .replace(/\bre_[A-Za-z0-9_-]{8,}\b/g, '[redacted]')
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '[redacted-ip]')
    .replace(/\b(?:[A-Fa-f0-9]{1,4}:){2,7}[A-Fa-f0-9]{0,4}\b/g, '[redacted-ip]')
    .replace(/\b[A-Za-z0-9_-]{32,}\b/g, '[redacted]')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .slice(0, 2000);
}

function eventId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '');
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function createMonitoringEvent(options: {
  level?: MonitoringLevel;
  source: 'server' | 'browser';
  event: string;
  error?: unknown;
  message?: string;
  requestId?: string;
  path?: string;
  stage?: string;
  fields?: string[];
  sensitive?: Array<string | undefined>;
}): MonitoringEvent {
  const sensitive = options.sensitive ?? [];
  const result: MonitoringEvent = {
    eventId: eventId(),
    timestamp: new Date().toISOString(),
    level: options.level ?? 'error',
    source: options.source,
    event: options.event,
  };
  try {
    const error = options.error;
    if (error !== undefined) {
      if (error instanceof Error || (typeof error === 'object' && error !== null)) {
        const e = error as { name?: unknown; message?: unknown; stack?: unknown; digest?: unknown; code?: unknown };
        result.errorName = redact(typeof e.name === 'string' ? e.name : 'Error', sensitive).slice(0, 80);
        if (typeof e.message === 'string') result.message = redact(e.message, sensitive).slice(0, 500);
        // Only retain stack frames; the first stack line repeats the error message.
        if (typeof e.stack === 'string') {
          const frames = e.stack
            .split('\n')
            .filter((line) => /^\s*at\s/.test(line))
            .slice(0, 8)
            .map((line) => redact(line.trim(), sensitive));
          if (frames.length) result.stack = frames.join('\n').slice(0, 2000);
        }
        if (typeof e.digest === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(e.digest)) {
          result.digest = e.digest;
        }
      } else if (typeof error === 'string') {
        result.message = redact(error, sensitive).slice(0, 500);
      } else {
        result.errorName = 'UnknownError';
      }
    }
    if (options.message) result.message = redact(options.message, sensitive).slice(0, 500);
    if (options.requestId) result.requestId = options.requestId;
    if (options.path) {
      const path = sanitizePath(options.path);
      if (path) result.path = redact(path, sensitive);
    }
    if (options.stage) result.stage = options.stage;
    if (options.fields) result.fields = options.fields;
  } catch {
    result.message = 'Unable to serialize error';
  }
  return result;
}
