import type { Profile } from '../../src/lib/profile.schema';
import {
  clone,
  errorMessage,
  normalize,
  type LinkedInSection,
  type QuarantinedItem,
  type SyncState,
} from './common';
import {
  applyGitHubVisibility,
  mergeGitHub,
  type GitHubData,
  type GitHubSnapshot,
} from './github';
import type { LinkedInData } from './linkedin';
import { LINKEDIN_SECTIONS } from './linkedin-export';
import { preserveLockedFields } from './locks';
import { mergeLinkedIn } from './merge-linkedin';

export type Check = (profile: Profile) => unknown;

type Obj = Record<string, unknown>;
const object = (value: unknown): Obj =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Obj) : {};
const n = (value: unknown) => (typeof value === 'string' ? normalize(value) : '');

export function linkedInItemKey(section: LinkedInSection, item: unknown): string {
  if (section === 'skills') return `skills:${n(item) || JSON.stringify(item) || 'invalid'}`;
  const o = object(item);
  switch (section) {
    case 'experiences':
      return `experiences:${n(o.company)}|${n(o.title)}|${typeof o.start === 'string' ? o.start : ''}`;
    case 'education':
      return `education:${n(o.school)}`;
    case 'testimonials':
      return `testimonials:${n(o.author)}`;
    default:
      return `${section}:${n(o.name)}`;
  }
}

function replaces(section: LinkedInSection, previous: unknown, current: unknown): boolean {
  if (linkedInItemKey(section, previous) === linkedInItemKey(section, current)) return true;
  if (section !== 'experiences') return false;
  const a = object(previous);
  const b = object(current);
  if (!n(a.company) || n(a.company) !== n(b.company)) return false;
  return (
    (typeof a.start === 'string' && Boolean(a.start) && a.start === b.start) ||
    (Boolean(n(a.title)) && n(a.title) === n(b.title))
  );
}

function setQuarantine(state: SyncState, entries: QuarantinedItem[]) {
  if (entries.length) state.quarantine = entries;
  else delete state.quarantine;
}

function errorsOf(error: unknown): string[] {
  return errorMessage(error).split('\n').filter(Boolean);
}

function single(data: LinkedInData, section: LinkedInSection, item: unknown, origin?: QuarantinedItem['origin']): LinkedInData {
  const result: LinkedInData = {
    experiences: [],
    education: [],
    certifications: [],
    languages: [],
    skills: [],
    hiddenExperiences: 0,
    warnings: [],
    source: origin || data.sectionSources?.[section] || data.source || 'linkedin-public',
  };
  Object.assign(result, { [section]: [clone(item)] });
  return result;
}

function precheck(section: LinkedInSection, item: unknown, profile: Profile): void {
  const requireText = (value: unknown, field: string) => {
    if (typeof value !== 'string' || !value.trim()) {
      throw new Error(`${section}: missing or invalid ${field}`);
    }
    if (/\*{3,}|•{3,}/.test(value)) throw new Error(`${section}: ${field} contains masked content`);
  };
  if (section === 'skills') {
    requireText(item, 'name');
    return;
  }
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    throw new Error(`${section}: invalid item`);
  }
  const o = object(item);
  const required: Record<Exclude<LinkedInSection, 'skills'>, string[]> = {
    experiences: ['company', 'title', 'start'],
    education: ['school'],
    certifications: ['name', 'issuer'],
    languages: ['name'],
    testimonials: ['author', 'text'],
  };
  for (const field of required[section]) requireText(o[field], field);
  for (const [field, value] of Object.entries(o)) {
    if (typeof value === 'string' && /\*{3,}|•{3,}/.test(value)) {
      throw new Error(`${section}: ${field} contains masked content`);
    }
    if (field !== 'year' && value !== undefined && value !== null && typeof value !== 'string') {
      throw new Error(`${section}: invalid ${field}`);
    }
  }
  if (section === 'education') {
    const school = n(o.school);
    const existing = profile.education.some((e) => {
      const name = n(e.school);
      return name === school || name.startsWith(`${school} `) || school.startsWith(`${name} `);
    });
    if (!existing) {
      for (const field of ['degree', 'start', 'end']) requireText(o[field], field);
    }
  }
}

type Entry = {
  section: LinkedInSection;
  item: unknown;
  origin: 'linkedin-export' | 'linkedin-public';
};

export function syncLinkedInIsolated(
  profile: Profile,
  state: SyncState,
  data: LinkedInData,
  report: string[],
  check: Check,
  overwriteExisting = false,
): { profile: Profile; state: SyncState } {
  const previous = (state.quarantine || []).filter((q) => q.source === 'linkedin');
  const other = (state.quarantine || []).filter((q) => q.source !== 'linkedin');
  const entries: Entry[] = [];

  for (const section of LINKEDIN_SECTIONS) {
    const current = (data[section] || []) as unknown[];
    if (!Array.isArray(current)) throw new Error(`LinkedIn ${section} is not a list.`);
    const origin = data.sectionSources?.[section] || data.source || 'linkedin-public';
    for (const item of current) entries.push({ section, item: clone(item), origin });
    for (const old of previous.filter((q) => q.section === section)) {
      if (!current.some((item) => replaces(section, old.item, item))) {
        entries.push({ section, item: clone(old.item), origin: old.origin || 'linkedin-public' });
      }
    }
  }

  // Retry unknown skills individually so a newly classified skill cannot invalidate another item.
  for (const skill of state.pendingSkills || []) {
    if (!entries.some((e) => e.section === 'skills' && n(e.item) === n(skill))) {
      entries.push({ section: 'skills', item: skill, origin: data.source || 'linkedin-public' });
    }
  }

  const quarantined: QuarantinedItem[] = [];
  const quarantine = (entry: Entry, error: unknown) => {
    const key = linkedInItemKey(entry.section, entry.item);
    const errors = errorsOf(error);
    const index = quarantined.findIndex((q) => q.section === entry.section && q.key === key);
    const record: QuarantinedItem = {
      source: 'linkedin',
      section: entry.section,
      key,
      item: clone(entry.item),
      errors,
      origin: entry.origin,
    };
    if (index >= 0) quarantined[index] = record;
    else quarantined.push(record);
    report.push(`! LinkedIn quarantined ${key}; will retry on next sync: ${errors.join('; ')}`);
  };

  const valid: Entry[] = [];
  for (const entry of entries) {
    try {
      precheck(entry.section, entry.item, profile);
      valid.push(entry);
    } catch (error) {
      quarantine(entry, error);
    }
  }

  // Fast path: preserve the normal merge when the complete source is valid.
  try {
    const nextProfile = clone(profile);
    const nextState = clone(state);
    const local: string[] = [];
    const combined: LinkedInData = {
      ...clone(data),
      experiences: [],
      education: [],
      certifications: [],
      languages: [],
      skills: [],
      testimonials: [],
    };
    for (const entry of valid) {
      (combined[entry.section] as unknown[]).push(clone(entry.item));
    }
    // Mixed origins require individual merges to retain each item's source.
    const mixed = valid.some(
      (e) => e.origin !== (data.sectionSources?.[e.section] || data.source || 'linkedin-public'),
    );
    if (mixed) throw new Error('mixed sources');
    mergeLinkedIn(nextProfile, combined, nextState, local, overwriteExisting, false);
    preserveLockedFields(profile, nextProfile, local);
    check(nextProfile);
    setQuarantine(nextState, [...clone(other), ...quarantined]);
    report.push(...local);
    reportRecovered(previous, quarantined, report);
    return { profile: nextProfile, state: nextState };
  } catch {
    // Fall back to validating each item independently.
  }

  let currentProfile = clone(profile);
  let currentState = clone(state);
  for (const entry of valid) {
    try {
      const nextProfile = clone(currentProfile);
      const nextState = clone(currentState);
      const local: string[] = [];
      mergeLinkedIn(
        nextProfile,
        single(data, entry.section, entry.item, entry.origin),
        nextState,
        local,
        overwriteExisting,
        false,
      );
      preserveLockedFields(currentProfile, nextProfile, local);
      check(nextProfile);
      currentProfile = nextProfile;
      currentState = nextState;
      report.push(...local);
    } catch (error) {
      quarantine(entry, error);
    }
  }
  setQuarantine(currentState, [...clone(other), ...quarantined]);
  reportRecovered(previous, quarantined, report);
  return { profile: currentProfile, state: currentState };
}

function reportRecovered(previous: QuarantinedItem[], current: QuarantinedItem[], report: string[]) {
  for (const old of previous) {
    if (!current.some((q) => q.source === old.source && q.key === old.key)) {
      report.push(`= quarantine resolved: ${old.source} ${old.key}`);
    }
  }
}

function githubKey(item: GitHubSnapshot['projects'][number]): string {
  return `projects:${item?.data?.repo?.id ?? item?.existingId ?? 'invalid'}`;
}

export function syncGitHubIsolated(
  profile: Profile,
  state: SyncState,
  snapshot: GitHubSnapshot,
  github: GitHubData,
  report: string[],
  check: Check,
): { profile: Profile; state: SyncState; github: GitHubData } {
  const previous = (state.quarantine || []).filter((q) => q.source === 'github');
  const other = (state.quarantine || []).filter((q) => q.source !== 'github');
  const entries = clone(snapshot.projects);
  for (const old of previous) {
    const item = old.item as GitHubSnapshot['projects'][number];
    const unavailable = (snapshot.unavailable || []).some(
      (u) =>
        u.projectId === item.existingId ||
        u.repo.toLowerCase() === String(item.data?.repo?.full_name || '').toLowerCase(),
    );
    if (!unavailable && !entries.some((e) => githubKey(e) === old.key)) entries.push(clone(item));
  }

  const finishVisibility = (
    p: Profile,
    g: GitHubData,
    local: string[],
  ): GitHubData => {
    const before = clone(g.repos);
    applyGitHubVisibility(p, snapshot, g.repos, local);
    if (JSON.stringify(before) !== JSON.stringify(g.repos)) g.generatedAt = new Date().toISOString();
    return g;
  };

  try {
    const p = clone(profile);
    const s = clone(state);
    const local: string[] = [];
    const g = mergeGitHub(p, { ...snapshot, projects: entries, unavailable: [], publicAgain: [] }, s, github, local);
    preserveLockedFields(profile, p, local);
    finishVisibility(p, g, local);
    check(p);
    setQuarantine(s, clone(other));
    report.push(...local);
    reportRecovered(previous, [], report);
    return { profile: p, state: s, github: g };
  } catch {
    // Fall back to individual repositories.
  }

  let p = clone(profile);
  let s = clone(state);
  let g = clone(github);
  const quarantined: QuarantinedItem[] = [];
  for (const entry of entries) {
    try {
      const np = clone(p);
      const ns = clone(s);
      const local: string[] = [];
      const ng = mergeGitHub(np, { projects: [entry], warnings: [] }, ns, g, local);
      preserveLockedFields(p, np, local);
      check(np);
      p = np;
      s = ns;
      g = ng;
      report.push(...local);
    } catch (error) {
      const key = githubKey(entry);
      const errors = errorsOf(error);
      quarantined.push({ source: 'github', section: 'projects', key, item: clone(entry), errors });
      report.push(`! GitHub quarantined ${key}; will retry on next sync: ${errors.join('; ')}`);
    }
  }

  const np = clone(p);
  const ng = clone(g);
  const local: string[] = [];
  finishVisibility(np, ng, local);
  check(np);
  p = np;
  g = ng;
  report.push(...local);
  setQuarantine(s, [...clone(other), ...quarantined]);
  reportRecovered(previous, quarantined, report);
  return { profile: p, state: s, github: g };
}
