import { getTranslations } from 'next-intl/server';
import type { Locale } from '@/lib/profile';
import { getOrg, t as localize } from '@/lib/profile';
import type { Profile } from '@/lib/profile.schema';
import { formatDateRange, formatDuration } from '@/lib/dates';
import { OrgLogo } from '@/components/ui/OrgLogo';
import { ExperienceList } from '@/components/sections/ExperienceList';

export async function Experience({ locale, profile }: { locale: Locale; profile: Profile }) {
  const t = await getTranslations({ locale, namespace: 'experience' });

  const entries = profile.positions.map((position) => {
    const employer = getOrg(profile, position.employerId)!;
    const client = position.clientId ? getOrg(profile, position.clientId) : undefined;
    return {
      position,
      employer,
      client,
      dateRange: formatDateRange(position.start, position.end, locale, t('present')),
      duration: formatDuration(position.start, position.end, locale),
      bullets: position.bullets.map((b) => localize(b, locale)),
      typeLabel:
        position.type === 'contract'
          ? t('contract')
          : position.type === 'full-time'
            ? t('fullTime')
            : t('internship'),
    };
  });

  return (
    <section id="experience" className="section-y scroll-mt-20">
      <div className="container-page">
        <p className="text-micro font-medium uppercase tracking-[0.12em] text-faint">{t('eyebrow')}</p>
        <h2 className="mt-4 font-display text-[length:var(--text-h2)] font-semibold text-foreground">
          {t('title')}
        </h2>
        <p className="mt-4 max-w-2xl text-muted">{t('intro')}</p>

        <ExperienceList
          locale={locale}
          entries={entries}
          labels={{
            via: t('via', { employer: '{employer}' }),
            concurrent: t('concurrent'),
            concurrentHint: t('concurrentHint'),
            showMore: t('showMore'),
            showLess: t('showLess'),
            showEarlier: t('showEarlier', { count: '{count}' }),
            hideEarlier: t('hideEarlier'),
            linkCopied: t('linkCopied'),
            copyLink: t('copyLink'),
            remote: t('remote'),
          }}
        />

        <div className="mt-6 flex items-start gap-3 text-xs text-faint">
          <OrgLogo org={getOrg(profile, 'ascensus')!} size={16} mono={false} />
          <p>{localize(profile.trademarkNote, locale)}</p>
        </div>
      </div>
    </section>
  );
}
