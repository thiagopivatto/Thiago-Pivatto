import { setRequestLocale } from 'next-intl/server';
import { statSync } from 'node:fs';
import { join } from 'node:path';
import { getProfile, type Locale } from '@/lib/profile';
import { Hero } from '@/components/sections/Hero';
import { ProofStrip } from '@/components/sections/ProofStrip';
import { LogoRail } from '@/components/sections/LogoRail';
import { Experience } from '@/components/sections/Experience';
import { CaseStudies } from '@/components/sections/CaseStudies';
import { Projects } from '@/components/sections/Projects';
import { Skills } from '@/components/sections/Skills';
import { AiAssisted } from '@/components/sections/AiAssisted';
import { Education } from '@/components/sections/Education';
import { Testimonials } from '@/components/sections/Testimonials';
import { Contact } from '@/components/sections/Contact';
import { JsonLd } from '@/components/seo/JsonLd';

function cvSizeLabel(cvPath: string): string {
  try {
    const absolute = join(process.cwd(), 'public', cvPath.replace(/^\//, ''));
    const bytes = statSync(absolute).size;
    const kb = Math.max(1, Math.round(bytes / 1024));
    return kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;
  } catch {
    return 'PDF';
  }
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const profile = await getProfile(locale);

  return (
    <>
      <JsonLd locale={locale} profile={profile} />
      <Hero locale={locale} profile={profile} cvSizeLabel={cvSizeLabel(profile.basics.cvPdf)} />
      <ProofStrip locale={locale} profile={profile} />
      <LogoRail locale={locale} profile={profile} />
      <Experience locale={locale} profile={profile} />
      <CaseStudies locale={locale} profile={profile} />
      <Projects locale={locale} profile={profile} />
      <Skills locale={locale} profile={profile} />
      <AiAssisted locale={locale} profile={profile} />
      <Testimonials locale={locale} profile={profile} />
      <Education locale={locale} profile={profile} />
      <Contact locale={locale} profile={profile} />
    </>
  );
}
