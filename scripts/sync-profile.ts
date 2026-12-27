#!/usr/bin/env tsx
/**
 * Synchronize LinkedIn exports, public LinkedIn data, and GitHub data.
 * Dry run by default. Pass --write to save validated changes.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { ProfileSchema, type Profile } from '../src/lib/profile.schema';
import { prepareLogos } from './fetch-logos';
import { clone, emptyState, errorMessage, same, type SyncState } from './sync/common';
import { fetchGitHubSnapshot, type GitHubData, type GitHubSnapshot } from './sync/github';
import { alertThreshold, failingSources, updateHealth } from './sync/health';
import { syncGitHubIsolated, syncLinkedInIsolated } from './sync/isolate';
import type { LinkedInData } from './sync/linkedin';
import { emptyLinkedIn } from './sync/linkedin-export';
import { loadLinkedInSources, type LinkedInSourceResult } from './sync/linkedin-source';
import { markMissingLinkedIn } from './sync/missing';
import { classifyPublication } from './sync/publication';
import { translateChanges, translationConfigFromEnv, type TranslationConfig } from './sync/translate';
import { validateProfile } from './sync/validate';

export { validateProfile } from './sync/validate';

export type SyncInput = {
  profile: Profile;
  state: SyncState;
  github: GitHubData;
  translations?: Record<string, unknown>;
  overwriteExisting?: boolean;
  translationKey?: string;
  translationConfig?: TranslationConfig;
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
  const health: Record<string, string | null> = {};

  const check = (candidate: Profile) => {
    const copy = clone(candidate);
    copy.meta.syncedAt = now.toISOString();
    return validateProfile(copy, input.translations);
  };

  const [linkedinResult, githubResult] = await Promise.allSettled([sources.linkedin(), sources.github()]);

  if (linkedinResult.status === 'fulfilled') {
    const data = linkedinResult.value as LinkedInSourceResult;
    try {
      report.push(...data.warnings.map((w) => `! ${w}`));
      const localReport: string[] = [];
      const next = syncLinkedInIsolated(profile, state, data, localReport, check, input.overwriteExisting);
      const missingReport: string[] = [];
      markMissingLinkedIn(next.profile, next.state, data, missingReport);
      check(next.profile);
      profile = next.profile;
      state = next.state;
      report.push(...localReport, ...missingReport);
      experiencesVisible = data.experiences.length > 0;
      successes++;
      Object.assign(health, data.sourceHealth || {
        linkedin: data.experiences.length || !data.hiddenExperiences
          ? null
          : 'LinkedIn experiences are hidden on the public profile.',
      });
    } catch (error) {
      const message = errorMessage(error);
      report.push(`! LinkedIn data rejected; previous LinkedIn content preserved: ${message}`);
      health.linkedin = message;
    }
  } else {
    const message = errorMessage(linkedinResult.reason);
    report.push(`! LinkedIn unavailable; previous LinkedIn content preserved: ${message}`);
    const details = (linkedinResult.reason as { sourceHealth?: Record<string, string | null> } | null)?.sourceHealth;
    Object.assign(health, details || { linkedin: message });
    retryLinkedInQuarantine();
  }

  function retryLinkedInQuarantine() {
    if (!state.quarantine?.some((q) => q.source === 'linkedin')) return;
    try {
      const local: string[] = [];
      const next = syncLinkedInIsolated(profile, state, emptyLinkedIn(), local, check, input.overwriteExisting);
      profile = next.profile;
      state = next.state;
      report.push(...local);
    } catch (error) {
      report.push(`! Could not retry quarantined LinkedIn items: ${errorMessage(error)}`);
    }
  }

  if (githubResult.status === 'fulfilled') {
    try {
      const localReport = [...githubResult.value.warnings.map((w) => `! ${w}`)];
      const next = syncGitHubIsolated(profile, state, githubResult.value, github, localReport, check);
      profile = next.profile;
      state = next.state;
      github = next.github;
      report.push(...localReport);
      successes++;
      health.github = null;
    } catch (error) {
      const message = errorMessage(error);
      report.push(`! GitHub data rejected; previous GitHub content preserved: ${message}`);
      health.github = message;
    }
  } else {
    const message = errorMessage(githubResult.reason);
    report.push(`! GitHub unavailable; previous GitHub content preserved: ${message}`);
    health.github = message;
  }

  const untranslated = { profile: clone(profile), state: clone(state) };
  try {
    const translation = await translateChanges(profile, input.profile, state, report, {
      apiKey: input.translationKey,
      config: input.translationConfig,
    });
    check(profile);
    if (translation.configured || state.health?.translation) {
      health.translation = translation.failed ? 'Automatic translation failed.' : null;
    }
  } catch (error) {
    profile = untranslated.profile;
    state = untranslated.state;
    const message = errorMessage(error);
    report.push(`! Translated content rejected; original text retained: ${message}`);
    health.translation = message;
  }

  for (const [source, failure] of Object.entries(health)) {
    updateHealth(state, source, failure || undefined, now);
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
      translationConfig: translationConfigFromEnv(),
    },
    {
      linkedin: () => loadLinkedInSources(profile.contact.linkedin, profile.basics.name, { root }),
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

  const alerts = failingSources(result.state, alertThreshold(process.env.PROFILE_SYNC_ALERT_DAYS));
  for (const alert of alerts) {
    result.report.push(`! ${alert.source} has failed on ${alert.failedDays.length} days since ${alert.firstFailure}.`);
  }
  const publication = classifyPublication(
    { profile, github, state: existsSync(paths.state) || !same(state, emptyState()) ? state : null },
    {
      profile: result.profile,
      github: result.github,
      state: filesChanged.includes('content/generated/profile-sync.json') || existsSync(paths.state) ? result.state : null,
    },
    logos.created.length > 0,
  );

  const body = [
    `## Profile synchronization (${write ? 'write' : 'dry run'})`,
    '',
    ...(result.report.length ? result.report.map((line) => `- ${line.replace(/\r?\n/g, ' ')}`) : ['- No changes.']),
    '',
    `LinkedIn experiences visible: ${result.experiencesVisible ? 'yes' : 'no'}`,
    `Files ${write ? 'updated' : 'that would change'}: ${filesChanged.length ? filesChanged.join(', ') : 'none'}`,
    `Publication: ${publication}`,
    '',
  ].join('\n');
  console.log(body);

  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, body);
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(
      process.env.GITHUB_OUTPUT,
      `experiences_visible=${result.experiencesVisible}\nchanged=${filesChanged.length > 0}\npublication=${publication}\n`,
    );
  }
  if (process.env.PROFILE_SYNC_REPORT) writeAtomic(process.env.PROFILE_SYNC_REPORT, body);
  if (!result.successes) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]).replace(/\\/g, '/').match(/\/sync-profile\.[cm]?[jt]s$/)) {
  main().catch((error) => {
    console.error(errorMessage(error));
    process.exitCode = 1;
  });
}
