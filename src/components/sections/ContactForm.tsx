'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import { z } from 'zod';

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  company: z.string().trim().max(120).optional(),
  message: z.string().trim().min(20).max(2000),
  website: z.string().max(0).optional(),
  startedAt: z.number(),
  turnstileToken: z.string().optional(),
});

type Labels = {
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
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');
  const [turnstileToken, setTurnstileToken] = useState('');
  const summaryRef = useRef<HTMLDivElement>(null);
  const successRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [turnstileReady, setTurnstileReady] = useState(false);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('contact-draft');
      if (!raw) return;
      const draft = JSON.parse(raw) as { name?: string; email?: string; company?: string; message?: string };
      if (draft.name) setName(draft.name);
      if (draft.email) setEmail(draft.email);
      if (draft.company) setCompany(draft.company);
      if (draft.message) setMessage(draft.message);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    sessionStorage.setItem(
      'contact-draft',
      JSON.stringify({ name, email, company, message }),
    );
  }, [name, email, company, message]);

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
          turnstile.render(el, {
            sitekey: turnstileSiteKey,
            callback: (token: string) => setTurnstileToken(token),
            size: 'invisible',
          });
        }
      };
      document.body.appendChild(script);
    }
  }, [turnstileReady, turnstileSiteKey]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setStatus('sending');
    const parsed = schema.safeParse({
      name,
      email,
      company: company || undefined,
      message,
      website,
      startedAt,
      turnstileToken,
    });

    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        next[key] = issue.message;
      }
      setErrors(next);
      setStatus('idle');
      summaryRef.current?.focus();
      return;
    }

    setErrors({});
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      });
      if (!res.ok) throw new Error('failed');
      setStatus('success');
      sessionStorage.removeItem('contact-draft');
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).va?.('event', { name: 'contact_submit_success' });
      requestAnimationFrame(() => successRef.current?.focus());
    } catch {
      setStatus('error');
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).va?.('event', { name: 'contact_submit_error' });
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

        {status === 'error' ? <p className="text-sm text-danger">{labels.error}</p> : null}

        <button
          type="submit"
          disabled={status === 'sending'}
          className="ui-button inline-flex min-h-11 w-full items-center justify-center rounded-md bg-accent px-4 text-sm font-medium text-on-accent hover:bg-accent-hover disabled:opacity-50"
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
