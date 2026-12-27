'use client';

import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';
import type { Locale } from '@/lib/profile';
import { LanguageFlag } from '@/components/ui/LanguageFlag';
import clsx from 'clsx';

const LOCALES: Locale[] = ['en', 'pt-br', 'es'];
const LABELS: Record<Locale, string> = { en: 'EN', 'pt-br': 'PT', es: 'ES' };

export function LocaleSwitcher({ locale }: { locale: Locale }) {
  const router = useRouter();
  const common = useTranslations('common');
  const pathname = usePathname();
  const active = (useLocale() as Locale) || locale;

  return (
    <div className="flex items-center gap-0.5 sm:gap-1" role="group" aria-label={common('language')}>
      {LOCALES.map((item) => (
        <button
          key={item}
          type="button"
          className={clsx(
            'inline-flex min-h-10 min-w-8 items-center justify-center gap-1.5 rounded-md border px-1 py-1.5 text-xs font-medium tracking-wide transition sm:px-2',
            active === item
              ? 'border-accent/50 bg-accent/10 text-foreground'
              : 'border-transparent text-muted hover:border-border hover:text-foreground',
          )}
          aria-current={active === item ? 'true' : undefined}
          aria-label={LABELS[item]}
          title={LABELS[item]}
          onClick={() => {
            router.replace(pathname, { locale: item });
            if (typeof window !== 'undefined') {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              (window as any).va?.('event', { name: 'locale_switch', data: { locale: item } });
            }
          }}
        >
          <LanguageFlag locale={item} className="inline-flex h-3.5 w-5 overflow-hidden rounded-[2px] [&>svg]:h-full [&>svg]:w-full" />
          <span className="hidden sm:inline">{LABELS[item]}</span>
        </button>
      ))}
    </div>
  );
}
