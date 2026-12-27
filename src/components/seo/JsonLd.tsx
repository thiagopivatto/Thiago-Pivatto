import type { Locale } from '@/lib/profile';
import type { Profile } from '@/lib/profile.schema';
import { localizedUrl, serializeJsonLd } from '@/lib/seo';

export function JsonLd({ locale, profile }: { locale: Locale; profile: Profile }) {
  const person = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: profile.basics.name,
    jobTitle: 'Senior QA Engineer',
    url: 'https://thiagopivatto.com',
    image: `https://thiagopivatto.com${profile.basics.photo}`,
    sameAs: [profile.contact.linkedin, profile.contact.github],
    knowsLanguage: profile.languages.map((l) => l.name.en),
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'São Paulo',
      addressCountry: 'BR',
    },
    alumniOf: profile.education.map((e) => ({
      '@type': 'CollegeOrUniversity',
      name: e.school,
    })),
    knowsAbout: profile.skills
      .filter((s) => s.level === 'professional')
      .slice(0, 12)
      .map((s) => s.name),
  };

  const page = {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    url: localizedUrl(locale),
    inLanguage: locale === 'pt-br' ? 'pt-BR' : locale,
    dateModified: profile.meta.syncedAt,
    mainEntity: person,
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(person) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(page) }} />
    </>
  );
}
