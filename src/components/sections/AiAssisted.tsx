import { getTranslations } from 'next-intl/server';
import type { Locale } from '@/lib/profile';
import { t as localize } from '@/lib/profile';
import type { Profile } from '@/lib/profile.schema';

export async function AiAssisted({ locale, profile }: { locale: Locale; profile: Profile }) {
  const t = await getTranslations({ locale, namespace: 'ai' });

  return (
    <section className="section-y">
      <div className="container-page">
        <p className="text-micro font-medium uppercase tracking-[0.12em] text-faint">{t('eyebrow')}</p>
        <h2 className="mt-4 font-display text-[length:var(--text-h2)] font-semibold">{t('title')}</h2>
        <div className="mt-8 grid gap-3 sm:mt-12 sm:gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {[
            { title: t('how'), body: localize(profile.aiAssisted.how, locale) },
            { title: t('guardrails'), body: localize(profile.aiAssisted.guardrails, locale) },
            { title: t('example'), body: localize(profile.aiAssisted.example, locale) },
          ].map((col) => (
            <div key={col.title} className="effect-card rounded-lg border border-border bg-surface p-4 sm:p-6 md:last:col-span-2 lg:last:col-span-1">
              <h3 className="font-semibold text-foreground">{col.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted">{col.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
