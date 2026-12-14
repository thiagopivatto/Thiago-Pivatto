import { ImageResponse } from 'next/og';
import { getProfile } from '@/lib/profile';

export const runtime = 'edge';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function OgImage() {
  const profile = await getProfile('en');

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 64,
          background: '#120d0c',
          color: '#f4ece6',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ fontSize: 28, color: '#e0a37a', letterSpacing: 4, textTransform: 'uppercase' }}>
          Senior QA Engineer
        </div>
        <div>
          <div style={{ fontSize: 72, fontWeight: 700, lineHeight: 1.05 }}>{profile.basics.name}</div>
          <div style={{ marginTop: 16, fontSize: 28, color: '#c4b2a6', maxWidth: 900 }}>
            Financial, regulated & enterprise systems · AI-assisted quality engineering
          </div>
        </div>
        <div style={{ display: 'flex', gap: 32, fontSize: 24, color: '#e0a37a' }}>
          {profile.highlights.slice(0, 3).map((h) => (
            <div key={h.id}>{h.value}</div>
          ))}
        </div>
      </div>
    ),
    { ...size },
  );
}
