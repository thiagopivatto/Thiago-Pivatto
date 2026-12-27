import { cache } from 'react';
import profileData from '../../content/profile.json';
import {
  ProfileSchema,
  type Localized,
  type Profile,
} from './profile.schema';

export type Locale = 'en' | 'pt-br' | 'es';

export const locales: Locale[] = ['en', 'pt-br', 'es'];
export const defaultLocale: Locale = 'en';

export function isLocale(value: string): value is Locale {
  return locales.includes(value as Locale);
}

/** Validate once at module load so invalid profile.json fails the build. */
export const profile: Profile = ProfileSchema.parse(profileData);

const publicProfile: Profile = {
  ...profile,
  orgs: profile.orgs.filter((item) => !item.hidden),
  positions: profile.positions.filter((item) => !item.hidden),
  projects: profile.projects.filter((item) => !item.hidden),
  skills: profile.skills.filter((item) => !item.hidden),
  certifications: profile.certifications.filter((item) => !item.hidden),
  education: profile.education.filter((item) => !item.hidden),
  languages: profile.languages.filter((item) => !item.hidden),
  testimonials: profile.testimonials?.filter((item) => !item.hidden),
};

export const getProfile = cache(async (locale: Locale = 'en'): Promise<Profile> => {
  void locale;
  return publicProfile;
});

export function t(localized: Localized, locale: Locale): string {
  if (locale === 'en') return localized.en;
  return localized[locale] ?? localized.en;
}

export function getOrg(profileData: Profile, id: string) {
  return profileData.orgs.find((org) => org.id === id);
}

export function getCaseStudyBySlug(profileData: Profile, slug: string) {
  return profileData.caseStudies.find((c) => c.slug === slug);
}
