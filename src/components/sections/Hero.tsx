import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { Download, Github, Linkedin, MapPin } from 'lucide-react';
import type { Locale } from '@/lib/profile';
import { t as localize } from '@/lib/profile';
import type { Profile } from '@/lib/profile.schema';
import { Button } from '@/components/ui/Button';
import { translateLabel } from '@/lib/content-translations';
import { PhotoTilt } from '@/components/ui/PhotoTilt';
import { BentoCard } from '@/components/ui/BentoCard';

type Props = { locale: Locale; profile: Profile; cvSizeLabel: string };

export async function Hero({ locale, profile, cvSizeLabel }: Props) {
  const t = await getTranslations({ locale, namespace: 'hero' });
  const nav = await getTranslations({ locale, namespace: 'nav' });
  const common = await getTranslations({ locale, namespace: 'common' });
  const { basics, contact } = profile;

  return (
    <section className="container-page relative isolate pb-4 pt-4 sm:pb-8 sm:pt-8">
      <div className="bento-hero grid">
        <BentoCard glow className="hero-card flex flex-col justify-center !p-4 sm:!p-7 md:!p-9 lg:!p-12">
          <div aria-hidden className="hero-grid pointer-events-none absolute inset-0" />
          <div aria-hidden className="hero-aurora pointer-events-none absolute inset-0" />

          <div className="relative z-10 grid min-w-0 gap-6 lg:grid-cols-12 lg:items-center lg:gap-12">
            <div className="min-w-0 lg:col-span-8">
              <p className="hero-enter mb-4 inline-flex max-w-full items-center gap-2 rounded-full border border-border bg-surface/70 px-3 py-1.5 text-micro font-medium uppercase tracking-[0.1em] text-faint">
                <span aria-hidden className="status-dot" />
                <span>{localize(basics.eyebrow, locale)}</span>
              </p>

              <div className="hero-enter hero-delay-1 flex min-w-0 items-center gap-3 sm:gap-5">
                <div className="hero-avatar shrink-0">
                  <PhotoTilt>
                    <div className="relative aspect-square w-full overflow-hidden rounded-full bg-surface-elevated">
                      <Image
                        src={basics.photo}
                        alt={basics.name}
                        fill
                        priority
                        sizes="(max-width: 640px) 64px, (max-width: 1024px) 88px, 112px"
                        className="object-cover object-center"
                      />
                    </div>
                  </PhotoTilt>
                </div>
                <div className="min-w-0">
                  <h1 className="hero-name font-display font-bold leading-[1.08]">
                    {basics.name}
                  </h1>
                  <p className="mt-1 text-sm font-medium text-accent sm:mt-2 sm:text-lg">
                    {localize(basics.roleLine, locale)}
                  </p>
                </div>
              </div>

              <p className="hero-enter hero-delay-2 mt-5 text-base font-medium text-foreground sm:text-xl">
                {localize(basics.descriptorLine, locale)}
              </p>
              <p className="hero-enter hero-delay-2 mt-3 max-w-[80ch] text-[length:var(--text-lead)] leading-[1.65] text-muted">
                {localize(basics.hook, locale)}
              </p>
            </div>

            <div className="hero-enter hero-delay-3 min-w-0 border-t border-border pt-5 lg:col-span-4 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
              <div className="hero-actions flex flex-wrap items-center gap-2.5 sm:gap-3 lg:flex-col lg:items-stretch">
                <Button href={basics.cvPdf} download="Thiago_Pivatto_Senior_QA_Engineer.pdf" variant="primary">
                  <Download className="h-4 w-4 shrink-0" aria-hidden />
                  {nav('downloadCv')}
                  <span className="font-mono text-xs">
                    {cvSizeLabel} · {t('pdf')}
                  </span>
                </Button>
                <Button href="#contact" variant="secondary">
                  {t('getInTouch')}
                </Button>
                <div className="flex gap-2.5 sm:gap-3">
                  <a
                    href={contact.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ui-button inline-flex h-11 min-w-11 flex-1 items-center justify-center gap-2 rounded-md border border-border px-3 text-sm text-muted no-underline transition hover:border-accent hover:text-foreground"
                    aria-label={`LinkedIn ${common('opensNew')}`}
                    title="LinkedIn"
                  >
                    <Linkedin className="h-4 w-4" />
                    <span className="lg:inline" aria-hidden>LinkedIn</span>
                    <span className="sr-only"> {common('opensNew')}</span>
                  </a>
                  <a
                    href={contact.github}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ui-button inline-flex h-11 min-w-11 flex-1 items-center justify-center gap-2 rounded-md border border-border px-3 text-sm text-muted no-underline transition hover:border-accent hover:text-foreground"
                    aria-label={`GitHub ${common('opensNew')}`}
                    title="GitHub"
                  >
                    <Github className="h-4 w-4" />
                    <span aria-hidden>GitHub</span>
                    <span className="sr-only"> {common('opensNew')}</span>
                  </a>
                </div>
              </div>

              <p className="mt-5 flex flex-wrap items-center gap-2 text-sm text-muted">
                <MapPin className="h-4 w-4 shrink-0 text-faint" aria-hidden />
                <span>{translateLabel(basics.location, locale)}</span>
                <span aria-hidden>·</span>
                <span>{localize(basics.contractModel, locale)}</span>
              </p>
            </div>
          </div>
        </BentoCard>
      </div>
    </section>
  );
}
