import type { Localized, Profile } from '../../src/lib/profile.schema';
import { errorMessage, type SyncState } from './common';
import { locksFor, type Collection } from './locks';

export type TranslationConfig = {
  deeplKey?: string;
  googleKey?: string;
  libreUrl?: string;
  libreKey?: string;
  myMemory?: boolean;
  myMemoryEmail?: string;
  provider?: string;
};

export function translationConfigFromEnv(env: Record<string, string | undefined> = process.env): TranslationConfig {
  return {
    deeplKey: env.DEEPL_API_KEY || undefined,
    googleKey: env.GOOGLE_TRANSLATE_API_KEY || undefined,
    libreUrl: env.LIBRETRANSLATE_URL || undefined,
    libreKey: env.LIBRETRANSLATE_API_KEY || undefined,
    myMemory: env.TRANSLATION_PROVIDER === 'mymemory' || env.MYMEMORY_TRANSLATION_ENABLED === 'true',
    myMemoryEmail: env.MYMEMORY_EMAIL || undefined,
    provider: env.TRANSLATION_PROVIDER || undefined,
  };
}

type Field = { value: Localized; locks: string[] };

function localizedFields(profile: Profile): Field[] {
  const fields: Field[] = [];
  const add = (collection: Collection, item: object, name: string) => {
    const record = item as Record<string, unknown>;
    const locks = locksFor(profile, collection, record);
    const value = record[name];
    const values = Array.isArray(value) ? value : [value];
    values.forEach((v, index) => {
      if (!v || typeof v !== 'object') return;
      const path = Array.isArray(value) ? `${name}.${index}` : name;
      const relevant: string[] = [];
      for (const lock of locks) {
        if (lock === '*' || lock === name || lock === path) relevant.push('*');
        else if (lock.startsWith(`${path}.`)) relevant.push(lock.slice(path.length + 1));
        else if (Array.isArray(value) && lock.startsWith(`${name}.`) && !/^[^.]+\.\d+/.test(lock)) {
          // Support bullets.en as a lock on that language across all bullets.
          relevant.push(lock.slice(name.length + 1));
        }
      }
      fields.push({ value: v as Localized, locks: relevant });
    });
  };
  for (const p of profile.positions) {
    if (p.source === 'linkedin-public' || p.source === 'linkedin-export') add('positions', p, 'bullets');
  }
  for (const p of profile.projects) {
    if (p.category === 'featured' && !p.hidden) {
      add('projects', p, 'tagline');
      add('projects', p, 'description');
    }
  }
  for (const e of profile.education) add('education', e, 'degree');
  for (const l of profile.languages) add('languages', l, 'name');
  for (const t of profile.testimonials || []) add('testimonials', t, 'text');
  return fields;
}

type Provider = {
  name: string;
  translate: (text: string) => Promise<Localized>;
};

async function responseJson<T>(response: Response, provider: string): Promise<T> {
  if (!response.ok) throw new Error(`${provider} translation service returned HTTP ${response.status}.`);
  return (await response.json()) as T;
}

function required(value: unknown, provider: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`${provider} translation service returned an empty response.`);
  }
  return value;
}

function decodeEntities(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function providers(config: TranslationConfig, request: typeof fetch): Provider[] {
  const result: Provider[] = [];
  const post = (url: string, body: unknown, headers: Record<string, string> = {}) =>
    request(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    });

  if (config.deeplKey) {
    const apiKey = config.deeplKey;
    result.push({
      name: 'deepl',
      translate: async (text) => {
        const base = apiKey.endsWith(':fx') ? 'https://api-free.deepl.com' : 'https://api.deepl.com';
        let detected: string | undefined;
        const translate = async (target: string) => {
          const res = await post(
            `${base}/v2/translate`,
            { text: [text], target_lang: target },
            { Authorization: `DeepL-Auth-Key ${apiKey}` },
          );
          const body = await responseJson<{
            translations?: { text: string; detected_source_language?: string }[];
          }>(res, 'DeepL');
          const item = body.translations?.[0];
          detected ||= item?.detected_source_language;
          return required(item?.text, 'DeepL');
        };
        const out: Localized = { en: text };
        out['pt-br'] = await translate('PT-BR');
        out.es = await translate('ES');
        if (detected && detected.toUpperCase() !== 'EN') out.en = await translate('EN-US');
        return out;
      },
    });
  }

  if (config.googleKey) {
    result.push({
      name: 'google',
      translate: async (text) => {
        let detected: string | undefined;
        const translate = async (target: string) => {
          const res = await post(
            'https://translation.googleapis.com/language/translate/v2',
            { q: text, target, format: 'text' },
            { 'X-Goog-Api-Key': config.googleKey! },
          );
          const body = await responseJson<{
            data?: { translations?: { translatedText?: string; detectedSourceLanguage?: string }[] };
          }>(res, 'Google');
          const item = body.data?.translations?.[0];
          detected ||= item?.detectedSourceLanguage;
          return decodeEntities(required(item?.translatedText, 'Google'));
        };
        const out: Localized = { en: text };
        out['pt-br'] = await translate('pt-BR');
        out.es = await translate('es');
        if (detected && detected.toLowerCase() !== 'en') out.en = await translate('en');
        return out;
      },
    });
  }

  if (config.libreUrl) {
    result.push({
      name: 'libretranslate',
      translate: async (text) => {
        const url = new URL(config.libreUrl!);
        if (url.protocol !== 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
          throw new Error('LIBRETRANSLATE_URL must use HTTPS or localhost.');
        }
        const endpoint = `${url.toString().replace(/\/+$/, '')}/translate`;
        let detected: string | undefined;
        const translate = async (target: string) => {
          const res = await post(endpoint, {
            q: text,
            source: 'auto',
            target,
            format: 'text',
            ...(config.libreKey ? { api_key: config.libreKey } : {}),
          });
          const body = await responseJson<{
            translatedText?: string;
            detectedLanguage?: { language?: string };
          }>(res, 'LibreTranslate');
          detected ||= body.detectedLanguage?.language;
          return required(body.translatedText, 'LibreTranslate');
        };
        const out: Localized = { en: text };
        out['pt-br'] = await translate('pt-BR');
        out.es = await translate('es');
        if (detected && detected.toLowerCase() !== 'en') out.en = await translate('en');
        return out;
      },
    });
  }

  if (config.myMemory) {
    result.push({
      name: 'mymemory',
      translate: async (text) => {
        const source = guessLanguage(text);
        const chunks = splitText(text, 450);
        const translate = async (target: string) => {
          if (target.split('-')[0] === source) return text;
          const output: string[] = [];
          for (const chunk of chunks) {
            const url = new URL('https://api.mymemory.translated.net/get');
            url.searchParams.set('q', chunk);
            url.searchParams.set('langpair', `${source}|${target}`);
            if (config.myMemoryEmail) url.searchParams.set('de', config.myMemoryEmail);
            const res = await request(url.toString(), { signal: AbortSignal.timeout(20000) });
            const body = await responseJson<{
              responseStatus?: number | string;
              responseData?: { translatedText?: string };
              quotaFinished?: boolean;
            }>(res, 'MyMemory');
            if (Number(body.responseStatus) !== 200 || body.quotaFinished) {
              throw new Error(`MyMemory translation service returned status ${body.responseStatus ?? 'unknown'}.`);
            }
            output.push(decodeEntities(required(body.responseData?.translatedText, 'MyMemory')));
          }
          return output.join(' ');
        };
        return {
          en: await translate('en'),
          'pt-br': await translate('pt-BR'),
          es: await translate('es'),
        };
      },
    });
  }

  if (config.provider && config.provider !== 'auto') {
    return result.filter((p) => p.name === config.provider);
  }
  return result;
}

function guessLanguage(text: string): 'en' | 'pt' | 'es' {
  const words = text.toLowerCase().match(/[\p{L}]+/gu) || [];
  const score = (list: string[]) => words.filter((w) => list.includes(w)).length;
  const pt = score(['o', 'a', 'os', 'as', 'de', 'do', 'da', 'em', 'com', 'para', 'que', 'e', 'uma', 'não', 'foi', 'tive', 'seu']);
  const es = score(['el', 'la', 'los', 'las', 'de', 'del', 'en', 'con', 'para', 'que', 'y', 'una', 'es', 'su', 'por']);
  const en = score(['the', 'and', 'of', 'to', 'in', 'with', 'for', 'is', 'was', 'he', 'a', 'on', 'that']);
  if (pt > en && pt >= es) return 'pt';
  if (es > en && es > pt) return 'es';
  return 'en';
}

function splitText(text: string, limit: number): string[] {
  const chunks: string[] = [];
  let current = '';
  for (const word of text.split(/\s+/)) {
    if (Buffer.byteLength(word, 'utf8') > limit) {
      if (current) chunks.push(current);
      current = '';
      let part = '';
      for (const char of word) {
        if (Buffer.byteLength(part + char, 'utf8') > limit) {
          chunks.push(part);
          part = '';
        }
        part += char;
      }
      current = part;
      continue;
    }
    const next = current ? `${current} ${word}` : word;
    if (Buffer.byteLength(next, 'utf8') > limit) {
      chunks.push(current);
      current = word;
    } else current = next;
  }
  if (current) chunks.push(current);
  return chunks;
}

export async function translateChanges(
  profile: Profile,
  before: Profile,
  state: SyncState,
  report: string[],
  options: { apiKey?: string; fetch?: typeof fetch; config?: TranslationConfig } = {},
): Promise<{ failed: boolean; configured: boolean }> {
  const previous = new Set(localizedFields(before).map((f) => JSON.stringify(f.value)));
  const pending = new Set(state.pendingTranslations || []);
  const fields = localizedFields(profile);

  for (const { value: field } of fields) {
    if (!previous.has(JSON.stringify(field)) && (!field['pt-br'] || !field.es)) {
      pending.add(field.en);
    }
  }

  const request = options.fetch ?? fetch;
  const config: TranslationConfig = {
    ...options.config,
    deeplKey: options.apiKey || options.config?.deeplKey,
  };
  const available = providers(config, request);
  const disabled = new Set<string>();
  const cache = new Map<string, Localized>();
  let failed = false;

  for (const text of Array.from(pending)) {
    const targets = fields.filter(
      ({ value: f, locks }) =>
        f.en === text &&
        !locks.includes('*') &&
        ((!f['pt-br'] && !locks.includes('pt-br')) || (!f.es && !locks.includes('es'))),
    );
    if (!targets.length) {
      const stillPresent = fields.some(({ value }) => value.en === text && (!value['pt-br'] || !value.es));
      if (!stillPresent) pending.delete(text);
      continue;
    }
    if (!available.length) continue;

    let translated = cache.get(text);
    if (!translated) {
      for (const provider of available) {
        if (disabled.has(provider.name)) continue;
        try {
          translated = await provider.translate(text);
          cache.set(text, translated);
          break;
        } catch (error) {
          failed = true;
          disabled.add(provider.name);
          report.push(`! Translation failed (${provider.name}); original text retained: ${errorMessage(error)}`);
        }
      }
    }
    if (!translated) break;

    for (const { value: target, locks } of targets) {
      if (!locks.includes('en')) target.en = translated.en;
      for (const locale of ['pt-br', 'es'] as const) {
        if (!target[locale] && translated[locale] && !locks.includes(locale)) {
          target[locale] = translated[locale];
        }
      }
    }
    pending.delete(text);
  }

  if (pending.size) {
    state.pendingTranslations = Array.from(pending);
    if (!available.length) {
      report.push(`! ${pending.size} text(s) use the original language because no translation provider is configured.`);
    }
  } else {
    delete state.pendingTranslations;
  }
  return { failed: failed && pending.size > 0, configured: available.length > 0 };
}
