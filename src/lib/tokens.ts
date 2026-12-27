import colors from './colors.json';

export const darkTokens = colors.dark;
export const lightTokens = colors.light;

export type ThemeTokens = typeof darkTokens;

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
  ['textOnAccent', 'accentSolid'],
  ['textOnAccent', 'accentSolidHover'],
  ['accent', 'background'],
  ['accent', 'surface'],
  ['textTertiary', 'surface'],
  ['textTertiary', 'elevated'],
  ['textTertiary', 'subtle'],
  ['success', 'surface'],
  ['danger', 'surface'],
];

export const largeTextPairs: Array<[keyof ThemeTokens, keyof ThemeTokens]> = [
  ['textTertiary', 'surface'],
  ['accent', 'background'],
];
