#!/usr/bin/env tsx
/**
 * Synchronize public LinkedIn and GitHub data.
 * Dry run by default. Pass --write to save validated changes.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { ProfileSchema, type Profile } from '../src/lib/profile.schema';
import { runProfileGuards } from '../src/lib/guard';
import { prepareLogos } from './fetch-logos';
import { emptyState, errorMessage, same, type SyncState } from './sync/common';
import { fetchGitHubSnapshot, mergeGitHub, type GitHubData, type GitHubSnapshot } from './sync/github';
import { fetchLinkedIn, type LinkedInData } from './sync/linkedin';
import { mergeLinkedIn } from './sync/merge-linkedin';
import { translateChanges } from './sync/translate';

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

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

export type SyncInput = {
  profile: Profile;
  state: SyncState;
  github: GitHubData;
  translations?: Record<string, unknown>;
  overwriteExisting?: boolean;
  translationKey?: string;
  now?: Date;
};

export type SyncSources = {
  linkedin: () => Promise<LinkedInData>;
  github: () => Promise<GitHubSnapshot>;
};

export async function runSync(input: SyncInput, sources: SyncSources) {
  let profile = clone(input.profile);
  let state = clone(input.state);
  let github = clone(input.github);
  const report: string[] = [];
  let successes = 0;
  let experiencesVisible = false;
  const now = input.now ?? new Date();

  const check = (candidate: Profile) => {
    const copy = clone(candidate);
    copy.meta.syncedAt = now.toISOString();
    return validateProfile(copy, input.translations);
  };

  const [linkedinResult, githubResult] = await Promise.allSettled([sources.linkedin(), sources.github()]);

  if (linkedinResult.status === 'fulfilled') {
    try {
      const data = linkedinResult.value;
      report.push(...data.warnings.map((w) => `! ${w}`));
      const nextProfile = clone(profile);
      const nextState = clone(state);
      const localReport: string[] = [];
      mergeLinkedIn(nextProfile, data, nextState, localReport, input.overwriteExisting);
      check(nextProfile);
      profile = nextProfile;
      state = nextState;
      report.push(...localReport);
      experiencesVisible = data.experiences.length > 0;
      successes++;
    } catch (error) {
      report.push(`! LinkedIn data rejected; previous LinkedIn content preserved: ${errorMessage(error)}`);
    }
  } else {
    report.push(`! LinkedIn unavailable; previous LinkedIn content preserved: ${errorMessage(linkedinResult.reason)}`);
  }

  if (githubResult.status === 'fulfilled') {
    try {
      const nextProfile = clone(profile);
      const nextState = clone(state);
      const localReport = [...githubResult.value.warnings.map((w) => `! ${w}`)];
      const nextGithub = mergeGitHub(nextProfile, githubResult.value, nextState, github, localReport);
      check(nextProfile);
      profile = nextProfile;
      state = nextState;
      github = nextGithub;
      report.push(...localReport);
      successes++;
    } catch (error) {
      report.push(`! GitHub data rejected; previous GitHub content preserved: ${errorMessage(error)}`);
    }
  } else {
    report.push(`! GitHub unavailable; previous GitHub content preserved: ${errorMessage(githubResult.reason)}`);
  }

  const untranslated = { profile: clone(profile), state: clone(state) };
  try {
    await translateChanges(profile, input.profile, state, report, { apiKey: input.translationKey });
    check(profile);
  } catch (error) {
    profile = untranslated.profile;
    state = untranslated.state;
    report.push(`! Translated content rejected; original text retained: ${errorMessage(error)}`);
  }

  if (!same(profile, input.profile)) {
    profile.meta.syncedAt = now.toISOString();
    profile.meta.source = 'automatic-sync';
  }

  return { profile, state, github, report, successes, experiencesVisible };
}

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T;
}

function writeAtomic(path: string, content: string | Buffer) {
  mkdirSync(dirname(path), { recursive: true });
  const temp = `${path}.tmp`;
  writeFileSync(temp, content);
  renameSync(temp, path);
}

async function main() {
  const args = process.argv.slice(2);
  const allowed = new Set(['--dry-run', '--write', '--overwrite-existing']);
  for (const arg of args) {
    if (!allowed.has(arg)) throw new Error(`Unknown argument: ${arg}`);
  }
  if (args.includes('--write') && args.includes('--dry-run')) {
    throw new Error('Choose either --write or --dry-run.');
  }
  const write = args.includes('--write');
  const root = process.cwd();

  for (const file of ['.env.local', '.env']) {
    const path = join(root, file);
    if (existsSync(path) && typeof process.loadEnvFile === 'function') process.loadEnvFile(path);
  }

  const paths = {
    profile: join(root, 'content/profile.json'),
    state: join(root, 'content/generated/profile-sync.json'),
    github: join(root, 'content/generated/github.json'),
  };
  const profile = ProfileSchema.parse(readJson(paths.profile));
  const state = existsSync(paths.state) ? readJson<SyncState>(paths.state) : emptyState();
  if (state.version !== 1 || !state.linkedin || !state.github) {
    throw new Error('Invalid synchronization state file.');
  }
  const github = readJson<GitHubData>(paths.github);
  const translations: Record<string, unknown> = {};
  for (const locale of ['en', 'pt-br', 'es']) {
    translations[locale] = readJson(join(root, `content/i18n/${locale}.json`));
  }

  const result = await runSync(
    {
      profile,
      state,
      github,
      translations,
      overwriteExisting: args.includes('--overwrite-existing'),
      translationKey: process.env.DEEPL_API_KEY || undefined,
    },
    {
      linkedin: () => fetchLinkedIn(profile.contact.linkedin, profile.basics.name),
      github: () =>
        fetchGitHubSnapshot(profile, {
          token: process.env.GITHUB_SYNC_TOKEN || process.env.GITHUB_TOKEN || undefined,
        }),
    },
  );

  const originalOrgs = new Set(profile.orgs.map((o) => o.id));
  const newOrgs = new Set(result.profile.orgs.filter((o) => !originalOrgs.has(o.id)).map((o) => o.id));
  const logos =
    write && newOrgs.size
      ? await prepareLogos(result.profile, newOrgs)
      : { created: [] as string[], files: new Map<string, Buffer | string>() };
  for (const id of logos.created) result.report.push(`+ logo: ${id}`);

  validateProfile(result.profile, translations);

  const filesChanged: string[] = [];
  const updates: [string, unknown, boolean][] = [
    [paths.profile, result.profile, !same(profile, result.profile)],
    [paths.github, result.github, !same(github, result.github)],
    [paths.state, result.state, !same(state, result.state)],
  ];

  for (const [path, , changed] of updates) {
    if (changed) filesChanged.push(path.slice(root.length + 1).replace(/\\/g, '/'));
  }

  if (write) {
    for (const [path, content] of Array.from(logos.files)) writeAtomic(path, content);
    for (const [path, value, changed] of updates) {
      if (changed) writeAtomic(path, `${JSON.stringify(value, null, 2)}\n`);
    }
  }

  const body = [
    `## Profile synchronization (${write ? 'write' : 'dry run'})`,
    '',
    ...(result.report.length ? result.report.map((line) => `- ${line.replace(/\r?\n/g, ' ')}`) : ['- No changes.']),
    '',
    `LinkedIn experiences visible: ${result.experiencesVisible ? 'yes' : 'no'}`,
    `Files ${write ? 'updated' : 'that would change'}: ${filesChanged.length ? filesChanged.join(', ') : 'none'}`,
    '',
  ].join('\n');
  console.log(body);

  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, body);
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(
      process.env.GITHUB_OUTPUT,
      `experiences_visible=${result.experiencesVisible}\nchanged=${filesChanged.length > 0}\n`,
    );
  }
  if (!result.successes) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]).replace(/\\/g, '/').match(/\/sync-profile\.[cm]?[jt]s$/)) {
  main().catch((error) => {
    console.error(errorMessage(error));
    process.exitCode = 1;
  });
}
