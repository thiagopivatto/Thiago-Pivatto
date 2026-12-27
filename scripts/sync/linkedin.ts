import { parseDocument } from 'htmlparser2';
import { httpUrl, normalize, type LinkedInSection } from './common';

type Node = {
  type: string;
  name?: string;
  data?: string;
  attribs?: Record<string, string>;
  children?: Node[];
  parent?: Node | null;
};

export type EmploymentType =
  | 'contract'
  | 'full-time'
  | 'internship'
  | 'part-time'
  | 'freelance'
  | 'self-employed'
  | 'other';

export type LinkedInExperience = {
  company: string;
  title: string;
  start: string;
  end?: string | null;
  location?: string;
  type?: EmploymentType;
  description?: string;
};

export type LinkedInTestimonial = {
  author: string;
  text: string;
  role?: string;
  url?: string;
};

export type LinkedInData = {
  experiences: LinkedInExperience[];
  education: { school: string; degree?: string; start?: string; end?: string }[];
  certifications: { name: string; issuer: string; year?: number; category?: 'language' | 'course' | 'other' }[];
  languages: { name: string; level?: string }[];
  skills: string[];
  testimonials?: LinkedInTestimonial[];
  hiddenExperiences: number;
  warnings: string[];
  source?: 'linkedin-export' | 'linkedin-public';
  completeSections?: LinkedInSection[];
  includesCourses?: boolean;
  bestEffort?: boolean;
  sectionSources?: Partial<Record<LinkedInSection, 'linkedin-export' | 'linkedin-public'>>;
};

const PRESENT = /^(present|current|now|atual|presente|o momento|actualidad|actualmente|hoje)$/i;

function classes(n: Node): string[] {
  return (n.attribs?.class || '').split(/\s+/).filter(Boolean);
}

function ignored(n: Node): boolean {
  return (
    ['script', 'style', 'svg', 'form', 'button', 'noscript'].includes(n.name || '') ||
    n.attribs?.role === 'dialog'
  );
}

function findAll(root: Node, predicate: (n: Node) => boolean): Node[] {
  const out: Node[] = [];
  const walk = (n: Node) => {
    for (const child of n.children || []) {
      if (ignored(child)) continue;
      if (predicate(child)) out.push(child);
      walk(child);
    }
  };
  walk(root);
  return out;
}

function rawAll(root: Node, predicate: (n: Node) => boolean): Node[] {
  const out: Node[] = [];
  const walk = (n: Node) => {
    for (const child of n.children || []) {
      if (predicate(child)) out.push(child);
      walk(child);
    }
  };
  walk(root);
  return out;
}

function text(n: Node | undefined, skip?: (n: Node) => boolean): string {
  if (!n) return '';
  const read = (node: Node): string => {
    if (node.type === 'text') return node.data || '';
    if (ignored(node) || skip?.(node)) return '';
    if (node.name === 'br') return '\n';
    const inner = (node.children || []).map(read).join('');
    const block = ['p', 'div', 'li', 'ul', 'h2', 'h3', 'h4', 'h5', 'section'].includes(node.name || '');
    return block ? `\n${inner}\n` : inner;
  };
  return read(n)
    .replace(/\u00a0/g, ' ')
    .split('\n')
    .map((line) => line.replace(/[ \t\r]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

function inline(n: Node | undefined): string {
  return text(n).replace(/\s*\n\s*/g, ' ').trim();
}

export function isMasked(value: string | undefined): boolean {
  return Boolean(value && /\*{3,}|•{3,}/.test(value));
}

function visible(value: string | undefined): string | undefined {
  const v = value?.trim();
  if (!v || isMasked(v)) return undefined;
  return v;
}

const MONTHS: Record<string, number> = {};
[
  ['jan', 'january', 'janeiro', 'enero', 'ene'],
  ['feb', 'february', 'fev', 'fevereiro', 'febrero'],
  ['mar', 'march', 'marco', 'marzo'],
  ['apr', 'april', 'abr', 'abril'],
  ['may', 'maio', 'mai', 'mayo'],
  ['jun', 'june', 'junho', 'junio'],
  ['jul', 'july', 'julho', 'julio'],
  ['aug', 'august', 'ago', 'agosto'],
  ['sep', 'sept', 'september', 'set', 'setembro', 'septiembre', 'setiembre'],
  ['oct', 'october', 'out', 'outubro', 'octubre'],
  ['nov', 'november', 'novembro', 'noviembre'],
  ['dec', 'december', 'dez', 'dezembro', 'diciembre', 'dic'],
].forEach((names, i) => names.forEach((name) => (MONTHS[name] = i + 1)));

export function parseDate(value: unknown): string | undefined {
  if (typeof value === 'number') value = String(value);
  if (!value || typeof value !== 'string' || isMasked(value)) return undefined;
  const v = value.trim();
  const iso = v.match(/^(\d{4})(?:-(\d{1,2})(?:-\d{1,2})?)?$/);
  if (iso) {
    if (!iso[2]) return iso[1];
    const month = Number(iso[2]);
    return month >= 1 && month <= 12 ? `${iso[1]}-${String(month).padStart(2, '0')}` : undefined;
  }
  const named = v
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .match(/^([a-z]+)\.?\s+(?:de\s+)?(\d{4})$/);
  if (named && MONTHS[named[1]!]) {
    return `${named[2]}-${String(MONTHS[named[1]!]).padStart(2, '0')}`;
  }
  return undefined;
}

function parseRange(value: string): { start?: string; end?: string | null } {
  const parts = value.split(/\s+[-–—]\s+|\s*[–—]\s*/).map((p) => p.trim());
  if (parts.length < 2) {
    const compact = value.trim().match(/^(\d{4})\s*-\s*(\d{4})$/);
    if (compact) return { start: compact[1], end: compact[2] };
    return { start: parseDate(value) };
  }
  const start = parseDate(parts[0]);
  const endText = parts[1]!.split('·')[0]!.trim();
  const end = PRESENT.test(endText) ? null : parseDate(endText);
  return { start, end };
}

export function employmentType(value: string | undefined): EmploymentType | undefined {
  if (!value) return undefined;
  const v = normalize(value);
  if (/^(full time|tempo integral|jornada completa)$/.test(v)) return 'full-time';
  if (/^(contract|contractor|contrato|temporal contract|contrato por obra)$/.test(v)) return 'contract';
  if (/^(internship|intern|estagio|practicas)$/.test(v)) return 'internship';
  if (/^(part time|meio periodo|jornada parcial)$/.test(v)) return 'part-time';
  if (/^freelance$/.test(v)) return 'freelance';
  if (/^(self employed|autonomo|trabalhador autonomo)$/.test(v)) return 'self-employed';
  if (/^(temporary|temporario|seasonal|apprenticeship)$/.test(v)) return 'other';
  return undefined;
}

type Json = Record<string, unknown>;
function obj(v: unknown): Json {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : {};
}
function arr(v: unknown): unknown[] {
  return Array.isArray(v) ? v : v == null ? [] : [v];
}
function str(v: unknown): string | undefined {
  return typeof v === 'string' ? visible(v) : undefined;
}

function sectionHeading(section: Node): string {
  return normalize(inline(findAll(section, (n) => n.name === 'h2')[0]));
}

function topCards(section: Node): Node[] {
  return findAll(
    section,
    (n) => n.name === 'li' && (classes(n).includes('profile-section-card') || n.parent?.name === 'ul'),
  ).filter((n) => {
    let p = n.parent;
    while (p && p !== section) {
      if (p.name === 'li') return false;
      p = p.parent;
    }
    return true;
  });
}

function own(card: Node, predicate: (n: Node) => boolean): Node[] {
  return findAll(card, predicate).filter((n) => {
    let p = n.parent;
    while (p && p !== card) {
      if (p.name === 'li') return false;
      p = p.parent;
    }
    return true;
  });
}

function cardDates(card: Node): { start?: string; end?: string | null } {
  const range = own(card, (n) => classes(n).includes('date-range'))[0];
  if (range) return parseRange(inline(range));
  const times = own(card, (n) => n.name === 'time');
  if (times.length) {
    const parent = times[0]!.parent;
    if (parent) {
      const parsed = parseRange(inline(parent));
      if (parsed.start) return parsed;
    }
    const values = times.map((t) => t.attribs?.datetime || inline(t));
    return {
      start: parseDate(values[0]),
      end: values[1] ? (PRESENT.test(values[1]) ? null : parseDate(values[1])) : undefined,
    };
  }
  for (const n of own(card, (n) => n.name === 'span' || n.name === 'p')) {
    const parsed = parseRange(inline(n));
    if (parsed.start && parsed.end !== undefined) return parsed;
  }
  return {};
}

function cardDescription(card: Node): string | undefined {
  const candidates = own(
    card,
    (n) =>
      n.attribs?.['data-test-id'] === 'description' ||
      n.attribs?.itemprop === 'description' ||
      classes(n).some((c) => /description|show-more-less-text__text--more/.test(c)),
  );
  const values = candidates.map((n) => visible(text(n))).filter((v): v is string => Boolean(v));
  if (values.length) return values.sort((a, b) => b.length - a.length)[0];

  const paragraphs = own(card, (n) => n.name === 'p')
    .filter((n) => {
      let p = n.parent;
      while (p && p !== card) {
        if (p.name === 'h3' || p.name === 'h4' || p.name === 'h5') return false;
        p = p.parent;
      }
      return !(n.parent && classes(n.parent).includes('text-color-text-low-emphasis'));
    })
    .map((n) => visible(text(n)))
    .filter((v): v is string => Boolean(v) && !/^(show more|show less|see more|see less)$/i.test(v!));
  return paragraphs.sort((a, b) => b.length - a.length)[0];
}

function cardLocation(card: Node): string | undefined {
  const containers = own(card, (n) => classes(n).includes('text-color-text-low-emphasis'));
  for (const container of containers) {
    for (const p of findAll(container, (n) => n.name === 'p')) {
      const value = visible(inline(p));
      if (value && !parseRange(value).start) return value;
    }
  }
  return undefined;
}

export function extractLinkedIn(html: string, expectedName = 'Thiago Pivatto'): LinkedInData {
  const doc = parseDocument(html) as unknown as Node;
  const people: Json[] = [];
  const visit = (value: unknown) => {
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    const o = obj(value);
    if (arr(o['@type']).includes('Person')) people.push(o);
    if (o['@graph']) visit(o['@graph']);
    if (o.mainEntity) visit(o.mainEntity);
  };
  for (const script of rawAll(doc, (n) => n.name === 'script' && n.attribs?.type === 'application/ld+json')) {
    try {
      visit(JSON.parse((script.children || []).map((c) => c.data || '').join('')));
    } catch {
      // Ignore malformed structured data and use the HTML.
    }
  }
  const person = people.find((p) => normalize(str(p.name) || '') === normalize(expectedName));
  if (!person) {
    throw new Error('LinkedIn did not return the expected public profile (login, captcha, or changed page).');
  }

  const data: LinkedInData = {
    experiences: [],
    education: [],
    certifications: [],
    languages: [],
    skills: [],
    hiddenExperiences: 0,
    warnings: [],
  };

  type Structured = LinkedInExperience & { current: boolean };
  const structured: Structured[] = [];
  const structuredEducation: LinkedInData['education'] = [];
  let structuredHidden = 0;

  for (const [entries, current] of [
    [person.worksFor, true],
    [person.alumniOf, false],
  ] as const) {
    for (const entry of arr(entries)) {
      const org = obj(entry);
      const members = arr(org.member).map(obj);
      if (arr(org['@type']).includes('EducationalOrganization')) {
        const school = str(org.name);
        if (school) {
          const member = members[0] || {};
          structuredEducation.push({
            school,
            degree: str(member.description),
            start: parseDate(member.startDate),
            end: parseDate(member.endDate),
          });
        }
        continue;
      }
      for (const member of members.length ? members : [{}]) {
        const company = str(org.name);
        const title = str(member.description) || str(member.name);
        const start = parseDate(member.startDate);
        const end = parseDate(member.endDate);
        if (!company || !title || !start) {
          structuredHidden++;
          continue;
        }
        structured.push({
          company,
          title,
          start,
          end: end ?? (current ? null : undefined),
          location: str(org.location) || str(obj(org.location).name),
          current,
        });
      }
    }
  }

  const sections = findAll(doc, (n) => n.name === 'section');
  const select = (names: string[], headings: RegExp): Node[] =>
    sections.filter((s) => names.includes(s.attribs?.['data-section'] || '') || headings.test(sectionHeading(s)));

  const experienceSections = sections.filter(
    (s) =>
      ['experience', 'experiences', 'education'].includes(s.attribs?.['data-section'] || '') ||
      classes(s).includes('experience-education') ||
      /^(experience|experience education|education|experiencia|experiencia e formacao academica|formacao academica|educacion)$/.test(
        sectionHeading(s),
      ),
  );

  let htmlHidden = 0;
  let htmlExperienceCount = 0;

  for (const section of experienceSections) {
    for (const card of topCards(section)) {
      let education =
        section.attribs?.['data-section'] === 'education' ||
        /^(education|formacao academica|educacion)$/.test(sectionHeading(section));

      // Combined sections separate experience and education with headings.
      if (classes(section).includes('experience-education')) {
        const ordered = findAll(section, (n) => n === card || /^h[23]$/.test(n.name || ''));
        for (const n of ordered) {
          if (n === card) break;
          if (/^(education|formacao academica|educacion)$/.test(normalize(inline(n)))) education = true;
          if (/^(experience|experiencia)$/.test(normalize(inline(n)))) education = false;
        }
        const h3 = inline(own(card, (n) => n.name === 'h3')[0]);
        if (
          structuredEducation.some((e) => normalize(e.school) === normalize(h3)) ||
          own(card, (n) => n.name === 'a').some((a) => /\/(school|edu)\//.test(a.attribs?.href || ''))
        ) {
          education = true;
        }
      }

      const h3 = inline(own(card, (n) => /^h3$/.test(n.name || ''))[0]);
      const h4 = inline(own(card, (n) => /^h4$/.test(n.name || ''))[0]);
      const dates = cardDates(card);

      if (education) {
        const school = visible(h3);
        if (school) {
          data.education.push({
            school,
            degree: visible(h4.split('·')[0]),
            start: dates.start,
            end: dates.end ?? undefined,
          });
        }
        continue;
      }

      const nested = findAll(card, (n) => n.name === 'li');
      const nestedRoles = nested.filter((n) => own(n, (c) => /^h[345]$/.test(c.name || '')).length > 0);
      const roles = nestedRoles.length ? nestedRoles : [card];

      for (const role of roles) {
        htmlExperienceCount++;
        let company: string | undefined;
        let title: string | undefined;
        let type: EmploymentType | undefined;

        if (nestedRoles.length) {
          company = visible(h3);
          const headings = own(role, (n) => /^h[345]$/.test(n.name || '')).map(inline);
          title = visible(headings[0]);
          type = headings.map(employmentType).find(Boolean);
        } else {
          company = visible(h3);
          const parts = h4.split(/\s+·\s+/);
          title = visible(parts[0]);
          type = parts.slice(1).map(employmentType).find(Boolean);

          // Some layouts put the job title first and the company second.
          const reverse = structured.some(
            (s) => normalize(s.title) === normalize(h3) && normalize(s.company) === normalize(parts[0] || ''),
          );
          const companyLink = own(card, (n) => n.name === 'a' && /\/company\//.test(n.attribs?.href || ''))[0];
          const linkedCompany = companyLink ? visible(inline(companyLink)) : undefined;
          if (reverse || (linkedCompany && normalize(linkedCompany) === normalize(parts[0] || ''))) {
            title = visible(h3);
            company = visible(parts[0]);
          }
        }

        const roleDates = cardDates(role);
        const match = structured.find(
          (s) =>
            company &&
            title &&
            normalize(s.company) === normalize(company) &&
            normalize(s.title) === normalize(title) &&
            (!roleDates.start || s.start.slice(0, 4) === roleDates.start.slice(0, 4)),
        );
        const start = roleDates.start || match?.start;
        if (!company || !title || !start) {
          htmlHidden++;
          continue;
        }
        const allText = text(role);
        if (!type) {
          type = allText
            .split(/\n|\s+·\s+/)
            .map((line) => employmentType(line.trim()))
            .find(Boolean);
        }
        data.experiences.push({
          company,
          title,
          start,
          end: roleDates.end !== undefined ? roleDates.end : match?.end,
          location: cardLocation(role) || match?.location,
          type,
          description: cardDescription(role),
        });
      }
    }
  }

  for (const item of structured) {
    const exists = data.experiences.some(
      (e) =>
        normalize(e.company) === normalize(item.company) &&
        normalize(e.title) === normalize(item.title) &&
        e.start.slice(0, 4) === item.start.slice(0, 4),
    );
    if (!exists) {
      const { current, ...experience } = item;
      void current;
      data.experiences.push(experience);
    }
  }

  data.hiddenExperiences = htmlExperienceCount
    ? Math.max(htmlHidden, structuredHidden)
    : structuredHidden;
  if (data.hiddenExperiences) {
    data.warnings.push(
      `LinkedIn hid or omitted required details for ${data.hiddenExperiences} experience(s); existing experiences were preserved.`,
    );
  }
  if (!data.experiences.length && !data.hiddenExperiences) {
    data.warnings.push('LinkedIn returned no readable experiences; existing experiences were preserved.');
  }

  for (const education of structuredEducation) {
    const existing = data.education.find((e) => normalize(e.school) === normalize(education.school));
    if (!existing) data.education.push(education);
    else {
      existing.degree ||= education.degree;
      existing.start ||= education.start;
      existing.end ||= education.end;
    }
  }

  for (const section of select(['certifications', 'licenses'], /^(licenses certifications|licencas e certificados|licencias y certificaciones)$/)) {
    for (const card of topCards(section)) {
      const name = visible(inline(own(card, (n) => n.name === 'h3')[0]));
      const issuer = visible(inline(own(card, (n) => n.name === 'h4')[0]));
      if (!name || !issuer) continue;
      const time = own(card, (n) => n.name === 'time')[0];
      const date = parseDate(time?.attribs?.datetime || inline(time));
      data.certifications.push({ name, issuer, ...(date ? { year: Number(date.slice(0, 4)) } : {}) });
    }
  }

  for (const section of select(['languages'], /^(languages|idiomas)$/)) {
    for (const card of topCards(section)) {
      const name = visible(inline(own(card, (n) => n.name === 'h3')[0]));
      if (name) data.languages.push({ name, level: visible(inline(own(card, (n) => n.name === 'h4')[0])) });
    }
  }
  if (!data.languages.length) {
    for (const language of arr(person.knowsLanguage)) {
      const name = str(language) || str(obj(language).name);
      if (name) data.languages.push({ name });
    }
  }

  for (const section of select(['skills'], /^(skills|competencias|aptitudes|aptitudes y validaciones)$/)) {
    for (const card of topCards(section)) {
      const name = visible(inline(own(card, (n) => /^h[34]$/.test(n.name || ''))[0]) || inline(card));
      if (name && name.length <= 80 && !data.skills.some((s) => normalize(s) === normalize(name))) {
        data.skills.push(name);
      }
    }
  }
  for (const skill of arr(person.knowsAbout)) {
    const name = str(skill);
    if (name && name.length <= 80 && !data.skills.some((s) => normalize(s) === normalize(name))) {
      data.skills.push(name);
    }
  }

  const testimonials: LinkedInTestimonial[] = [];
  for (const section of select(
    ['recommendations'],
    /^(recommendations|recommendations received|recomendacoes|recomendacoes recebidas|recomendaciones|recomendaciones recibidas)$/,
  )) {
    for (const card of findAll(section, (n) => classes(n).includes('endorsement-card'))) {
      const author = visible(
        inline(
          findAll(card, (n) => classes(n).includes('base-main-card__title'))[0] ||
            findAll(card, (n) => /^h[34]$/.test(n.name || ''))[0],
        ),
      );
      const content = findAll(card, (n) => classes(n).includes('endorsement-card__content'));
      const full = content
        .map((n) => text(n))
        .filter(Boolean)
        .sort((a, b) => b.length - a.length)[0];
      const quote = visible(full?.replace(/^[“"]\s*|\s*[”"]$/g, '').trim());
      if (!author || !quote) {
        data.warnings.push('LinkedIn recommendation skipped because its author or text is unavailable.');
        continue;
      }
      const link =
        card.name === 'a'
          ? card
          : findAll(card, (n) => n.name === 'a' && Boolean(n.attribs?.href))[0];
      let url: string | undefined;
      const href = link?.attribs?.href;
      if (href) {
        try {
          const parsed = new URL(href, 'https://www.linkedin.com');
          if (
            /(^|\.)linkedin\.com$/i.test(parsed.hostname) &&
            /^\/in\/[^/]+\/?$/.test(parsed.pathname)
          ) {
            parsed.search = '';
            parsed.hash = '';
            url = httpUrl(parsed.toString());
          }
        } catch {
          // A recommendation remains usable without an author link.
        }
      }
      const role = visible(
        inline(findAll(card, (n) => classes(n).includes('endorsement-card__subtitle') || classes(n).includes('base-main-card__subtitle'))[0]),
      );
      if (!testimonials.some((t) => normalize(t.author) === normalize(author) && t.text === quote)) {
        testimonials.push({ author, text: quote, ...(role ? { role } : {}), ...(url ? { url } : {}) });
      }
    }
  }
  if (testimonials.length) data.testimonials = testimonials;

  return data;
}

export async function fetchLinkedIn(url: string, expectedName: string): Promise<LinkedInData> {
  const parsed = new URL(url);
  if (
    parsed.protocol !== 'https:' ||
    !/(^|\.)linkedin\.com$/i.test(parsed.hostname) ||
    !/^\/in\/[^/]+\/?$/.test(parsed.pathname)
  ) {
    throw new Error('Invalid LinkedIn profile URL.');
  }
  parsed.hostname = 'www.linkedin.com';
  parsed.search = '';
  parsed.hash = '';

  let initial: LinkedInData | undefined;
  let initialError: unknown;
  try {
    const response = await fetch(parsed.toString(), {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; PortfolioSync/1.0)',
        Accept: 'text/html',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: AbortSignal.timeout(20000),
    });
    if (response.status === 429 || response.status === 999 || response.status === 403) {
      throw new BlockedError(`LinkedIn blocked the request (HTTP ${response.status}).`);
    }
    if (!response.ok) throw new Error(`LinkedIn returned HTTP ${response.status}.`);
    if (/\/(authwall|login|checkpoint|uas\/login)(\/|$)/.test(new URL(response.url || parsed).pathname)) {
      throw new BlockedError('LinkedIn redirected to a login or verification page.');
    }
    initial = extractLinkedIn(await response.text(), expectedName);
    if (initial.experiences.length || initial.hiddenExperiences) return initial;
  } catch (error) {
    if (error instanceof BlockedError) throw error;
    initialError = error;
  }

  try {
    const { chromium } = await import('@playwright/test');
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage({ locale: 'en-US' });
      const response = await page.goto(parsed.toString(), { waitUntil: 'domcontentloaded', timeout: 30000 });
      if (response && [403, 429, 999].includes(response.status())) {
        throw new BlockedError(`LinkedIn blocked the browser request (HTTP ${response.status()}).`);
      }
      await page
        .locator('script[type="application/ld+json"]')
        .first()
        .waitFor({ state: 'attached', timeout: 5000 })
        .catch(() => undefined);
      const rendered = extractLinkedIn(await page.content(), expectedName);
      if (initial && !rendered.experiences.length) return initial;
      return rendered;
    } finally {
      await browser.close();
    }
  } catch (error) {
    if (initial) {
      initial.warnings.push(`LinkedIn browser fallback unavailable: ${error instanceof Error ? error.message : String(error)}`);
      return initial;
    }
    const first = initialError instanceof Error ? initialError.message : String(initialError);
    const second = error instanceof Error ? error.message : String(error);
    throw new Error(`${first}; browser fallback: ${second}`);
  }
}

class BlockedError extends Error {}
