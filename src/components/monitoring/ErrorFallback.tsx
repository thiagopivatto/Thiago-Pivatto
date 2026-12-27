'use client';

import { useEffect, useState } from 'react';
import { reportBrowserError } from '@/lib/monitoring.client';

const messages = {
  en: {
    title: 'Something went wrong',
    body: 'This page could not be displayed. Please try again.',
    retry: 'Try again',
    home: 'Go to home page',
  },
  'pt-br': {
    title: 'Algo deu errado',
    body: 'Não foi possível exibir esta página. Tente novamente.',
    retry: 'Tentar novamente',
    home: 'Ir para a página inicial',
  },
  es: {
    title: 'Algo salió mal',
    body: 'No se pudo mostrar esta página. Inténtalo de nuevo.',
    retry: 'Intentar de nuevo',
    home: 'Ir a la página de inicio',
  },
};

type ErrorLocale = keyof typeof messages;

function detectLocale(): ErrorLocale {
  if (typeof window === 'undefined') return 'en';
  const segment = window.location.pathname.split('/')[1]?.toLowerCase();
  if (segment === 'pt-br' || segment === 'es') return segment;
  return 'en';
}

export function ErrorFallback({
  error,
  reset,
  global = false,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  global?: boolean;
}) {
  const [locale, setLocale] = useState<ErrorLocale>('en');

  useEffect(() => {
    setLocale(detectLocale());
    reportBrowserError(error, global ? 'global_error' : 'react_error');
  }, [error, global]);

  const t = messages[locale];
  const home = locale === 'en' ? '/' : `/${locale}`;

  return (
    <section
      role="alert"
      lang={locale === 'pt-br' ? 'pt-BR' : locale}
      style={{ maxWidth: 640, margin: '0 auto', padding: '80px 24px', fontFamily: 'system-ui, sans-serif' }}
    >
      <h1 style={{ fontSize: 32, marginBottom: 16 }}>{t.title}</h1>
      <p style={{ marginBottom: 24 }}>{t.body}</p>
      <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={reset}
          style={{ padding: '12px 20px', borderRadius: 8, border: '1px solid currentColor', cursor: 'pointer' }}
        >
          {t.retry}
        </button>
        {/* A full navigation also recovers from a failed root layout. */}
        <a href={home}>{t.home}</a>
      </div>
    </section>
  );
}
