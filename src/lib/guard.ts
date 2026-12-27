import {
  ALLOWED_HIGHLIGHT_VALUES,
  PERSONAL_SKILL_NAMES,
  STUDY_SKILL_NAMES,
  type Profile,
} from './profile.schema';

const FORBIDDEN_SUBSTRINGS = [
  'Quality Engineering Lead',
  'Java Developer',
  'C# Developer',
  'software developer',
  'C1',
  '8+ years',
] as const;

const PHONE_PATTERN = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,3}\)?[\s.-]?)?\d{4,5}[\s.-]?\d{4}\b/;

const ALLOWED_NUMBER_PATTERNS = [
  /9\+/,
  /~?100M/,
  /300\+/,
  /10\+/,
  /30\+/,
  /200\+/,
  /~2h\s*→\s*~30\s*min/,
  /\b20[1-2]\d\b/, // years in prose dates
  /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+20\d{2}\b/i,
  // Tool / platform tokens that contain digits but are not metrics
  /\b(?:EC2|S3|xUnit|C#|Node\.js\s*20|1v1|2v2|3–6|3-6)\b/gi,
];

function collectStrings(value: unknown, path = ''): Array<{ path: string; text: string }> {
  if (typeof value === 'string') return [{ path, text: value }];
  if (Array.isArray(value)) {
    return value.flatMap((item, i) => collectStrings(item, `${path}[${i}]`));
  }
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, child]) =>
      collectStrings(child, path ? `${path}.${key}` : key),
    );
  }
  return [];
}

function stripAllowedNumbers(text: string): string {
  let next = text;
  for (const pattern of ALLOWED_NUMBER_PATTERNS) {
    next = next.replace(new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`), '');
  }
  return next;
}

export function runProfileGuards(
  profile: Profile,
  translationFiles: Record<string, unknown> = {},
): string[] {
  const errors: string[] = [];
  const all = [
    ...collectStrings(profile),
    ...Object.entries(translationFiles).flatMap(([file, data]) =>
      collectStrings(data, file),
    ),
  ];

  for (const { path, text } of all) {
    const testimonial = path.match(/^testimonials\[(\d+)\]\.(.+)$/);
    const recommendation = testimonial ? profile.testimonials?.[Number(testimonial[1])] : undefined;
    const importedRecommendation =
      recommendation?.source === 'linkedin-public' || recommendation?.source === 'linkedin-export';

    // Third-party recommendations are quotations; preserve their wording.
    if (importedRecommendation && testimonial?.[2] === 'url') {
      try {
        const url = new URL(text);
        if (url.protocol === 'https:' || url.protocol === 'http:') continue;
      } catch {
        // Let the remaining checks report invalid content.
      }
    }

    if (text.includes('%')) {
      percentages: {
        // Allow % only if somehow needed later — currently forbidden everywhere.
        errors.push(`${path}: contains "%" which is forbidden`);
      }
    }

    if (/\*{3,}/.test(text)) {
      errors.push(`${path}: contains masked content`);
    }

    if (!importedRecommendation && /\bQuality Lead\b/.test(text) && !text.includes('QA Team Lead')) {
      errors.push(`${path}: contains forbidden title "Quality Lead"`);
    }

    for (const forbidden of importedRecommendation ? [] : FORBIDDEN_SUBSTRINGS) {
      if (forbidden === 'C1') {
        if (/\bC1\b/.test(text)) {
          errors.push(`${path}: contains forbidden string "C1"`);
        }
        continue;
      }
      if (text.toLowerCase().includes(forbidden.toLowerCase())) {
        errors.push(`${path}: contains forbidden string "${forbidden}"`);
      }
    }

    if (PHONE_PATTERN.test(text) && !text.includes('UTC-3') && !/20\d{2}-\d{2}/.test(text)) {
      // Avoid flagging YearMonth / timezone-looking strings; still catch phone-like patterns.
      if (/\d{4,5}[\s.-]?\d{4}/.test(text) && (text.includes('+55') || text.includes('999') || /\(\d{2}\)/.test(text))) {
        errors.push(`${path}: possible phone number`);
      }
    }
  }

  for (const highlight of profile.highlights) {
    if (!(ALLOWED_HIGHLIGHT_VALUES as readonly string[]).includes(highlight.value)) {
      errors.push(`highlight ${highlight.id}: value "${highlight.value}" not in allow-list`);
    }
  }

  for (const position of profile.positions) {
    for (const [i, bullet] of position.bullets.entries()) {
      for (const [locale, text] of Object.entries(bullet)) {
        if (typeof text !== 'string') continue;
        const remainder = stripAllowedNumbers(text);
        if (position.source === 'manual' && /\d/.test(remainder)) {
          errors.push(
            `position ${position.id} bullet[${i}].${locale}: contains number not in allow-list or date ("${text}")`,
          );
        }
      }
    }

    if (position.end) {
      if (position.start > position.end) {
        errors.push(`position ${position.id}: start after end`);
      }
      const endIso = `${position.end}-01T00:00:00.000Z`;
      if (endIso > profile.meta.syncedAt) {
        errors.push(`position ${position.id}: end after meta.syncedAt`);
      }
    }
  }

  for (const skill of profile.skills) {
    const isPersonalList = (PERSONAL_SKILL_NAMES as readonly string[]).includes(skill.name);
    const isStudy = (STUDY_SKILL_NAMES as readonly string[]).some(
      (name) => skill.name.toLowerCase() === name.toLowerCase(),
    );
    if (isStudy) {
      errors.push(`skill "${skill.name}" is study-level and must be omitted`);
    }
    if (isPersonalList && skill.level === 'professional') {
      errors.push(`skill "${skill.name}" must be personal, not professional`);
    }
  }

  return errors;
}
