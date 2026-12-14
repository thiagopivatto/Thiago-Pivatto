export const darkTokens = {
  background: '#07070b',
  surface: '#121218',
  elevated: '#1a1a24',
  subtle: '#22222e',
  border: '#2a2a38',
  borderStrong: '#3d3d52',
  text: '#f4f2ff',
  textSecondary: '#b7b3c9',
  textTertiary: '#8b87a0',
  accent: '#8b5cf6',
  accentHover: '#a78bfa',
  textOnAccent: '#ffffff',
  success: '#34d399',
  warning: '#fbbf24',
  danger: '#f87171',
  focus: '#a78bfa',
} as const;

export const lightTokens = {
  background: '#f6f4fb',
  surface: '#ffffff',
  elevated: '#f3f0fa',
  subtle: '#ebe7f5',
  border: '#ddd6ef',
  borderStrong: '#c4b8e4',
  text: '#14121c',
  textSecondary: '#4a455c',
  textTertiary: '#6d6780',
  accent: '#6d28d9',
  accentHover: '#5b21b6',
  textOnAccent: '#ffffff',
  success: '#059669',
  warning: '#b45309',
  danger: '#dc2626',
  focus: '#6d28d9',
} as const;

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
  ['textOnAccent', 'accent'],
];

export const largeTextPairs: Array<[keyof ThemeTokens, keyof ThemeTokens]> = [
  ['textTertiary', 'surface'],
  ['accent', 'background'],
];
