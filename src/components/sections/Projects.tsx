import { getTranslations } from 'next-intl/server';
import { Check, ExternalLink } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/lib/profile';
import { t as localize } from '@/lib/profile';
import type { Profile } from '@/lib/profile.schema';
import github from '../../../content/generated/github.json';
import { BentoCard } from '@/components/ui/BentoCard';

export async function Projects({ locale, profile }: { locale: Locale; profile: Profile }) {
  const t = await getTranslations({ locale, namespace: 'projects' });
  const featured = profile.projects.filter((p) => p.category === 'featured');
  const academic = profile.projects.filter((p) => p.category === 'academic');

  return (
    <section id="projects" className="section-y scroll-mt-20">
      <div className="container-page">
        <p className="text-micro font-medium uppercase tracking-[0.12em] text-faint">{t('eyebrow')}</p>
        <h2 className="mt-4 font-display text-[length:var(--text-h2)] font-semibold">{t('title')}</h2>
        <p className="mt-4 max-w-2xl text-muted">{t('intro')}</p>

        <div className="mt-8 grid gap-3 sm:mt-12 sm:grid-cols-2 sm:gap-4">
          {featured.map((project) => {
            const repoMeta =
              project.repo && 'repos' in github
                ? (github as { repos: Record<string, { status?: string; updatedAt?: string }> }).repos[
                    project.repo
                  ]
                : undefined;

            return (
              <BentoCard key={project.id} className="flex flex-col">
              <article className="flex min-w-0 flex-1 flex-col">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs uppercase tracking-wide text-faint">{t('personal')}</p>
                    <h3 className="mt-1 font-display text-[length:var(--text-h3)] font-semibold">
                      {project.name}
                    </h3>
                  </div>
                  {repoMeta?.status ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-1 font-mono text-[11px] text-muted">
                      <span
                        className={
                          repoMeta.status === 'passing'
                            ? 'text-success'
                            : repoMeta.status === 'failing'
                              ? 'text-danger'
                              : 'text-faint'
                        }
                        aria-hidden
                      >
                        ●
                      </span>
                      {repoMeta.status === 'passing'
                        ? t('ciPassing')
                        : repoMeta.status === 'failing'
                          ? t('ciFailing')
                          : t('ciUnknown')}
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 text-sm font-medium text-foreground">
                  {localize(project.tagline, locale)}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  {localize(project.description, locale)}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {project.stack.map((item) => (
                    <span
                      key={item}
                      className="rounded-md border border-border px-2 py-1 font-mono text-[11px] text-muted"
                    >
                      {item}
                    </span>
                  ))}
                </div>
                {project.testing.length > 0 ? (
                  <ul className="mt-4 space-y-1">
                    {project.testing.map((item) => (
                      <li key={item} className="flex items-center gap-2 text-sm text-muted">
                        <Check className="h-3.5 w-3.5 text-success" aria-hidden />
                        {item}
                      </li>
                    ))}
                  </ul>
                ) : null}
                <div className="mt-auto flex flex-wrap gap-x-4 gap-y-2 pt-6">
                  {project.id === 'portfolio' ? (
                    <Link href="/quality" className="inline-flex items-center gap-1 text-sm text-accent">
                      {t('qualityLink')}
                    </Link>
                  ) : null}
                  {project.liveUrl ? (
                    <a
                      href={project.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-sm text-accent"
                    >
                      {t('live')} <ExternalLink className="h-3.5 w-3.5" />
                      <span className="sr-only">{t('opensNew')}</span>
                    </a>
                  ) : null}
                  {project.repoUrl ? (
                    <a
                      href={project.repoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-sm text-accent"
                    >
                      {t('source')} <ExternalLink className="h-3.5 w-3.5" />
                      <span className="sr-only">{t('opensNew')}</span>
                    </a>
                  ) : null}
                </div>
              </article>
              </BentoCard>
            );
          })}
        </div>

        <details id="academic-projects" className="effect-card mt-8 sm:mt-10 rounded-[var(--radius-lg)] border border-border bg-surface p-4">
          <summary className="flex min-h-11 cursor-pointer list-none items-center font-medium text-foreground marker:content-none">
            <span className="inline-flex items-center gap-2">
              {t('academic')}
              <span className="text-faint transition group-open:rotate-180">▾</span>
            </span>
          </summary>
          <ul className="mt-4 grid gap-x-8 md:grid-cols-2 xl:grid-cols-3">
            {academic.map((project) => (
              <li key={project.id} className="flex min-w-0 flex-col gap-1 border-b border-border py-3">
                <span className="font-medium text-foreground">{project.name}</span>
                <span className="text-sm text-muted">{localize(project.tagline, locale)}</span>
              </li>
            ))}
          </ul>
        </details>
      </div>
    </section>
  );
}
