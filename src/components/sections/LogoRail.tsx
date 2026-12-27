import { getTranslations } from 'next-intl/server';
import type { Locale } from '@/lib/profile';
import { getOrg } from '@/lib/profile';
import type { Profile } from '@/lib/profile.schema';
import { OrgLogo } from '@/components/ui/OrgLogo';
import { BentoCard } from '@/components/ui/BentoCard';

export async function LogoRail({ locale, profile }: { locale: Locale; profile: Profile }) {
  const t = await getTranslations({ locale, namespace: 'logoRail' });

  return (
    <section className="container-page pb-6 sm:pb-8" aria-label={t('caption')}>
      <BentoCard className="!p-3 sm:!p-5 md:!p-7">
        <p className="mb-4 text-sm text-muted sm:mb-6">{t('caption')}</p>
        <ul className="grid grid-cols-2 gap-2 min-[480px]:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-5">
          {profile.logoRailOrgIds.map((id) => {
            const org = getOrg(profile, id);
            if (!org) return null;
            return (
              <li
                key={id}
                className="logo-item group flex min-h-[5.5rem] min-w-0 flex-col items-center justify-center gap-2.5 rounded-2xl border border-border/50 bg-transparent px-2 py-3 text-center transition hover:border-accent/40 hover:bg-surface-subtle/30 sm:px-3 sm:py-4"
              >
                <OrgLogo org={org} size={72} mono decorative />
                <span className="line-clamp-2 max-w-[9.5rem] text-xs leading-snug text-muted transition group-hover:text-foreground sm:text-sm">
                  {org.name}
                </span>
              </li>
            );
          })}
        </ul>
      </BentoCard>
    </section>
  );
}
