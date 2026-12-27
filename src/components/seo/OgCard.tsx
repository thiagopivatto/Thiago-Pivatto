import { darkTokens } from '@/lib/tokens';

export function OgCard({
  eyebrow,
  title,
  description,
  footer,
}: {
  eyebrow: string;
  title: string;
  description: string;
  footer: string[];
}) {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 64,
        backgroundColor: darkTokens.background,
        backgroundImage: `radial-gradient(circle at 90% 10%, ${darkTokens.subtle} 0%, ${darkTokens.background} 60%)`,
        color: darkTokens.text,
        fontFamily: 'sans-serif',
        borderTop: `12px solid ${darkTokens.accentSolid}`,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div
          style={{
            fontSize: 26,
            color: darkTokens.accent,
            letterSpacing: 3,
            textTransform: 'uppercase',
          }}
        >
          {eyebrow}
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 76,
            height: 76,
            borderRadius: 20,
            background: darkTokens.accentSolid,
            color: darkTokens.textOnAccent,
            fontSize: 32,
            fontWeight: 700,
          }}
        >
          TP
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div
          style={{
            fontSize: title.length > 55 ? 52 : title.length > 30 ? 60 : 76,
            fontWeight: 700,
            lineHeight: 1.08,
          }}
        >
          {title}
        </div>
        <div style={{ marginTop: 20, fontSize: 27, color: darkTokens.textSecondary, maxWidth: 1040 }}>
          {description.length > 150 ? `${description.slice(0, 147).trimEnd()}…` : description}
        </div>
      </div>
      <div style={{ display: 'flex', gap: 32, fontSize: 24, color: darkTokens.accent }}>
        {footer.map((item, index) => (
          <div key={index}>{item}</div>
        ))}
      </div>
    </div>
  );
}
