'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

export function CopyEmailButton({
  email,
  copyLabel,
  copiedLabel,
}: {
  email: string;
  copyLabel: string;
  copiedLabel: string;
}) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      className="inline-flex h-9 items-center gap-2 rounded-md border border-border px-3 text-xs text-muted hover:text-foreground"
      aria-label={copyLabel}
      onClick={async () => {
        await navigator.clipboard.writeText(email);
        setCopied(true);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (window as any).va?.('event', { name: 'email_copy' });
        window.setTimeout(() => setCopied(false), 1500);
      }}
    >
      {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
      <span aria-live="polite">{copied ? copiedLabel : copyLabel}</span>
    </button>
  );
}
