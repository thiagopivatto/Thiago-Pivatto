import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { Metadata } from 'next';
import { getCaseStudyBySlug, getProfile, isLocale, t as localize, type Locale } from '@/lib/profile';
import { localizedPath, localizedUrl, pageMetadata, serializeJsonLd } from '@/lib/seo';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  if (!isLocale(raw)) return {};
  const profile = await getProfile(raw);
  const study = getCaseStudyBySlug(profile, slug);
  if (!study) return {};

  return pageMetadata({
    locale: raw,
    path: `/case-studies/${study.slug}`,
    title: `${localize(study.title, raw)} — ${profile.basics.name}`,
    description: localize(study.summary, raw),
    image: `${localizedPath(raw, `/case-studies/${study.slug}`)}/opengraph-image`,
    type: 'article',
  });
}

export async function generateStaticParams() {
  const profile = await getProfile('en');
  return profile.caseStudies.flatMap((study) =>
    (['en', 'pt-br', 'es'] as const).map((locale) => ({
      locale,
      slug: study.slug,
    })),
  );
}

export default async function CaseStudyPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale: raw, slug } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const profile = await getProfile(locale);
  const study = getCaseStudyBySlug(profile, slug);
  if (!study) notFound();

  const t = await getTranslations({ locale, namespace: 'caseStudies' });
  const index = profile.caseStudies.findIndex((c) => c.id === study.id);
  const prev = profile.caseStudies[index - 1];
  const next = profile.caseStudies[index + 1];

  const sections = [
    { id: 'context', title: t('context'), body: localize(study.sections.context, locale) },
    { id: 'risk', title: t('risk'), body: localize(study.sections.risk, locale) },
    { id: 'approach', title: t('approach'), body: localize(study.sections.approach, locale) },
    { id: 'outcome', title: t('outcome'), body: localize(study.sections.outcome, locale) },
  ];

  return (
    <article className="container-page section-y">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd({
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'Article',
                headline: localize(study.title, locale),
                description: localize(study.summary, locale),
                inLanguage: locale === 'pt-br' ? 'pt-BR' : locale,
                mainEntityOfPage: localizedUrl(locale, `/case-studies/${study.slug}`),
                image: localizedUrl(locale, `/case-studies/${study.slug}/opengraph-image`),
                author: { '@type': 'Person', name: profile.basics.name, url: localizedUrl(locale) },
              },
              {
                '@type': 'BreadcrumbList',
                itemListElement: [
                  {
                    '@type': 'ListItem',
                    position: 1,
                    name: profile.basics.name,
                    item: localizedUrl(locale),
                  },
                  {
                    '@type': 'ListItem',
                    position: 2,
                    name: localize(study.title, locale),
                    item: localizedUrl(locale, `/case-studies/${study.slug}`),
                  },
                ],
              },
            ],
          }),
        }}
      />
      <p className="font-mono text-xs text-faint">{t('minRead', { minutes: study.readingMinutes })}</p>
      <h1 className="mt-3 max-w-3xl font-display text-[length:var(--text-h2)] font-semibold">
        {localize(study.title, locale)}
      </h1>
      <p className="mt-4 max-w-2xl text-muted">{localize(study.summary, locale)}</p>

      <div className="mt-8 grid gap-8 sm:mt-12 sm:gap-12 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav className="hidden lg:block" aria-label={t('toc')}>
          <ol className="sticky top-24 space-y-2 text-sm text-muted">
            {sections.map((section) => (
              <li key={section.id}>
                <a href={`#${section.id}`} className="hover:text-foreground">
                  {section.title}
                </a>
              </li>
            ))}
            <li>
              <a href="#tools" className="hover:text-foreground">
                {t('tools')}
              </a>
            </li>
          </ol>
        </nav>

        <div className="space-y-10">
          {sections.map((section) => (
            <section key={section.id} id={section.id}>
              <h2 className="font-display text-xl font-semibold">{section.title}</h2>
              <p className="mt-3 max-w-prose leading-relaxed text-muted">{section.body}</p>
            </section>
          ))}

          <section id="tools">
            <h2 className="font-display text-xl font-semibold">{t('tools')}</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {study.sections.tools.map((tool) => (
                <li
                  key={tool}
                  className="rounded-md border border-border px-2 py-1 font-mono text-xs text-muted"
                >
                  {tool}
                </li>
              ))}
            </ul>
          </section>

          <nav className="flex flex-col gap-4 border-t border-border pt-6 text-sm sm:flex-row sm:justify-between">
            {prev ? (
              <Link href={`/case-studies/${prev.slug}`} className="text-accent">
                ← {t('previous')}: {localize(prev.title, locale)}
              </Link>
            ) : (
              <span />
            )}
            {next ? (
              <Link href={`/case-studies/${next.slug}`} className="text-accent">
                {t('next')}: {localize(next.title, locale)} →
              </Link>
            ) : null}
          </nav>
        </div>
      </div>
    </article>
  );
}
