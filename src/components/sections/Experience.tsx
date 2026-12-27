import { getTranslations } from 'next-intl/server';
import type { Locale } from '@/lib/profile';
import { getOrg, t as localize } from '@/lib/profile';
import type { Profile } from '@/lib/profile.schema';
import { formatDateRange } from '@/lib/dates';
import { translateLabel } from '@/lib/content-translations';
import { OrgLogo } from '@/components/ui/OrgLogo';
import { ExperienceList } from '@/components/sections/ExperienceList';

const typeLabels = {
  contract: 'contract',
  'full-time': 'fullTime',
  internship: 'internship',
  'part-time': 'partTime',
  freelance: 'freelance',
  'self-employed': 'selfEmployed',
} as const;

export async function Experience({ locale, profile }: { locale: Locale; profile: Profile }) {
  const t = await getTranslations({ locale, namespace: 'experience' });

  const entries = profile.positions.map((position) => {
    const employer = getOrg(profile, position.employerId)!;
    const client = position.clientId ? getOrg(profile, position.clientId) : undefined;
    return {
      position: {
        ...position,
        domains: position.domains.map((domain) => translateLabel(domain, locale)),
        location: translateLabel(position.location, locale),
      },
      employer,
      client,
      dateRange: formatDateRange(position.start, position.end, locale, t('present')),
      bullets: position.bullets.map((b) => localize(b, locale)),
      typeLabel: position.type === 'other' ? '' : t(typeLabels[position.type]),
    };
  });

  return (
    <section id="experience" className="section-y scroll-mt-20">
      <div className="container-page">
        <p className="text-micro font-medium uppercase tracking-[0.12em] text-faint">{t('eyebrow')}</p>
        <h2 className="mt-4 font-display text-[length:var(--text-h2)] font-semibold text-foreground">
          {t('title')}
        </h2>
        <p className="mt-4 max-w-3xl text-muted">{t('intro')}</p>

        <ExperienceList
          entries={entries}
          labels={{
            via: t('via', { employer: '{employer}' }),
            showMore: t('showMore'),
            showLess: t('showLess'),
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
