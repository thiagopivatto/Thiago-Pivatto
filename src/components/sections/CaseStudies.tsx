import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/lib/profile';
import { t as localize } from '@/lib/profile';
import type { Profile } from '@/lib/profile.schema';
import { ArrowUpRight } from 'lucide-react';
import { BentoCard } from '@/components/ui/BentoCard';

export async function CaseStudies({ locale, profile }: { locale: Locale; profile: Profile }) {
  const t = await getTranslations({ locale, namespace: 'caseStudies' });

  return (
    <section id="case-studies" className="section-y scroll-mt-20">
      <div className="container-page">
        <p className="text-micro font-medium uppercase tracking-[0.12em] text-faint">{t('eyebrow')}</p>
        <h2 className="mt-4 font-display text-[length:var(--text-h2)] font-semibold">{t('title')}</h2>
        <p className="mt-4 max-w-2xl text-muted">{t('intro')}</p>

        <div className="case-grid mt-8 grid gap-3 sm:mt-12 sm:gap-4 md:grid-cols-2 lg:grid-cols-3">
          {profile.caseStudies.map((study) => (
            <Link
              key={study.id}
              href={`/case-studies/${study.slug}`}
              className="group block no-underline"
            >
              <BentoCard className="flex h-full flex-col">
                <span className="w-fit rounded-full bg-accent/15 px-2.5 py-1 text-[11px] font-medium text-accent">
                  QA
                </span>
                <h3 className="mt-4 font-display text-[length:var(--text-h3)] font-semibold text-foreground">
                  {localize(study.title, locale)}
                </h3>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-muted">
                  {localize(study.summary, locale)}
                </p>
                <p className="mt-6 inline-flex items-center gap-2 text-sm text-accent">
                  {t('read')}
                  <ArrowUpRight className="h-4 w-4 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </p>
                <p className="mt-2 font-mono text-xs text-faint">
                  {t('minRead', { minutes: study.readingMinutes })}
                </p>
              </BentoCard>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
