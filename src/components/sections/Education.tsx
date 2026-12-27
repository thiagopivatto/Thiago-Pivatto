import { getTranslations } from 'next-intl/server';
import type { Locale } from '@/lib/profile';
import { t as localize } from '@/lib/profile';
import type { Profile } from '@/lib/profile.schema';
import { formatYearMonth } from '@/lib/dates';
import { translateLabel } from '@/lib/content-translations';
import { LanguageFlag } from '@/components/ui/LanguageFlag';

export async function Education({ locale, profile }: { locale: Locale; profile: Profile }) {
  const t = await getTranslations({ locale, namespace: 'education' });

  const languageCerts = profile.certifications.filter((c) => c.category === 'language');
  const courses = profile.certifications.filter((c) => c.category === 'course');
  const other = profile.certifications.filter((c) => c.category === 'other');

  return (
    <section id="education" className="section-y scroll-mt-20">
      <div className="container-page">
        <p className="text-micro font-medium uppercase tracking-[0.12em] text-faint">{t('eyebrow')}</p>
        <h2 className="mt-4 font-display text-[length:var(--text-h2)] font-semibold">{t('title')}</h2>

        <div className="mt-8 grid gap-8 sm:mt-12 sm:gap-10 md:grid-cols-2">
          <div>
            <h3 className="text-sm font-semibold text-foreground">{t('education')}</h3>
            <ul className="mt-4 space-y-4">
              {profile.education.map((item) => (
                <li key={item.school} className="border-b border-border pb-4">
                  <p className="font-medium text-foreground">{localize(item.degree, locale)}</p>
                  <p className="text-sm text-muted">{item.school}</p>
                  <p className="mt-1 font-mono text-xs text-faint">
                    {formatYearMonth(item.start, locale)} – {formatYearMonth(item.end, locale)} ·{' '}
                    {translateLabel(item.location, locale)}
                  </p>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-foreground">{t('languages')}</h3>
            <ul className="mt-4 space-y-3">
              {profile.languages.map((lang) => (
                <li
                  key={lang.name.en}
                  className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border pb-3"
                >
                  <span className="flex items-center gap-3 text-foreground">
                    <LanguageFlag languageEn={lang.name.en} />
                    <span>{localize(lang.name, locale)}</span>
                  </span>
                  <span className="text-sm text-muted">{translateLabel(lang.level, locale)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <details id="certifications" className="effect-card mt-8 rounded-lg border border-border bg-surface p-4 sm:mt-10 sm:p-6">
          <summary className="cursor-pointer py-2 font-medium text-foreground">{t('certs')}</summary>
          <div className="mt-6 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <h4 className="text-xs uppercase tracking-wide text-faint">{t('languageCerts')}</h4>
              <ul className="mt-3 space-y-2 text-sm text-muted">
                {languageCerts.map((c) => (
                  <li key={c.name}>
                    {c.name}
                    {c.year ? ` · ${c.year}` : ''} — {c.issuer}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="text-xs uppercase tracking-wide text-faint">{t('fiapCourses')}</h4>
              <ul className="mt-3 space-y-2 text-sm text-muted">
                {courses.map((c) => (
                  <li key={c.name}>{c.name}</li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="text-xs uppercase tracking-wide text-faint">{t('other')}</h4>
              <ul className="mt-3 space-y-2 text-sm text-muted">
                {other.map((c) => (
                  <li key={c.name}>
                    {c.name}
                    {c.year ? ` · ${c.year}` : ''} — {c.issuer}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </details>
      </div>
    </section>
  );
}
