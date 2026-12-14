import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/lib/profile';
import { t as localize } from '@/lib/profile';
import type { Profile } from '@/lib/profile.schema';
import { formatSyncedDate } from '@/lib/dates';

type Props = { locale: Locale; profile: Profile };

export async function SiteFooter({ locale, profile }: Props) {
  const t = await getTranslations({ locale, namespace: 'footer' });
  const nav = await getTranslations({ locale, namespace: 'nav' });
  const year = new Date().getUTCFullYear();
  const sha = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? 'local';

  return (
    <footer className="border-t border-border section-y pt-12 pb-16">
      <div className="container-page flex flex-col gap-8 text-sm text-muted">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <a href="#experience" className="hover:text-foreground">
            {nav('experience')}
          </a>
          <a href="#projects" className="hover:text-foreground">
            {nav('projects')}
          </a>
          <a href="#contact" className="hover:text-foreground">
            {nav('contact')}
          </a>
          <Link href="/quality" className="hover:text-foreground">
            {t('quality')}
          </Link>
        </div>

        <p className="max-w-3xl text-faint">{localize(profile.trademarkNote, locale)}</p>

        <p className="font-mono text-xs text-faint">
          {t('rights', { year })} · {t('synced', { date: formatSyncedDate(profile.meta.syncedAt, locale) })} ·{' '}
          {t('build', { sha })} ·{' '}
          <Link href="/quality" className="hover:text-foreground">
            {t('quality')}
          </Link>
        </p>
      </div>
    </footer>
  );
}
