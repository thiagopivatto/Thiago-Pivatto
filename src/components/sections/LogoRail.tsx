import { getTranslations } from 'next-intl/server';
import type { Locale } from '@/lib/profile';
import { getOrg } from '@/lib/profile';
import type { Profile } from '@/lib/profile.schema';
import { OrgLogo } from '@/components/ui/OrgLogo';

export async function LogoRail({ locale, profile }: { locale: Locale; profile: Profile }) {
  const t = await getTranslations({ locale, namespace: 'logoRail' });

  return (
    <section className="container-page pb-8" aria-label={t('caption')}>
      <p className="mb-6 text-sm text-muted">{t('caption')}</p>
      <ul className="flex flex-wrap items-center gap-4">
        {profile.logoRailOrgIds.map((id) => {
          const org = getOrg(profile, id);
          if (!org) return null;
          return (
            <li key={id} className="group flex items-center gap-2">
              <OrgLogo org={org} size={40} mono />
              <span className="text-sm text-muted">{org.name}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
