export const darkTokens = {
  background: '#120d0c',
  surface: '#1b1413',
  elevated: '#241a17',
  subtle: '#2b201c',
  border: '#33211a',
  borderStrong: '#4a3128',
  text: '#f4ece6',
  textSecondary: '#c4b2a6',
  textTertiary: '#a89284',
  accent: '#e0a37a',
  accentHover: '#f0b98f',
  textOnAccent: '#1b1413',
  success: '#7fc8a9',
  warning: '#e8c46a',
  danger: '#ef8b7a',
  focus: '#f0b98f',
} as const;

export const lightTokens = {
  background: '#faf6f2',
  surface: '#ffffff',
  elevated: '#f4ede6',
  subtle: '#efe6dd',
  border: '#e6d9cd',
  borderStrong: '#d3c0ae',
  text: '#1b1413',
  textSecondary: '#4d3b33',
  textTertiary: '#6f5a4e',
  accent: '#a5582f',
  accentHover: '#8c4824',
  textOnAccent: '#ffffff',
  success: '#2f7d5b',
  warning: '#8a6a12',
  danger: '#b4432f',
  focus: '#a5582f',
} as const;

export type ThemeTokens = typeof darkTokens;

/** Relative luminance per WCAG 2.2 */
export function relativeLuminance(hex: string): number {
  const raw = hex.replace('#', '');
  const n = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw;
  const channels = [0, 2, 4].map((i) => {
    const v = parseInt(n.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}

export function contrastRatio(foreground: string, background: string): number {
  const l1 = relativeLuminance(foreground);
  const l2 = relativeLuminance(background);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export const bodyPairs: Array<[keyof ThemeTokens, keyof ThemeTokens]> = [
  ['text', 'background'],
  ['text', 'surface'],
  ['text', 'elevated'],
  ['textSecondary', 'background'],
  ['textSecondary', 'surface'],
  ['textTertiary', 'background'],
  ['textOnAccent', 'accent'],
];

export const largeTextPairs: Array<[keyof ThemeTokens, keyof ThemeTokens]> = [
  ['textTertiary', 'surface'],
  ['accent', 'background'],
];
