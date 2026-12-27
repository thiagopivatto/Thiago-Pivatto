import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { HttpsUrlSchema, ProfileSchema } from '../../src/lib/profile.schema';
import { buildCsp } from '../../src/lib/csp';
import { pageMetadata } from '../../src/lib/seo';

const root = process.cwd();
const read = (file: string) => readFileSync(join(root, file), 'utf8');

function keys(value: unknown, prefix = ''): string[] {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return Object.entries(value).flatMap(([key, child]) =>
      keys(child, prefix ? `${prefix}.${key}` : key),
    );
  }
  return [prefix];
}

describe('maintenance checks', () => {
  it('accepts only https profile links', () => {
    expect(HttpsUrlSchema.safeParse('https://example.com/path').success).toBe(true);
    for (const value of [
      'http://example.com',
      'javascript:alert(1)',
      'data:text/html,test',
      'https://user:password@example.com',
    ]) {
      expect(HttpsUrlSchema.safeParse(value).success, value).toBe(false);
    }
    expect(ProfileSchema.safeParse(JSON.parse(read('content/profile.json'))).success).toBe(true);
  });

  it('builds a nonce-based script policy', () => {
    const csp = buildCsp('abc123');
    const scripts = csp.split(';').map((s) => s.trim()).find((s) => s.startsWith('script-src '))!;
    expect(scripts).toContain("'nonce-abc123'");
    expect(scripts).not.toContain("'unsafe-inline'");
  });

  it('keeps generated CSS colors consistent with the shared palette', async () => {
    const { renderTokens } = await import('../../scripts/generate-tokens.mjs');
    const css = read('src/styles/tokens.css').replace(/\r\n/g, '\n');
    const colors = JSON.parse(read('src/lib/colors.json'));
    expect(renderTokens(css, colors)).toBe(css);
  });

  it('has the same translation keys in every language', () => {
    const en = keys(JSON.parse(read('content/i18n/en.json'))).sort();
    for (const locale of ['pt-br', 'es']) {
      expect(keys(JSON.parse(read(`content/i18n/${locale}.json`))).sort()).toEqual(en);
    }
  });

  it('creates localized canonical URLs', () => {
    const metadata = pageMetadata({
      locale: 'pt-br',
      path: '/privacy',
      title: 'Privacidade',
      description: 'Descrição',
    });
    expect(metadata.alternates?.canonical).toBe('https://thiagopivatto.com/pt-br/privacy');
    expect(metadata.alternates?.languages?.es).toBe('https://thiagopivatto.com/es/privacy');
  });

  it('reports actual quality results without inventing missing data', async () => {
    const { buildQualityReport } = await import('../../scripts/quality-report.mjs');
    const empty = buildQualityReport({});
    expect(empty.status).toBe('pending');
    expect(empty.lighthouse).toBeUndefined();
    expect(empty.axeViolations).toBeUndefined();

    const failed = buildQualityReport({
      steps: { lint: { outcome: 'failure' }, unit: { outcome: 'success' } },
    });
    expect(failed.status).toBe('fail');
    expect(failed.checks.lint).toBe('fail');

    const passed = buildQualityReport({
      steps: Object.fromEntries(
        ['lint', 'typecheck', 'unit', 'build', 'e2e', 'lighthouse'].map((name) => [
          name,
          { outcome: 'success' },
        ]),
      ),
      unit: {
        testResults: [
          {
            name: '/repo/tests/unit/guard.test.ts',
            assertionResults: [{ title: 'validates profile.json and passes truth/metric guards', status: 'passed' }],
          },
        ],
      },
      e2e: {
        categories: { a11y: 'pass', visual: 'pass', links: 'pass', performance: 'pass' },
        axeViolations: 0,
      },
      lighthouse: { passed: true, scores: { performance: 91 } },
    });
    expect(passed.status).toBe('pass');
    expect(passed.lighthouse).toEqual({ performance: 91 });
  });

  it('detects secrets before committing', async () => {
    const { findSecret } = await import('../../scripts/pre-commit.mjs');
    expect(findSecret('.env', 'A=B')).toBe('environment file');
    expect(findSecret('.env.example', 'A=')).toBeNull();
    expect(findSecret('src/a.ts', 'ghp_' + 'a'.repeat(36))).toBe('GitHub token');
    expect(findSecret('src/a.ts', 'const value = 1;')).toBeNull();
  });
});
