import {
  PERSONAL_SKILL_NAMES,
  STUDY_SKILL_NAMES,
  type Position,
  type Profile,
} from '../../src/lib/profile.schema';
import { kebab, normalize, same, uniqueId, type SyncState } from './common';
import type { LinkedInData, LinkedInExperience } from './linkedin';
import { classifySkill } from './skills';

type RecordData = Record<string, unknown>;

function month(value: string, existing?: string): string {
  if (value.length === 4) {
    if (existing?.startsWith(value)) return existing;
    return `${value}-01`;
  }
  return value;
}

function equivalentDate(a: string | null | undefined, b: string | null | undefined): boolean {
  if (a == null || b == null) return a === b;
  if (a.length === 4 || b.length === 4) return a.slice(0, 4) === b.slice(0, 4);
  return a === b;
}

export function parseDescription(description: string) {
  const bullets: string[] = [];
  let client: string | undefined;
  let stack: string[] | undefined;
  for (const raw of description.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const clientMatch = line.match(/^(?:Client|Cliente):\s*(.+)$/i);
    if (clientMatch) {
      client = clientMatch[1]!.trim();
      continue;
    }
    const stackMatch = line.match(/^(?:Stack|Tech stack|Technologies|Tecnologias):\s*(.+)$/i);
    if (stackMatch) {
      stack = stackMatch[1]!.split(/\s*[·,|]\s*/).map((s) => s.trim()).filter(Boolean);
      continue;
    }
    const bullet = line.replace(/^(?:[•●▪*-]|\d+[.)])\s+/, '').trim();
    if (bullet && !bullets.includes(bullet)) bullets.push(bullet);
  }
  return { bullets, client, stack };
}

function changed(previous: RecordData | undefined, key: string, value: unknown): boolean {
  return Boolean(previous && value !== undefined && !same(previous[key], value));
}

function remember(previous: RecordData | undefined, current: RecordData): RecordData {
  const next: RecordData = { ...(previous || {}) };
  for (const [key, value] of Object.entries(current)) {
    if (value !== undefined) next[key] = value;
  }
  return next;
}

function findStateKey(records: Record<string, unknown>, predicate: (data: RecordData, key: string) => boolean) {
  return Object.keys(records).find((key) => predicate(records[key] as RecordData, key));
}

export function mergeLinkedIn(
  profile: Profile,
  data: LinkedInData,
  state: SyncState,
  report: string[],
  overwriteExisting = false,
  retryPendingSkills = true,
): void {
  const experienceSource = data.sectionSources?.experiences || data.source || 'linkedin-public';
  const ensureOrg = (name: string): string => {
    const existing = profile.orgs.find(
      (o) => normalize(o.name) === normalize(name) || o.id === kebab(name),
    );
    if (existing) return existing.id;
    const id = uniqueId(kebab(name), profile.orgs.map((o) => o.id));
    profile.orgs.push({ id, name, logoMono: true });
    report.push(`+ organization: ${name}`);
    return id;
  };

  const used = new Set<string>();

  for (const incoming of data.experiences) {
    const company = normalize(incoming.company);
    const org = profile.orgs.find((o) => normalize(o.name) === normalize(incoming.company));

    const matchesState = (record: RecordData, key: string) =>
      key.startsWith('experience:') &&
      !used.has(key.slice(11)) &&
      normalize(String(record.company || '')) === company &&
      profile.positions.some((p) => p.id === key.slice(11));

    const stateKey =
      findStateKey(
        state.linkedin,
        (record, key) =>
          matchesState(record, key) && equivalentDate(String(record.start || ''), incoming.start),
      ) ||
      findStateKey(
        state.linkedin,
        (record, key) =>
          matchesState(record, key) && normalize(String(record.title || '')) === normalize(incoming.title),
      );

    let position = stateKey ? profile.positions.find((p) => p.id === stateKey.slice(11)) : undefined;
    if (!position && org) {
      const candidates = profile.positions.filter(
        (p) => !used.has(p.id) && (p.employerId === org.id || p.clientId === org.id),
      );
      position =
        candidates.find((p) => equivalentDate(p.start, incoming.start)) ||
        (candidates.filter((p) => normalize(p.title) === normalize(incoming.title)).length === 1
          ? candidates.find((p) => normalize(p.title) === normalize(incoming.title))
          : undefined);
    }

    const parsed = incoming.description ? parseDescription(incoming.description) : undefined;

    if (!position) {
      const employerId = ensureOrg(incoming.company);
      const id = uniqueId(
        `${employerId}-${incoming.start.slice(0, 4)}`,
        profile.positions.map((p) => p.id),
      );
      const created: Position = {
        id,
        title: incoming.title,
        employerId,
        ...(parsed?.client ? { clientId: ensureOrg(parsed.client) } : {}),
        type: incoming.type || (/intern|estagi/i.test(incoming.title) ? 'internship' : 'other'),
        start: month(incoming.start),
        end: incoming.end ? month(incoming.end) : null,
        location: incoming.location || '—',
        remote: /remote|remoto|remota/i.test(incoming.location || ''),
        domains: [],
        bullets: (parsed?.bullets || []).map((en) => ({ en })),
        stack: parsed?.stack || [],
        concurrent: false,
        metricIds: [],
        source: experienceSource,
      };
      profile.positions.push(created);
      used.add(id);
      state.linkedin[`experience:${id}`] = remember(undefined, { ...incoming });
      report.push(`+ experience: ${incoming.title} @ ${incoming.company}`);
      continue;
    }

    used.add(position.id);
    const key = `experience:${position.id}`;
    const previous = state.linkedin[key] as RecordData | undefined;
    const before = JSON.stringify(position);
    const should = (field: keyof LinkedInExperience) =>
      incoming[field] !== undefined &&
      (overwriteExisting || changed(previous, field, incoming[field]));

    if (!previous) {
      const differences: string[] = [];
      if (normalize(position.title) !== normalize(incoming.title)) {
        differences.push(`title: "${position.title}" -> "${incoming.title}"`);
      }
      if (!equivalentDate(position.start, incoming.start)) {
        differences.push(`start: ${position.start} -> ${incoming.start}`);
      }
      if (incoming.end !== undefined && !equivalentDate(position.end, incoming.end)) {
        differences.push(`end: ${position.end ?? 'present'} -> ${incoming.end ?? 'present'}`);
      }
      if (parsed?.bullets.length) {
        const existingBullets = position.bullets.map((b) => normalize(b.en));
        if (!same(existingBullets, parsed.bullets.map(normalize))) differences.push('description differs');
      }
      if (differences.length && !overwriteExisting) {
        report.push(
          `= experience ${position.id}: initial baseline; curated content preserved (${differences.join('; ')})`,
        );
      }
    }

    if (should('title')) position.title = incoming.title;
    if (should('start')) position.start = month(incoming.start, position.start);
    if (should('end')) position.end = incoming.end ? month(incoming.end, position.end ?? undefined) : null;
    if (should('type') && incoming.type) position.type = incoming.type;
    if (should('location') && incoming.location) {
      position.location = incoming.location;
      position.remote = /remote|remoto|remota/i.test(incoming.location);
    }
    if (should('company')) {
      const incomingOrg = ensureOrg(incoming.company);
      if (position.employerId !== incomingOrg && position.clientId !== incomingOrg) {
        position.employerId = incomingOrg;
      }
    }
    if (should('description') && parsed) {
      const oldBullets = position.bullets;
      position.bullets = parsed.bullets.map(
        (en) => oldBullets.find((b) => normalize(b.en) === normalize(en)) || { en },
      );
      if (parsed.client) position.clientId = ensureOrg(parsed.client);
      if (parsed.stack) position.stack = parsed.stack;
    }

    if (before !== JSON.stringify(position)) {
      position.source = experienceSource;
      report.push(`~ experience: ${position.title} @ ${incoming.company}`);
    }
    state.linkedin[key] = remember(previous, { ...incoming });
  }

  // Keep the original ordering unless a newly imported role needs to be placed.
  if (report.some((line) => line.startsWith('+ experience:'))) {
    profile.positions.sort((a, b) => b.start.localeCompare(a.start));
  }

  for (const incoming of data.education) {
    const key = `education:${kebab(incoming.school)}`;
    const previous = state.linkedin[key] as RecordData | undefined;
    const incomingSchool = normalize(incoming.school);
    const existing = profile.education.find((e) => {
      const school = normalize(e.school);
      return (
        school === incomingSchool ||
        school.startsWith(`${incomingSchool} `) ||
        incomingSchool.startsWith(`${school} `)
      );
    });
    if (existing) {
      const before = JSON.stringify(existing);
      const should = (field: 'degree' | 'start' | 'end') =>
        incoming[field] !== undefined && (overwriteExisting || changed(previous, field, incoming[field]));
      if (should('degree') && incoming.degree) existing.degree = { en: incoming.degree };
      if (should('start') && incoming.start) existing.start = month(incoming.start, existing.start);
      if (should('end') && incoming.end) existing.end = month(incoming.end, existing.end);
      if (before !== JSON.stringify(existing)) report.push(`~ education: ${incoming.school}`);
    } else if (incoming.degree && incoming.start && incoming.end) {
      profile.education.push({
        school: incoming.school,
        degree: { en: incoming.degree },
        start: month(incoming.start),
        end: month(incoming.end),
        location: '—',
      });
      report.push(`+ education: ${incoming.school}`);
    } else {
      report.push(`! education skipped because required details are missing: ${incoming.school}`);
      continue;
    }
    state.linkedin[key] = remember(previous, { ...incoming });
  }

  for (const incoming of data.certifications) {
    const key = `certification:${kebab(incoming.name)}`;
    const previous = state.linkedin[key] as RecordData | undefined;
    const existing =
      (previous && profile.certifications.find((c) => c.name === previous.siteName)) ||
      profile.certifications.find((c) => certificationMatch(c.name, incoming.name));

    if (existing) {
      const before = JSON.stringify(existing);
      if (overwriteExisting || changed(previous, 'issuer', incoming.issuer)) existing.issuer = incoming.issuer;
      if (incoming.year && (overwriteExisting || changed(previous, 'year', incoming.year))) {
        existing.year = incoming.year;
      }
      if (before !== JSON.stringify(existing)) report.push(`~ certification: ${existing.name}`);
      state.linkedin[key] = remember(previous, { ...incoming, siteName: existing.name });
    } else {
      const category = incoming.category || (/siele|cambridge|toefl|ielts|dele|language/i.test(incoming.name)
        ? 'language'
        : /course|curso/i.test(incoming.name)
          ? 'course'
          : 'other');
      profile.certifications.push({
        name: incoming.name,
        issuer: incoming.issuer,
        ...(incoming.year ? { year: incoming.year } : {}),
        category,
      });
      state.linkedin[key] = { ...incoming, siteName: incoming.name };
      report.push(`+ certification: ${incoming.name}`);
    }
  }

  for (const incoming of data.languages) {
    const key = `language:${kebab(incoming.name)}`;
    const previous = state.linkedin[key] as RecordData | undefined;
    const existing = profile.languages.find(
      (l) =>
        normalize(l.name.en) === normalize(incoming.name) ||
        normalize(l.name['pt-br'] || '') === normalize(incoming.name) ||
        normalize(l.name.es || '') === normalize(incoming.name),
    );
    if (existing) {
      if (incoming.level && (overwriteExisting || changed(previous, 'level', incoming.level))) {
        if (existing.level !== incoming.level) {
          existing.level = incoming.level;
          report.push(`~ language: ${incoming.name}`);
        }
      }
    } else {
      profile.languages.push({ name: { en: incoming.name }, level: incoming.level || '—' });
      report.push(`+ language: ${incoming.name}`);
    }
    state.linkedin[key] = remember(previous, { ...incoming });
  }

  const pendingSkills = new Set(state.pendingSkills || []);
  const skills = [...data.skills];
  for (const pending of retryPendingSkills ? Array.from(pendingSkills) : []) {
    if (!skills.some((s) => typeof s === 'string' && normalize(s) === normalize(pending))) skills.push(pending);
  }
  for (const name of skills) {
    if (typeof name !== 'string') throw new Error('LinkedIn skill must be a string.');
    const clearPending = () => {
      for (const pending of Array.from(pendingSkills)) {
        if (normalize(pending) === normalize(name)) pendingSkills.delete(pending);
      }
    };
    if (
      profile.skills.some((s) => {
        const existing = normalize(s.name);
        const incoming = normalize(name);
        return existing === incoming || existing === `${incoming} qa automation`;
      })
    ) {
      clearPending();
      continue;
    }
    if ((STUDY_SKILL_NAMES as readonly string[]).some((s) => normalize(s) === normalize(name))) {
      clearPending();
      report.push(`! skill skipped (study-level): ${name}`);
      continue;
    }
    const personal = (PERSONAL_SKILL_NAMES as readonly string[]).find((s) => normalize(s) === normalize(name));
    const group = classifySkill(name, profile);
    if (!group) {
      pendingSkills.add(name);
      report.push(`! skill held for review (unknown category): ${name}`);
      continue;
    }
    clearPending();
    profile.skills.push({ name: personal || name, group, level: 'personal' });
    state.linkedin[`skill:${kebab(name)}`] = { name };
    report.push(`+ skill (${group}, personal): ${name}`);
  }
  if (pendingSkills.size) state.pendingSkills = Array.from(pendingSkills);
  else delete state.pendingSkills;

  for (const incoming of data.testimonials || []) {
    const author = normalize(incoming.author);
    const testimonials = profile.testimonials || [];
    const existing =
      testimonials.find((t) => normalize(t.author) === author && normalize(t.text.en) === normalize(incoming.text)) ||
      testimonials.find((t) => normalize(t.author) === author) ||
      testimonials.find((t) => incoming.url && t.url === incoming.url);
    const source = data.sectionSources?.testimonials || data.source || 'linkedin-public';

    if (existing) {
      const key = `testimonial:${existing.id}`;
      const previous = state.linkedin[key];
      const before = JSON.stringify(existing);
      if (existing.source !== 'manual') {
        if (overwriteExisting || changed(previous, 'text', incoming.text)) {
          const alreadyStored = Object.values(existing.text).some(
            (value) => typeof value === 'string' && normalize(value) === normalize(incoming.text),
          );
          if (!alreadyStored) existing.text = { en: incoming.text };
        }
        if (incoming.role && (overwriteExisting || changed(previous, 'role', incoming.role))) {
          if (existing.role?.en !== incoming.role) existing.role = { en: incoming.role };
        }
        if (incoming.url && (overwriteExisting || changed(previous, 'url', incoming.url))) {
          existing.url = incoming.url;
        }
      }
      if (before !== JSON.stringify(existing)) report.push(`~ testimonial: ${incoming.author}`);
      state.linkedin[key] = remember(previous, { ...incoming });
    } else {
      const id = uniqueId(`recommendation-${kebab(incoming.author)}`, testimonials.map((t) => t.id));
      profile.testimonials = [
        ...testimonials,
        {
          id,
          author: incoming.author,
          ...(incoming.role ? { role: { en: incoming.role } } : {}),
          text: { en: incoming.text },
          ...(incoming.url ? { url: incoming.url } : {}),
          source,
        },
      ];
      state.linkedin[`testimonial:${id}`] = remember(undefined, { ...incoming });
      report.push(`+ testimonial: ${incoming.author}`);
    }
  }
}

function certificationMatch(a: string, b: string): boolean {
  const clean = (s: string) =>
    normalize(s)
      .replace(/\b(and|e|y)\b/g, ' ')
      .replace(/\bforense\b/g, 'forensic')
      .replace(/\s+/g, ' ')
      .trim();
  const x = clean(a);
  const y = clean(b);
  if (x === y) return true;
  if (x.startsWith('toefl') && y.startsWith('toefl')) return true;
  if (x.includes('cambridge') && y.includes('cambridge') && /first|fce/.test(x) && /first|fce/.test(y)) {
    return true;
  }
  return false;
}
