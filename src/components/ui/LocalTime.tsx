'use client';

import { useEffect, useState } from 'react';
import type { Locale } from '@/lib/profile';

const tags: Record<Locale, string> = {
  en: 'en-GB',
  'pt-br': 'pt-BR',
  es: 'es-ES',
};

function formatNow(timezone: string, locale: Locale) {
  return new Intl.DateTimeFormat(tags[locale], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: timezone,
  }).format(new Date());
}

export function LocalTime({
  timezone,
  city,
  locale,
}: {
  timezone: string;
  city: string;
  locale: Locale;
}) {
  const [time, setTime] = useState(() => formatNow(timezone, locale));

  useEffect(() => {
    const tick = () => setTime(formatNow(timezone, locale));
    tick();
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, [timezone, locale]);

  return (
    <span className="inline-flex items-center rounded-full border border-border bg-surface-subtle px-2.5 py-0.5 font-mono text-xs text-muted">
      {city} · {time} (UTC-3)
    </span>
  );
}
