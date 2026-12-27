import { getTranslations } from 'next-intl/server';
import { CalendarDays, ExternalLink, Github, Linkedin } from 'lucide-react';
import type { Locale } from '@/lib/profile';
import type { Profile } from '@/lib/profile.schema';
import { ContactForm } from '@/components/sections/ContactForm';
import { Button } from '@/components/ui/Button';
import { CopyEmailButton } from '@/components/ui/CopyEmailButton';
import { BentoCard } from '@/components/ui/BentoCard';
import { Link } from '@/i18n/navigation';
import { privacyContent } from '@/lib/privacy';

export async function Contact({ locale, profile }: { locale: Locale; profile: Profile }) {
  const t = await getTranslations({ locale, namespace: 'contact' });

  return (
    <section id="contact" className="section-y scroll-mt-20">
      <div className="container-page grid gap-4 lg:grid-cols-2 lg:gap-5">
        <BentoCard glow>
          <p className="text-micro font-medium uppercase tracking-[0.12em] text-faint">{t('eyebrow')}</p>
          <h2 className="mt-4 font-display text-[length:var(--text-h2)] font-semibold">{t('title')}</h2>
          <p className="mt-4 max-w-xl text-muted">{t('intro')}</p>

          <div className="mt-6 flex min-w-0 flex-wrap items-center gap-3 sm:mt-8">
            <a
              href={`mailto:${profile.contact.email}`}
              className="min-w-0 max-w-full break-all font-mono text-sm text-foreground no-underline hover:text-accent"
            >
              {profile.contact.email}
            </a>
            <CopyEmailButton email={profile.contact.email} copyLabel={t('copyEmail')} copiedLabel={t('emailCopied')} />
          </div>

          {profile.contact.calendly ? (
            <div id="schedule" className="mt-6 scroll-mt-20">
              <Button
                href={profile.contact.calendly}
                target="_blank"
                variant="primary"
                className="w-full no-underline sm:w-auto"
              >
                <CalendarDays className="h-4 w-4 shrink-0" aria-hidden />
                {t('scheduleCta')}
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
                <span className="sr-only">{t('scheduleNewTab')}</span>
              </Button>
            </div>
          ) : null}

          <div className="mt-4 flex flex-wrap gap-3">
            <a
              href={profile.contact.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-md border border-border px-3 text-sm text-muted no-underline hover:text-foreground"
              aria-label="LinkedIn"
            >
              <Linkedin className="h-4 w-4" /> LinkedIn
            </a>
            <a
              href={profile.contact.github}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-md border border-border px-3 text-sm text-muted no-underline hover:text-foreground"
              aria-label="GitHub"
            >
              <Github className="h-4 w-4" /> GitHub
            </a>
          </div>

          <div className="mt-8">
            <p className="text-xs uppercase tracking-wide text-faint">{t('openTo')}</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {profile.basics.openToRoles.map((role) => (
                <li key={role} className="rounded-full border border-border px-3 py-1 text-sm text-muted">
                  {role}
                </li>
              ))}
            </ul>
          </div>
        </BentoCard>

        <BentoCard className="!p-0 overflow-hidden">
          <ContactForm
            labels={{
              name: t('name'),
              email: t('email'),
              company: t('company'),
              companyOptional: t('companyOptional'),
              message: t('message'),
              send: t('send'),
              sending: t('sending'),
              success: t.raw('success') as string,
              error: t('error', { email: profile.contact.email }),
              charCount: t('charCount', { count: '{count}', max: '{max}' }),
              errorsSummary: t('errorsSummary'),
              validation: {
                name: t('validation.name'),
                email: t('validation.email'),
                company: t('validation.company'),
                message: t('validation.message'),
                form: t('validation.form'),
              },
              submissionErrors: {
                too_fast: t('submissionErrors.too_fast'),
                rate_limited: t('submissionErrors.rate_limited'),
                bot_check_failed: t('submissionErrors.bot_check_failed'),
                payload_too_large: t('submissionErrors.payload_too_large'),
                validation_error: t('submissionErrors.validation_error'),
              },
            }}
            turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
          />
          <p className="px-5 pb-5 text-xs leading-relaxed text-muted sm:px-6 sm:pb-6">
            {privacyContent[locale].notice}{' '}
            <Link href="/privacy" className="text-accent underline underline-offset-2">
              {privacyContent[locale].title.toLowerCase()}
            </Link>
            .
          </p>
        </BentoCard>
      </div>
    </section>
  );
}
