import type { Locale } from '@/lib/profile';

type FlagCode = 'us' | 'br' | 'es';

const FLAGS: Record<FlagCode, { label: string; svg: string }> = {
  us: {
    label: 'English',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 40"><rect width="60" height="40" fill="#B22234"/><path d="M0 4.4h60M0 13.2h60M0 22h60M0 30.8h60" stroke="#fff" stroke-width="4.4"/><rect width="24" height="21.6" fill="#3C3B6E"/></svg>`,
  },
  br: {
    label: 'Português',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 40"><rect width="60" height="40" fill="#009c3b"/><path d="M30 6 L54 20 L30 34 L6 20 Z" fill="#ffdf00"/><circle cx="30" cy="20" r="8" fill="#002776"/></svg>`,
  },
  es: {
    label: 'Español',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 40"><rect width="60" height="40" fill="#c60b1e"/><rect y="10" width="60" height="20" fill="#ffc400"/></svg>`,
  },
};

const LOCALE_TO_FLAG: Record<Locale, FlagCode> = {
  en: 'us',
  'pt-br': 'br',
  es: 'es',
};

function resolveCode(languageEn?: string, locale?: Locale): FlagCode {
  if (locale) return LOCALE_TO_FLAG[locale];
  if (languageEn === 'Portuguese') return 'br';
  if (languageEn === 'Spanish') return 'es';
  return 'us';
}

export function LanguageFlag({
  languageEn,
  locale,
  className = 'inline-flex h-5 w-7 shrink-0 overflow-hidden rounded-[3px] border border-border/70 shadow-sm [&>svg]:h-full [&>svg]:w-full',
}: {
  languageEn?: string;
  locale?: Locale;
  className?: string;
}) {
  const code = resolveCode(languageEn, locale);
  const flag = FLAGS[code];

  return (
    <span
      className={className}
      title={flag.label}
      aria-hidden
      dangerouslySetInnerHTML={{ __html: flag.svg }}
    />
  );
}
