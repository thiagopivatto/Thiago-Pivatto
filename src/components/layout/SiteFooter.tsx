import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/lib/profile';
import { t as localize } from '@/lib/profile';
import type { Profile } from '@/lib/profile.schema';

type Props = { locale: Locale; profile: Profile };

export async function SiteFooter({ locale, profile }: Props) {
  const t = await getTranslations({ locale, namespace: 'footer' });
  const nav = await getTranslations({ locale, namespace: 'nav' });
  const year = new Date().getUTCFullYear();
  const sha = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? 'local';
  const home = locale === 'en' ? '/' : `/${locale}`;

  return (
    <footer className="border-t border-border section-y pt-12 pb-16">
      <div className="container-page flex flex-col gap-8 text-sm text-muted">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <a href={`${home}#experience`} className="inline-flex min-h-10 items-center transition-colors hover:text-accent">
            {nav('experience')}
          </a>
          <a href={`${home}#projects`} className="inline-flex min-h-10 items-center transition-colors hover:text-accent">
            {nav('projects')}
          </a>
          <a href={`${home}#contact`} className="inline-flex min-h-10 items-center transition-colors hover:text-accent">
            {nav('contact')}
          </a>
          <Link href="/quality" className="inline-flex min-h-10 items-center hover:text-foreground">
            {t('quality')}
          </Link>
          <Link href="/privacy" className="inline-flex min-h-10 items-center hover:text-foreground">
            {t('privacy')}
          </Link>
        </div>

        <p className="max-w-3xl text-faint">{localize(profile.trademarkNote, locale)}</p>

        <p className="font-mono text-xs text-faint">
          {t('rights', { year })} · {t('build', { sha })} ·{' '}
          <Link href="/quality" className="hover:text-foreground">
            {t('quality')}
          </Link>
        </p>
      </div>
    </footer>
  );
}
