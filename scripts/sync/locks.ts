import type { Profile } from '../../src/lib/profile.schema';
import { clone, normalize, same } from './common';

type Item = Record<string, unknown>;

const collections = [
  'orgs',
  'positions',
  'projects',
  'skills',
  'certifications',
  'education',
  'languages',
  'testimonials',
] as const;

export type Collection = (typeof collections)[number];

export function itemIdentity(collection: Collection, item: Item): string {
  if (collection === 'positions' || collection === 'projects' || collection === 'orgs' || collection === 'testimonials') {
    return String(item.id ?? '');
  }
  if (collection === 'education') return normalize(String(item.school ?? ''));
  if (collection === 'languages') {
    const name = item.name as { en?: string } | undefined;
    return normalize(name?.en ?? '');
  }
  return normalize(String(item.name ?? ''));
}

export function itemsOf(profile: Profile, collection: Collection): Item[] {
  return ((profile as unknown as Record<string, Item[] | undefined>)[collection] || []);
}

function aliases(collection: Collection, field: string): string[] {
  if (collection === 'positions') {
    if (field === 'description') return ['bullets', 'clientId', 'stack'];
    if (field === 'company') return ['employerId'];
  }
  if (collection === 'projects' && field === 'homepage') return ['liveUrl'];
  return [field];
}

export function locksFor(profile: Profile, collection: Collection, item: Item): string[] {
  const own = Array.isArray(item.lockedFields) ? (item.lockedFields as string[]) : [];
  const id = itemIdentity(collection, item);
  const global: string[] = [];
  for (const lock of profile.lockedFields || []) {
    if (lock === collection || lock === '*') global.push('*');
    const prefix = `${collection}.${id}`;
    if (lock === prefix) global.push('*');
    else if (lock.startsWith(`${prefix}.`)) global.push(lock.slice(prefix.length + 1));
  }
  return [...own, ...global].flatMap((field) => aliases(collection, field));
}

export function isLocked(locks: string[], field: string): boolean {
  return locks.some(
    (lock) => lock === '*' || lock === field || field.startsWith(`${lock}.`) || lock.startsWith(`${field}.`),
  );
}

function restorePath(target: Item, original: Item, path: string[]) {
  const [head, ...rest] = path;
  if (!head) return;
  if (!rest.length) {
    if (Object.prototype.hasOwnProperty.call(original, head)) target[head] = clone(original[head]);
    else delete target[head];
    return;
  }
  const source = original[head];
  const current = target[head];
  if (source && typeof source === 'object' && current && typeof current === 'object') {
    restorePath(current as Item, source as Item, rest);
  } else if (Object.prototype.hasOwnProperty.call(original, head)) {
    // A parent value that changed shape cannot preserve a nested lock; keep the original.
    target[head] = clone(source);
  }
}

export function preserveLockedFields(before: Profile, after: Profile, report?: string[]): void {
  for (const collection of collections) {
    const previous = itemsOf(before, collection);
    const current = itemsOf(after, collection);
    for (const [index, original] of previous.entries()) {
      const locks = locksFor(before, collection, original);
      if (!locks.length) continue;
      const id = itemIdentity(collection, original);
      let target = current.find((item) => itemIdentity(collection, item) === id);
      if (!target && current.length === previous.length) target = current[index];
      if (!target) continue;

      const changed: string[] = [];
      for (const lock of locks) {
        if (lock === '*') {
          for (const field of new Set([...Object.keys(original), ...Object.keys(target)])) {
            if (!same(original[field], target[field])) {
              restorePath(target, original, [field]);
              changed.push(field);
            }
          }
        } else {
          const snapshot = clone(target);
          restorePath(target, original, lock.split('.'));
          if (!same(snapshot, target)) changed.push(lock);
        }
      }

      if (changed.length) {
        if (
          collection === 'positions' &&
          Object.prototype.hasOwnProperty.call(original, 'source')
        ) {
          const withoutSource = (item: Item) => {
            const copy = { ...item };
            delete copy.source;
            return copy;
          };
          if (same(withoutSource(original), withoutSource(target))) target.source = original.source;
        }
        report?.push(`= locked ${collection} ${id}: preserved ${Array.from(new Set(changed)).join(', ')}`);
      }
    }
  }
}
