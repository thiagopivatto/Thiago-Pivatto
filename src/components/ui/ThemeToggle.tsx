'use client';

import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useTranslations } from 'next-intl';

const order = ['system', 'light', 'dark'] as const;

export function ThemeToggle() {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const t = useTranslations('theme');

  useEffect(() => setMounted(true), []);

  const current = (theme as (typeof order)[number]) || 'system';
  const next = order[(order.indexOf(current) + 1) % order.length]!;

  const Icon = !mounted
    ? Monitor
    : current === 'system'
      ? Monitor
      : resolvedTheme === 'dark'
        ? Moon
        : Sun;

  return (
    <button
      type="button"
      className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-border text-muted hover:text-foreground"
      aria-label={`${t('label')}: ${t(current)}. Next: ${t(next)}`}
      title={`${t('label')}: ${t(current)}`}
      onClick={() => {
        setTheme(next);
        if (typeof window !== 'undefined') {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (window as any).va?.('event', { name: 'theme_switch', data: { theme: next } });
        }
      }}
    >
      <Icon className="h-4 w-4 transition-transform duration-200" aria-hidden />
    </button>
  );
}
