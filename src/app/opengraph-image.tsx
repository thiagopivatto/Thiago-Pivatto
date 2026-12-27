import { ImageResponse } from 'next/og';
import { getProfile } from '@/lib/profile';
import { OgCard } from '@/components/seo/OgCard';

export const runtime = 'edge';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Thiago Pivatto — Senior QA Engineer';

export default async function OgImage() {
  const profile = await getProfile('en');

  return new ImageResponse(
    (
      <OgCard
        eyebrow="Senior QA Engineer"
        title={profile.basics.name}
        description="Financial, regulated & enterprise systems · AI-assisted quality engineering"
        footer={[...profile.highlights.slice(0, 3).map((h) => h.value), 'thiagopivatto.com']}
      />
    ),
    { ...size },
  );
}
