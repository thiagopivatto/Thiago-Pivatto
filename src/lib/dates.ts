import type { Locale } from './profile';

const localeTag: Record<Locale, string> = {
  en: 'en-US',
  'pt-br': 'pt-BR',
  es: 'es-ES',
};

export function formatYearMonth(value: string, locale: Locale): string {
  const [year, month] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year!, month! - 1, 1));
  return new Intl.DateTimeFormat(localeTag[locale], {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function formatDateRange(
  start: string,
  end: string | null,
  locale: Locale,
  presentLabel: string,
): string {
  const startLabel = formatYearMonth(start, locale);
  const endLabel = end ? formatYearMonth(end, locale) : presentLabel;
  return `${startLabel} – ${endLabel}`;
}
