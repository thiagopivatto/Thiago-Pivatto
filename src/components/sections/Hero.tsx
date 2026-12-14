import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { Download, Github, Linkedin, MapPin } from 'lucide-react';
import type { Locale } from '@/lib/profile';
import { t as localize } from '@/lib/profile';
import type { Profile } from '@/lib/profile.schema';
import { Button } from '@/components/ui/Button';
import { LocalTime } from '@/components/ui/LocalTime';
import { PhotoTilt } from '@/components/ui/PhotoTilt';

type Props = { locale: Locale; profile: Profile; cvSizeLabel: string };

export async function Hero({ locale, profile, cvSizeLabel }: Props) {
  const t = await getTranslations({ locale, namespace: 'hero' });
  const nav = await getTranslations({ locale, namespace: 'nav' });
  const { basics, contact } = profile;

  return (
    <section className="container-page relative grid items-center gap-10 pb-12 pt-8 lg:min-h-[85vh] lg:grid-cols-12 lg:gap-12 lg:pb-16 lg:pt-10">
      <div
        aria-hidden
        className="pointer-events-none absolute right-[8%] top-[10%] h-64 w-64 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--accent)_22%,transparent),transparent_70%)] blur-2xl"
      />

      <div className="order-1 flex justify-center lg:order-2 lg:col-span-5 lg:justify-end">
        <PhotoTilt>
          <div className="relative h-[120px] w-[120px] overflow-hidden rounded-xl border border-border shadow-[0_0_0_1px_color-mix(in_srgb,var(--accent)_35%,transparent)] sm:h-[220px] sm:w-[220px] lg:h-[280px] lg:w-[280px]">
            <Image
              src={basics.photo}
              alt={basics.name}
              fill
              priority
              sizes="(max-width: 640px) 120px, (max-width: 1024px) 220px, 280px"
              className="object-cover"
            />
          </div>
        </PhotoTilt>
      </div>

      <div className="order-2 lg:order-1 lg:col-span-7">
        <p className="mb-4 text-micro font-medium uppercase tracking-[0.12em] text-faint">
          {localize(basics.eyebrow, locale)}
        </p>
        <h1 className="font-display text-[length:var(--text-display)] font-bold leading-[1.02] text-foreground">
          {basics.name}
        </h1>
        <p className="mt-3 text-lg font-medium text-foreground">{localize(basics.roleLine, locale)}</p>
        <p className="mt-1 text-muted">{localize(basics.descriptorLine, locale)}</p>
        <p className="mt-6 max-w-[34ch] text-[length:var(--text-lead)] leading-[1.55] text-muted">
          {localize(basics.hook, locale)}
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3">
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
            className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-border text-muted no-underline hover:text-foreground"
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
            className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-border text-muted no-underline hover:text-foreground"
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
          <LocalTime timezone={basics.timezone} city="São Paulo" locale={locale} />
        </p>
      </div>
    </section>
  );
}
