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

export function formatDuration(
  start: string,
  end: string | null,
  locale: Locale,
  now = new Date(),
): string {
  const [sy, sm] = start.split('-').map(Number);
  const startDate = new Date(Date.UTC(sy!, sm! - 1, 1));
  let endDate = now;
  if (end) {
    const [ey, em] = end.split('-').map(Number);
    endDate = new Date(Date.UTC(ey!, em! - 1, 1));
  }

  let months =
    (endDate.getUTCFullYear() - startDate.getUTCFullYear()) * 12 +
    (endDate.getUTCMonth() - startDate.getUTCMonth());
  if (months < 0) months = 0;
  // Inclusive-ish role duration: count the end month
  months += 1;

  const years = Math.floor(months / 12);
  const rem = months % 12;

  const rtf = new Intl.RelativeTimeFormat(localeTag[locale], { numeric: 'always' });
  // Build a compact "X yr Y mos" style without relative wording
  const yr =
    years > 0
      ? locale === 'en'
        ? `${years} yr${years === 1 ? '' : 's'}`
        : locale === 'pt-br'
          ? `${years} a`
          : `${years} a`
      : '';
  const mo =
    rem > 0
      ? locale === 'en'
        ? `${rem} mo${rem === 1 ? '' : 's'}`
        : locale === 'pt-br'
          ? `${rem} mes${rem === 1 ? '' : 'es'}`
          : `${rem} mes${rem === 1 ? '' : 'es'}`
      : '';

  void rtf;
  return [yr, mo].filter(Boolean).join(' ') || (locale === 'en' ? '1 mo' : '1 mes');
}

export function formatSyncedDate(iso: string, locale: Locale): string {
  return new Intl.DateTimeFormat(localeTag[locale], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(iso));
}
