import { getTranslations } from 'next-intl/server';
import { ChevronDown, ExternalLink, Quote } from 'lucide-react';
import { t as localize, type Locale } from '@/lib/profile';
import type { Profile } from '@/lib/profile.schema';
import { BentoCard } from '@/components/ui/BentoCard';

export async function Testimonials({ locale, profile }: { locale: Locale; profile: Profile }) {
  const testimonials = profile.testimonials ?? [];
  if (!testimonials.length) return null;

  const t = await getTranslations({ locale, namespace: 'testimonials' });
  const common = await getTranslations({ locale, namespace: 'common' });

  return (
    <section id="testimonials" className="section-y scroll-mt-20">
      <div className="container-page">
        <p className="text-micro font-medium uppercase tracking-[0.12em] text-faint">{t('eyebrow')}</p>
        <h2 className="mt-4 font-display text-[length:var(--text-h2)] font-semibold text-foreground">
          {t('title')}
        </h2>

        <div className="mt-8 grid items-stretch gap-4 sm:mt-12 md:grid-cols-2">
          {testimonials.map((item) => {
            const paragraphs = localize(item.text, locale)
              .split(/\n+/)
              .map((p) => p.trim())
              .filter(Boolean);
            const [first, ...rest] = paragraphs;
            const initials = item.author
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((part) => part[0])
              .join('')
              .toUpperCase();

            return (
              <BentoCard key={item.id}>
                <figure>
                  <Quote className="h-7 w-7 text-accent" aria-hidden />
                  <blockquote className="mt-4 space-y-3 leading-relaxed text-muted">
                    <p>{first}</p>
                  </blockquote>
                  {rest.length > 0 ? (
                    <details className="testimonial-details mt-3">
                      <summary className="inline-flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-md text-sm font-medium text-accent [&::-webkit-details-marker]:hidden">
                        <span className="testimonial-more">{t('expand')}</span>
                        <span className="testimonial-less">{t('collapse')}</span>
                        <ChevronDown className="testimonial-chevron h-4 w-4 transition-transform" aria-hidden />
                      </summary>
                      <blockquote className="mt-3 space-y-3 leading-relaxed text-muted">
                        {rest.map((paragraph, index) => (
                          <p key={index}>{paragraph}</p>
                        ))}
                      </blockquote>
                    </details>
                  ) : null}
                  <figcaption className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        aria-hidden
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent-solid text-sm font-semibold text-on-accent"
                      >
                        {initials}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-foreground">{item.author}</p>
                        {item.role ? (
                          <p className="text-sm text-muted">{localize(item.role, locale)}</p>
                        ) : null}
                      </div>
                    </div>
                    {item.url ? (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-10 items-center gap-1.5 text-sm text-accent hover:underline"
                      >
                        {t('view')}
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                        <span className="sr-only"> {common('opensNew')}</span>
                      </a>
                    ) : null}
                  </figcaption>
                </figure>
              </BentoCard>
            );
          })}
        </div>

        <a
          href={profile.contact.linkedin}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-6 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-accent hover:underline"
        >
          {t('more')}
          <ExternalLink className="h-4 w-4" aria-hidden />
          <span className="sr-only"> {common('opensNew')}</span>
        </a>
      </div>
    </section>
  );
}
