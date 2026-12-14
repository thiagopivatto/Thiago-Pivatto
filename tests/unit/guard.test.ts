import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ProfileSchema } from '../../src/lib/profile.schema';
import { runProfileGuards } from '../../src/lib/guard';

const root = join(process.cwd());

describe('profile guards', () => {
  it('validates profile.json and passes truth/metric guards', () => {
    const raw = JSON.parse(readFileSync(join(root, 'content/profile.json'), 'utf8'));
    const profile = ProfileSchema.parse(raw);

    let translations: Record<string, unknown> = {};
    for (const locale of ['pt-br', 'es'] as const) {
      try {
        translations[locale] = JSON.parse(
          readFileSync(join(root, `content/i18n/${locale}.json`), 'utf8'),
        );
      } catch {
        // i18n files may land in a later milestone
      }
    }

    const errors = runProfileGuards(profile, translations);
    expect(errors, errors.join('\n')).toEqual([]);
  });
});
