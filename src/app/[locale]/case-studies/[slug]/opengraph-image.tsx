import { ImageResponse } from 'next/og';
import { getCaseStudyBySlug, getProfile, isLocale, t as localize } from '@/lib/profile';
import { OgCard } from '@/components/seo/OgCard';

export const alt = 'Thiago Pivatto — Case study';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function CaseStudyOgImage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale: raw, slug } = await params;
  const locale = isLocale(raw) ? raw : 'en';
  const profile = await getProfile(locale);
  const study = getCaseStudyBySlug(profile, slug);
  if (!study) return new Response('Not found', { status: 404 });

  const eyebrow = locale === 'pt-br' ? 'Estudo de caso' : locale === 'es' ? 'Estudio de caso' : 'Case study';

  return new ImageResponse(
    (
      <OgCard
        eyebrow={eyebrow}
        title={localize(study.title, locale)}
        description={localize(study.summary, locale)}
        footer={[profile.basics.name, 'thiagopivatto.com']}
      />
    ),
    { ...size },
  );
}
