'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  CONTACT_MIN_SUBMIT_MS,
  ContactBodySchema,
  contactValidationKeys,
  getContactValidationErrors,
  type ContactValidationKey,
} from '@/lib/contact.schema';

type SubmissionErrorKey =
  | 'too_fast'
  | 'rate_limited'
  | 'bot_check_failed'
  | 'payload_too_large'
  | 'validation_error';

type Labels = {
  validation: Record<ContactValidationKey, string>;
  submissionErrors: Record<SubmissionErrorKey, string>;
  name: string;
  email: string;
  company: string;
  companyOptional: string;
  message: string;
  send: string;
  sending: string;
  success: string;
  error: string;
  charCount: string;
  errorsSummary: string;
};

function createSubmissionId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function track(name: string) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (window as any).va?.('event', { name });
  } catch {
    // Analytics should not affect form submission.
  }
}

export function ContactForm({
  labels,
  turnstileSiteKey,
}: {
  labels: Labels;
  turnstileSiteKey?: string;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [startedAt] = useState(() => Date.now());
  const mountedAt = useRef<number | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');
  const [submitError, setSubmitError] = useState<SubmissionErrorKey | null>(null);
  const [draftLoaded, setDraftLoaded] = useState(false);
  const submitting = useRef(false);
  const submission = useRef<{ content: string; id: string } | null>(null);
  const turnstileWidget = useRef<string | undefined>(undefined);
  const [turnstileToken, setTurnstileToken] = useState('');
  const latestTurnstileToken = useRef('');

  useEffect(() => {
    latestTurnstileToken.current = turnstileToken;
  }, [turnstileToken]);
  const summaryRef = useRef<HTMLDivElement>(null);
  const successRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [turnstileReady, setTurnstileReady] = useState(false);

  useEffect(() => {
    if (mountedAt.current === null) mountedAt.current = performance.now();
    try {
      const raw = window.sessionStorage.getItem('contact-draft');
      if (!raw) return;
      const draft: unknown = JSON.parse(raw);
      if (!draft || typeof draft !== 'object' || Array.isArray(draft)) return;
      const values = draft as Record<string, unknown>;
      if (typeof values.name === 'string' && values.name) setName(values.name);
      if (typeof values.email === 'string' && values.email) setEmail(values.email);
      if (typeof values.company === 'string' && values.company) setCompany(values.company);
      if (typeof values.message === 'string' && values.message) setMessage(values.message);
      const pending = values.pendingSubmission as { content?: unknown; id?: unknown } | undefined;
      if (
        pending &&
        typeof pending.content === 'string' &&
        typeof pending.id === 'string' &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(pending.id)
      ) {
        submission.current = { content: pending.content, id: pending.id };
      }
    } catch {
      // Storage may be unavailable or contain an invalid draft.
    } finally {
      setDraftLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!draftLoaded || status === 'success') return;
    try {
      window.sessionStorage.setItem(
        'contact-draft',
        JSON.stringify({
          name,
          email,
          company,
          message,
          pendingSubmission: submission.current ?? undefined,
        }),
      );
    } catch {
      // The form remains usable when storage is unavailable.
    }
  }, [name, email, company, message, draftLoaded, status]);

  useEffect(() => {
    if (!turnstileSiteKey || !formRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setTurnstileReady(true);
      },
      { threshold: 0.2 },
    );
    observer.observe(formRef.current);
    return () => observer.disconnect();
  }, [turnstileSiteKey]);

  useEffect(() => {
    if (!turnstileReady || !turnstileSiteKey) return;
    const existing = document.querySelector('script[data-turnstile]');
    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.dataset.turnstile = 'true';
      script.onload = () => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const turnstile = (window as any).turnstile;
        const el = document.getElementById('turnstile-widget');
        if (turnstile && el) {
          turnstileWidget.current = turnstile.render(el, {
            sitekey: turnstileSiteKey,
            callback: (token: string) => setTurnstileToken(token),
            'expired-callback': () => setTurnstileToken(''),
            size: 'invisible',
          });
        }
      };
      document.body.appendChild(script);
    }
  }, [turnstileReady, turnstileSiteKey]);

  function translateErrors(keys: Partial<Record<ContactValidationKey, unknown>>) {
    const next: Record<string, string> = {};
    for (const key of contactValidationKeys) {
      if (keys[key]) next[key] = labels.validation[key];
    }
    return next;
  }

  function showErrors(next: Record<string, string>) {
    setErrors(next);
    requestAnimationFrame(() => summaryRef.current?.focus());
  }

  function elapsedTime() {
    if (mountedAt.current !== null) {
      return Math.max(0, Math.floor(performance.now() - mountedAt.current));
    }
    return Math.max(0, Date.now() - startedAt);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting.current) return;

    const parsed = ContactBodySchema.safeParse({
      name,
      email,
      company: company || undefined,
      message,
      website,
      startedAt,
      turnstileToken,
    });

    setSubmitError(null);
    if (!parsed.success) {
      showErrors(translateErrors(getContactValidationErrors(parsed.error.issues)));
      setStatus('idle');
      return;
    }

    submitting.current = true;
    setStatus('sending');
    setErrors({});
    let sentRequest = false;
    try {
      const content = JSON.stringify([
        parsed.data.name,
        parsed.data.email,
        parsed.data.company ?? '',
        parsed.data.message,
      ]);
      if (!submission.current || submission.current.content !== content) {
        submission.current = { content, id: createSubmissionId() };
      }
      const submissionId = submission.current.id;
      try {
        window.sessionStorage.setItem(
          'contact-draft',
          JSON.stringify({ name, email, company, message, pendingSubmission: submission.current }),
        );
      } catch {
        // Continue without persisting the draft.
      }

      const remaining = CONTACT_MIN_SUBMIT_MS - elapsedTime();
      if (remaining > 0) {
        await new Promise((resolve) => setTimeout(resolve, remaining + 50));
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 30000);
      let res: Response;
      let result: { ok?: boolean; error?: string; errors?: Record<string, unknown> } | null = null;
      try {
        sentRequest = true;
        res = await fetch('/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...parsed.data,
            elapsedMs: elapsedTime(),
            submissionId,
            turnstileToken: latestTurnstileToken.current || parsed.data.turnstileToken,
          }),
          signal: controller.signal,
        });
        try {
          result = await res.json();
        } catch {
          result = null;
        }
      } finally {
        clearTimeout(timer);
      }

      if (!res.ok || result?.ok === false) {
        const code = result?.error;
        if (code === 'validation_error') {
          const translated = translateErrors(result?.errors ?? {});
          showErrors(Object.keys(translated).length ? translated : { form: labels.validation.form });
        }
        if (
          code === 'too_fast' ||
          code === 'rate_limited' ||
          code === 'bot_check_failed' ||
          code === 'payload_too_large' ||
          code === 'validation_error'
        ) {
          setSubmitError(code);
        } else if (res.status === 413) {
          setSubmitError('payload_too_large');
        } else if (res.status === 429) {
          setSubmitError('rate_limited');
        }
        throw new Error('failed');
      }

      submission.current = null;
      setStatus('success');
      try {
        window.sessionStorage.removeItem('contact-draft');
      } catch {
        // Ignore unavailable storage.
      }
      track('contact_submit_success');
      requestAnimationFrame(() => successRef.current?.focus());
    } catch {
      setStatus('error');
      track('contact_submit_error');
      if (sentRequest && turnstileSiteKey) {
        try {
          // Turnstile tokens are single-use; obtain a fresh token for retries.
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const turnstile = (window as any).turnstile;
          if (turnstile && turnstileWidget.current !== undefined) {
            setTurnstileToken('');
            turnstile.reset(turnstileWidget.current);
          }
        } catch {
          // Ignore widget reset failures.
        }
      }
    } finally {
      submitting.current = false;
    }
  }

  if (status === 'success') {
    return (
      <div
        ref={successRef}
        tabIndex={-1}
        className="rounded-lg border border-border bg-surface p-8 outline-none"
      >
        <p className="text-lg text-foreground">{labels.success.replace('{name}', name)}</p>
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="rounded-lg border border-border bg-surface p-4 sm:p-6" noValidate>
      {Object.keys(errors).length > 0 ? (
        <div
          ref={summaryRef}
          tabIndex={-1}
          className="mb-4 rounded-md border border-danger/40 bg-danger/10 p-3 text-sm text-danger outline-none"
          aria-live="assertive"
        >
          {labels.errorsSummary}
          {errors.form ? <p className="mt-1">{errors.form}</p> : null}
        </div>
      ) : null}

      <div className="space-y-4">
        <Field
          id="name"
          label={labels.name}
          value={name}
          onChange={setName}
          error={errors.name}
          required
        />
        <Field
          id="email"
          label={labels.email}
          type="email"
          value={email}
          onChange={setEmail}
          error={errors.email}
          required
        />
        <Field
          id="company"
          label={`${labels.company} (${labels.companyOptional})`}
          value={company}
          onChange={setCompany}
          error={errors.company}
        />
        <div>
          <label htmlFor="message" className="mb-1.5 block text-sm text-foreground">
            {labels.message}
          </label>
          <textarea
            id="message"
            name="message"
            required
            rows={6}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            aria-invalid={Boolean(errors.message)}
            aria-describedby={errors.message ? 'message-error' : undefined}
            className="w-full rounded-md border border-border bg-background px-3 py-3 text-foreground"
          />
          {message.length >= 1500 ? (
            <p className="mt-1 font-mono text-xs text-faint">
              {labels.charCount.replace('{count}', String(message.length)).replace('{max}', '2000')}
            </p>
          ) : null}
          {errors.message ? (
            <p id="message-error" className="mt-1 text-sm text-danger">
              {errors.message}
            </p>
          ) : null}
        </div>

        <div className="hidden" aria-hidden>
          <label htmlFor="website">Website</label>
          <input id="website" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" />
        </div>

        <div id="turnstile-widget" />

        {status === 'error' ? (
          <p role="alert" className="text-sm text-danger">
            {submitError ? labels.submissionErrors[submitError] : labels.error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={status === 'sending'}
          className="ui-button inline-flex min-h-11 w-full items-center justify-center rounded-md bg-accent-solid px-4 text-sm font-medium text-on-accent hover:bg-accent-solid-hover disabled:opacity-50"
        >
          {status === 'sending' ? labels.sending : labels.send}
        </button>
      </div>
    </form>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  error,
  type = 'text',
  required,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm text-foreground">
        {label}
      </label>
      <input
        id={id}
        name={id}
        type={type}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className="h-12 w-full rounded-md border border-border bg-background px-3 text-foreground"
      />
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
