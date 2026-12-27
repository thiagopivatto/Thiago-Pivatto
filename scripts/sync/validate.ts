import { ProfileSchema, type Profile } from '../../src/lib/profile.schema';
import { runProfileGuards } from '../../src/lib/guard';

export function validateProfile(profile: Profile, translations: Record<string, unknown> = {}): Profile {
  const parsed = ProfileSchema.parse(profile);
  const errors = runProfileGuards(parsed, translations);
  const orgs = new Set(parsed.orgs.map((o) => o.id));
  for (const p of parsed.positions) {
    if (!orgs.has(p.employerId)) errors.push(`position ${p.id}: unknown employer ${p.employerId}`);
    if (p.clientId && !orgs.has(p.clientId)) errors.push(`position ${p.id}: unknown client ${p.clientId}`);
  }
  for (const [name, items] of [
    ['positions', parsed.positions],
    ['projects', parsed.projects],
    ['testimonials', parsed.testimonials || []],
  ] as const) {
    const ids = new Set<string>();
    for (const item of items) {
      if (ids.has(item.id)) errors.push(`${name}: duplicate id ${item.id}`);
      ids.add(item.id);
    }
  }
  if (errors.length) throw new Error(errors.join('\n'));
  return parsed;
}
