import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { getProfile, isLocale } from '@/lib/profile';
import { privacyContent } from '@/lib/privacy';
import { pageMetadata } from '@/lib/seo';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const content = privacyContent[locale];
  return pageMetadata({
    locale,
    path: '/privacy',
    title: `${content.title} — Thiago Pivatto`,
    description: content.description,
  });
}

export default async function PrivacyPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const profile = await getProfile(locale);
  const content = privacyContent[locale];

  return (
    <article className="container-page section-y">
      <div className="max-w-3xl">
        <h1 className="font-display text-[length:var(--text-h2)] font-semibold">{content.title}</h1>
        <p className="mt-3 font-mono text-xs text-faint">{content.updated}</p>
        <p className="mt-6 leading-relaxed text-muted">{content.intro}</p>
        <div className="mt-10 space-y-8">
          {content.sections.map((section) => (
            <section key={section.title}>
              <h2 className="font-display text-xl font-semibold text-foreground">{section.title}</h2>
              <p className="mt-3 leading-relaxed text-muted">{section.body}</p>
            </section>
          ))}
        </div>
        <p className="mt-10 border-t border-border pt-6">
          <a
            href={`mailto:${profile.contact.email}`}
            className="break-all font-mono text-sm text-accent hover:underline"
          >
            {profile.contact.email}
          </a>
        </p>
      </div>
    </article>
  );
}
