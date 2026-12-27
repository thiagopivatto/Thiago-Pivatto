import type { Profile } from '../../src/lib/profile.schema';
import { kebab, normalize, type LinkedInSection, type SyncState } from './common';
import type { LinkedInData } from './linkedin';
import { isLocked, itemIdentity, itemsOf, locksFor, type Collection } from './locks';

type Obj = Record<string, unknown>;
const n = (v: unknown) => (typeof v === 'string' ? normalize(v) : '');

const mapping: Record<LinkedInSection, Collection> = {
  experiences: 'positions',
  education: 'education',
  certifications: 'certifications',
  languages: 'languages',
  skills: 'skills',
  testimonials: 'testimonials',
};

function matches(profile: Profile, state: SyncState, section: LinkedInSection, item: Obj, incoming: unknown): boolean {
  if (section === 'skills') {
    const a = n(item.name);
    const b = n(incoming);
    return a === b || a.replace(/\s+qa automation$/, '') === b;
  }
  if (!incoming || typeof incoming !== 'object') return false;
  const o = incoming as Obj;
  switch (section) {
    case 'experiences': {
      const company = n(o.company);
      if (!company) return false;
      const record = state.linkedin[`experience:${String(item.id)}`];
      const orgs = profile.orgs.filter((org) => org.id === item.employerId || org.id === item.clientId);
      const sameCompany =
        orgs.some((org) => n(org.name) === company) || (record && n(record.company) === company);
      if (!sameCompany) return false;
      const start = typeof o.start === 'string' ? o.start : '';
      const current = String(item.start || '');
      const previous = String(record?.start || '');
      const dateMatch = (a: string, b: string) =>
        Boolean(a && b) && (a.length === 4 || b.length === 4 ? a.slice(0, 4) === b.slice(0, 4) : a === b);
      return (
        dateMatch(current, start) ||
        dateMatch(previous, start) ||
        n(item.title) === n(o.title) ||
        Boolean(record && n(record.title) === n(o.title))
      );
    }
    case 'education': {
      const a = n(item.school);
      const b = n(o.school);
      return Boolean(a && b) && (a === b || a.startsWith(`${b} `) || b.startsWith(`${a} `));
    }
    case 'certifications': {
      const a = n(item.name);
      const b = n(o.name);
      if (!a || !b) return false;
      if (a === b) return true;
      if (Object.entries(state.linkedin).some(
        ([key, record]) => key.startsWith('certification:') && record.siteName === item.name && n(record.name) === b,
      )) return true;
      const clean = (s: string) => s.replace(/\b(and|e|y)\b/g, ' ').replace(/\bforense\b/g, 'forensic').replace(/\s+/g, ' ').trim();
      if (clean(a) === clean(b)) return true;
      if (a.startsWith('toefl') && b.startsWith('toefl')) return true;
      return a.includes('cambridge') && b.includes('cambridge') && /first|fce/.test(a) && /first|fce/.test(b);
    }
    case 'languages': {
      const names = (item.name || {}) as Record<string, string>;
      return Object.values(names).some((name) => n(name) === n(o.name));
    }
    case 'testimonials':
      return n(item.author) === n(o.author) || Boolean(item.url && item.url === o.url);
  }
}

function previouslyTracked(state: SyncState, section: LinkedInSection, item: Obj): boolean {
  switch (section) {
    case 'experiences':
      return Boolean(state.linkedin[`experience:${String(item.id)}`]);
    case 'education':
      return Boolean(state.linkedin[`education:${kebab(String(item.school))}`]) ||
        Object.entries(state.linkedin).some(([key, record]) => {
          if (!key.startsWith('education:')) return false;
          const a = n(item.school);
          const b = n(record.school);
          return Boolean(a && b) && (a === b || a.startsWith(`${b} `) || b.startsWith(`${a} `));
        });
    case 'certifications':
      return Object.entries(state.linkedin).some(
        ([key, record]) => key.startsWith('certification:') && record.siteName === item.name,
      );
    case 'languages': {
      const names = Object.values((item.name || {}) as Record<string, string>).map(n);
      return Object.entries(state.linkedin).some(
        ([key, record]) => key.startsWith('language:') && names.includes(n(record.name)),
      );
    }
    case 'skills':
      return Object.entries(state.linkedin).some(
        ([key, record]) => key.startsWith('skill:') && n(record.name) === n(item.name),
      );
    case 'testimonials':
      return Boolean(state.linkedin[`testimonial:${String(item.id)}`]);
  }
}

export function markMissingLinkedIn(
  profile: Profile,
  state: SyncState,
  data: LinkedInData,
  report: string[],
): void {
  if (data.bestEffort) return;
  for (const section of Object.keys(mapping) as LinkedInSection[]) {
    const collection = mapping[section];
    const incoming = (data[section] || []) as unknown[];
    const complete = Boolean(data.completeSections?.includes(section));
    const partialHidden = section === 'experiences' && !complete && data.hiddenExperiences > 0;
    if (!complete && (!incoming.length || partialHidden)) continue;

    for (const item of itemsOf(profile, collection)) {
      const id = itemIdentity(collection, item);
      const found = incoming.some((candidate) => matches(profile, state, section, item, candidate));
      const missingKey = `missing:${collection}:${id}`;

      if (found) {
        if (collection === 'testimonials') {
          if (state.linkedin[missingKey]) {
            delete state.linkedin[missingKey];
            report.push(`~ LinkedIn ${collection} ${id}: present again`);
          }
        } else if (item.archiveReason === 'missing') {
          delete item.archived;
          delete item.pendingReview;
          delete item.archiveReason;
          report.push(`~ LinkedIn ${collection} ${id}: present again; review flag cleared`);
        }
        continue;
      }

      // Courses are stored separately by LinkedIn and may not be included in every export.
      if (section === 'certifications' && item.category === 'course' && !data.includesCourses) {
        continue;
      }

      const label =
        section === 'experiences'
          ? `${String(item.title)} (${id})`
          : section === 'languages'
            ? String((item.name as { en?: string })?.en || id)
            : id;

      if (!complete) {
        report.push(`! LinkedIn ${collection} not visible in public data: ${label}; retained for review`);
      } else {
        report.push(`! LinkedIn ${collection} missing from export: ${label}; retained and marked for review`);
      }

      const locks = locksFor(profile, collection, item);
      if (locks.includes('*') || isLocked(locks, 'archived') || isLocked(locks, 'pendingReview')) {
        continue;
      }

      if (collection === 'testimonials') {
        state.linkedin[missingKey] = { pendingReview: true, archived: complete };
        continue;
      }

      // Public pages can omit items. Only a complete export marks an item as archived.
      if (complete) {
        item.archived = true;
        item.pendingReview = true;
        item.archiveReason = 'missing';
      } else if (!item.archived && previouslyTracked(state, section, item)) {
        item.pendingReview = true;
        item.archiveReason = 'missing';
      }
    }
  }
}
