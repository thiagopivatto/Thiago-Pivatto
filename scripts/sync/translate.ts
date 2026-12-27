import type { Localized, Profile } from '../../src/lib/profile.schema';
import type { SyncState } from './common';

function localizedFields(profile: Profile): Localized[] {
  const fields: Localized[] = [];
  for (const p of profile.positions) {
    if (p.source === 'linkedin-public') fields.push(...p.bullets);
  }
  for (const p of profile.projects) {
    if (p.category === 'featured') fields.push(p.tagline, p.description);
  }
  for (const e of profile.education) fields.push(e.degree);
  for (const l of profile.languages) fields.push(l.name);
  return fields;
}

export async function translateChanges(
  profile: Profile,
  before: Profile,
  state: SyncState,
  report: string[],
  options: { apiKey?: string; fetch?: typeof fetch } = {},
): Promise<void> {
  const previous = new Set(localizedFields(before).map((f) => JSON.stringify(f)));
  const pending = new Set(state.pendingTranslations || []);
  const fields = localizedFields(profile);

  for (const field of fields) {
    if (!previous.has(JSON.stringify(field)) && (!field['pt-br'] || !field.es)) {
      pending.add(field.en);
    }
  }

  const apiKey = options.apiKey;
  const request = options.fetch ?? fetch;
  const cache = new Map<string, Localized>();

  for (const text of Array.from(pending)) {
    const targets = fields.filter((f) => f.en === text && (!f['pt-br'] || !f.es));
    if (!targets.length) {
      pending.delete(text);
      continue;
    }
    if (!apiKey) continue;

    try {
      let translated = cache.get(text);
      if (!translated) {
        const result: Localized = { en: text };
        let detected: string | undefined;
        const base = apiKey.endsWith(':fx') ? 'https://api-free.deepl.com' : 'https://api.deepl.com';
        const translate = async (target: string) => {
          const res = await request(`${base}/v2/translate`, {
            method: 'POST',
            headers: {
              Authorization: `DeepL-Auth-Key ${apiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ text: [text], target_lang: target }),
            signal: AbortSignal.timeout(20000),
          });
          if (!res.ok) throw new Error(`Translation service returned HTTP ${res.status}.`);
          const body = (await res.json()) as {
            translations?: { text: string; detected_source_language?: string }[];
          };
          const item = body.translations?.[0];
          if (!item?.text) throw new Error('Translation service returned an empty response.');
          detected ||= item.detected_source_language;
          return item.text;
        };

        result['pt-br'] = await translate('PT-BR');
        result.es = await translate('ES');
        if (detected && detected !== 'EN') result.en = await translate('EN-US');
        translated = result;
        cache.set(text, translated);
      }
      for (const target of targets) {
        target.en = translated.en;
        for (const locale of ['pt-br', 'es'] as const) {
          if (!target[locale] && translated[locale]) target[locale] = translated[locale];
        }
      }
      pending.delete(text);
    } catch (error) {
      report.push(
        `! Translation failed; original text retained: ${error instanceof Error ? error.message : String(error)}`,
      );
      break;
    }
  }

  if (pending.size) {
    state.pendingTranslations = Array.from(pending);
    if (!apiKey) report.push(`! ${pending.size} text(s) use the original language because no translation key is configured.`);
  } else {
    delete state.pendingTranslations;
  }
}
