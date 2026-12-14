import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { Download, Github, Linkedin, MapPin } from 'lucide-react';
import type { Locale } from '@/lib/profile';
import { t as localize } from '@/lib/profile';
import type { Profile } from '@/lib/profile.schema';
import { Button } from '@/components/ui/Button';
import { PhotoTilt } from '@/components/ui/PhotoTilt';
import { BentoCard } from '@/components/ui/BentoCard';

type Props = { locale: Locale; profile: Profile; cvSizeLabel: string };

export async function Hero({ locale, profile, cvSizeLabel }: Props) {
  const t = await getTranslations({ locale, namespace: 'hero' });
  const nav = await getTranslations({ locale, namespace: 'nav' });
  const { basics, contact } = profile;

  return (
    <section className="container-page relative pb-6 pt-6 sm:pb-8 sm:pt-8">
      <div
        aria-hidden
        className="pointer-events-none absolute -left-10 top-0 h-72 w-72 rounded-full bg-[radial-gradient(circle,var(--glow),transparent_70%)] blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-8 top-24 h-64 w-64 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--accent)_18%,transparent),transparent_70%)] blur-3xl"
      />

      <div className="bento-hero grid gap-3 sm:gap-4 lg:grid-cols-12 lg:grid-rows-[auto_auto]">
        <BentoCard glow className="lg:col-span-7 lg:row-span-2 flex flex-col justify-center">
          <p className="mb-3 text-micro font-medium uppercase tracking-[0.14em] text-faint">
            {localize(basics.eyebrow, locale)}
          </p>
          <h1 className="font-display text-[length:var(--text-display)] font-bold leading-[1.05] text-foreground">
            {basics.name}
          </h1>
          <p className="mt-3 text-base font-medium text-accent sm:text-lg">
            {localize(basics.roleLine, locale)}
          </p>
          <p className="mt-1 text-sm text-muted sm:text-base">
            {localize(basics.descriptorLine, locale)}
          </p>
          <p className="mt-5 max-w-[52ch] text-[length:var(--text-lead)] leading-[1.6] text-muted">
            {localize(basics.hook, locale)}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Button href={basics.cvPdf} download="Thiago_Pivatto_Senior_QA_Engineer.pdf" variant="primary">
              <Download className="h-4 w-4" aria-hidden />
              {nav('downloadCv')}
              <span className="font-mono text-xs opacity-80">
                {cvSizeLabel} · {t('pdf')}
              </span>
            </Button>
            <Button href="#contact" variant="secondary">
              {t('getInTouch')}
            </Button>
            <a
              href={contact.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-border text-muted no-underline transition hover:border-accent hover:text-foreground"
              aria-label="LinkedIn"
              title="LinkedIn"
            >
              <Linkedin className="h-4 w-4" />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
            <a
              href={contact.github}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-border text-muted no-underline transition hover:border-accent hover:text-foreground"
              aria-label="GitHub"
              title="GitHub"
            >
              <Github className="h-4 w-4" />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </div>

          <p className="mt-6 flex flex-wrap items-center gap-2 text-sm text-muted">
            <MapPin className="h-4 w-4 text-faint" aria-hidden />
            <span>{basics.location}</span>
            <span aria-hidden>·</span>
            <span>{localize(basics.contractModel, locale)}</span>
          </p>
        </BentoCard>

        <BentoCard className="overflow-hidden p-2 sm:p-3 lg:col-span-5 lg:row-span-2">
          <PhotoTilt>
            <div className="relative mx-auto aspect-square w-full max-w-[280px] overflow-hidden rounded-[calc(var(--radius-lg)-6px)] sm:max-w-none">
              <Image
                src={basics.photo}
                alt={basics.name}
                fill
                priority
                sizes="(max-width: 1024px) 280px, 420px"
                className="object-cover object-top"
              />
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,transparent_40%,rgba(7,7,11,0.35))]"
              />
            </div>
          </PhotoTilt>
        </BentoCard>
      </div>
    </section>
  );
}
