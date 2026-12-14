import { describe, expect, it } from 'vitest';
import {
  bodyPairs,
  contrastRatio,
  darkTokens,
  largeTextPairs,
  lightTokens,
} from '../../src/lib/tokens';

describe('theme contrast matrix', () => {
  for (const [name, tokens] of [
    ['dark', darkTokens],
    ['light', lightTokens],
  ] as const) {
    it(`${name} body pairs meet 4.5:1`, () => {
      for (const [fg, bg] of bodyPairs) {
        const ratio = contrastRatio(tokens[fg], tokens[bg]);
        expect(ratio, `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
    });

    it(`${name} large-text / UI pairs meet 3:1`, () => {
      for (const [fg, bg] of largeTextPairs) {
        const ratio = contrastRatio(tokens[fg], tokens[bg]);
        expect(ratio, `${fg} on ${bg}`).toBeGreaterThanOrEqual(3);
      }
    });
  }
});
