import { getTranslations } from 'next-intl/server';
import type { Locale } from '@/lib/profile';
import type { Profile, Skill } from '@/lib/profile.schema';
import { BentoCard } from '@/components/ui/BentoCard';

const PRO_GROUPS = [
  'practices',
  'data',
  'api',
  'automation',
  'languages',
  'cicd-cloud',
  'mobile-tools',
] as const;

function Chip({ skill }: { skill: Skill }) {
  return (
    <li className="rounded-full border border-border bg-surface-subtle px-3 py-1.5 text-sm text-muted transition hover:border-accent/50 hover:text-foreground">
      {skill.name}
    </li>
  );
}

export async function Skills({ locale, profile }: { locale: Locale; profile: Profile }) {
  const t = await getTranslations({ locale, namespace: 'skills' });
  const professional = profile.skills.filter((s) => s.level === 'professional' && s.group !== 'ai');
  const ai = profile.skills.filter((s) => s.group === 'ai');
  const personal = profile.skills.filter((s) => s.level === 'personal');

  return (
    <section id="skills" className="section-y scroll-mt-20">
      <div className="container-page">
        <p className="text-micro font-medium uppercase tracking-[0.12em] text-faint">{t('eyebrow')}</p>
        <h2 className="mt-4 font-display text-[length:var(--text-h2)] font-semibold">{t('title')}</h2>
        <p className="mt-4 max-w-2xl text-muted">{t('intro')}</p>

        <div className="mt-8 grid gap-3 sm:mt-10 sm:gap-4 lg:grid-cols-3">
          <BentoCard className="lg:col-span-2">
            <h3 className="text-sm font-semibold text-foreground">{t('professional')}</h3>
            <div className="mt-5 grid gap-6 md:grid-cols-2">
              {PRO_GROUPS.map((group) => {
                const items = professional.filter((s) => s.group === group);
                if (!items.length) return null;
                const labelKey =
                  group === 'cicd-cloud' ? 'cicd' : group === 'mobile-tools' ? 'mobile' : group;
                return (
                  <div key={group}>
                    <p className="mb-3 text-xs uppercase tracking-wide text-faint">{t(labelKey)}</p>
                    <ul className="flex flex-wrap gap-2">
                      {items.map((skill) => (
                        <Chip key={skill.name} skill={skill} />
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </BentoCard>

          <div className="grid content-start gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-1">
            <BentoCard>
              <h3 className="text-sm font-semibold text-foreground">{t('ai')}</h3>
              <ul className="mt-4 flex flex-wrap gap-2">
                {ai.map((skill) => (
                  <Chip key={skill.name} skill={skill} />
                ))}
              </ul>
            </BentoCard>
            <BentoCard>
              <h3 className="text-sm font-semibold text-foreground">{t('personal')}</h3>
              <ul className="mt-4 flex flex-wrap gap-2">
                {personal.map((skill) => (
                  <Chip key={skill.name} skill={skill} />
                ))}
              </ul>
            </BentoCard>
          </div>
        </div>
      </div>
    </section>
  );
}
