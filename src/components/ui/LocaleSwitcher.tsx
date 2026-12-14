'use client';

import { useLocale } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';
import type { Locale } from '@/lib/profile';
import clsx from 'clsx';

const LOCALES: Locale[] = ['en', 'pt-br', 'es'];
const LABELS: Record<Locale, string> = { en: 'EN', 'pt-br': 'PT', es: 'ES' };

export function LocaleSwitcher({ locale }: { locale: Locale }) {
  const router = useRouter();
  const pathname = usePathname();
  const active = (useLocale() as Locale) || locale;

  return (
    <div className="flex items-center gap-1 text-xs font-medium tracking-wide text-muted" role="group" aria-label="Language">
      {LOCALES.map((item, index) => (
        <span key={item} className="inline-flex items-center gap-1">
          {index > 0 ? <span aria-hidden>·</span> : null}
          <button
            type="button"
            className={clsx(
              'rounded px-1.5 py-1 hover:text-foreground',
              active === item && 'text-foreground underline decoration-accent decoration-2 underline-offset-4',
            )}
            aria-current={active === item ? 'true' : undefined}
            onClick={() => {
              router.replace(pathname, { locale: item });
              if (typeof window !== 'undefined') {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                (window as any).va?.('event', { name: 'locale_switch', data: { locale: item } });
              }
            }}
          >
            {LABELS[item]}
          </button>
        </span>
      ))}
    </div>
  );
}
