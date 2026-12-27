import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { ProfileSchema, type Profile } from '../../src/lib/profile.schema';
import { clone, emptyState, same, type SyncState } from './common';
import { syncLinkedInIsolated } from './isolate';
import type { LinkedInData } from './linkedin';
import { markMissingLinkedIn } from './missing';
import { validateProfile } from './validate';

export type ImportArgs = {
  path?: string;
  write: boolean;
  overwriteExisting: boolean;
};

export function parseImportArgs(args: string[]): ImportArgs {
  let path: string | undefined;
  let write = false;
  let dry = false;
  let overwriteExisting = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (arg === '--write') write = true;
    else if (arg === '--dry-run') dry = true;
    else if (arg === '--overwrite-existing') overwriteExisting = true;
    else if (arg === '--input') {
      if (!args[i + 1] || args[i + 1]!.startsWith('--')) throw new Error('--input requires a path.');
      if (path) throw new Error('Specify only one input path.');
      path = args[++i];
    } else if (arg.startsWith('--input=')) {
      if (path) throw new Error('Specify only one input path.');
      path = arg.slice('--input='.length);
      if (!path) throw new Error('--input requires a path.');
    } else if (arg.startsWith('-')) {
      throw new Error(`Unknown argument: ${arg}`);
    } else {
      if (path) throw new Error('Specify only one input path.');
      path = arg;
    }
  }
  if (write && dry) throw new Error('Choose either --write or --dry-run.');
  return { path, write, overwriteExisting };
}

export function prepareManualImport(
  profile: Profile,
  state: SyncState,
  data: LinkedInData,
  options: {
    overwriteExisting?: boolean;
    translations?: Record<string, unknown>;
    now?: Date;
  } = {},
) {
  const now = options.now ?? new Date();
  const report = data.warnings.map((w) => `! ${w}`);
  const check = (candidate: Profile) => {
    const copy = clone(candidate);
    copy.meta.syncedAt = now.toISOString();
    return validateProfile(copy, options.translations);
  };
  const result = syncLinkedInIsolated(profile, state, data, report, check, options.overwriteExisting);
  markMissingLinkedIn(result.profile, result.state, data, report);
  if (!same(profile, result.profile)) {
    result.profile.meta.syncedAt = now.toISOString();
    result.profile.meta.source = 'linkedin-export';
  }
  result.profile = validateProfile(result.profile, options.translations);
  return { ...result, report };
}

export function saveManualImport(root: string, data: LinkedInData, args: ImportArgs) {
  const read = <T,>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;
  const profilePath = join(root, 'content/profile.json');
  const statePath = join(root, 'content/generated/profile-sync.json');
  const profile = ProfileSchema.parse(read(profilePath));
  const state = existsSync(statePath) ? read<SyncState>(statePath) : emptyState();
  if (state.version !== 1 || !state.linkedin || !state.github) {
    throw new Error('Invalid synchronization state file.');
  }
  const translations: Record<string, unknown> = {};
  for (const locale of ['en', 'pt-br', 'es']) {
    const path = join(root, `content/i18n/${locale}.json`);
    if (existsSync(path)) translations[locale] = read(path);
  }
  const result = prepareManualImport(profile, state, data, {
    overwriteExisting: args.overwriteExisting,
    translations,
  });

  const write = (path: string, content: string) => {
    mkdirSync(dirname(path), { recursive: true });
    const temp = `${path}.tmp`;
    writeFileSync(temp, content);
    renameSync(temp, path);
  };
  const body = [
    `## LinkedIn import (${args.write ? 'write' : 'dry run'})`,
    '',
    ...(result.report.length ? result.report.map((line) => `- ${line.replace(/\r?\n/g, ' ')}`) : ['- No changes.']),
    '',
    args.write ? 'Import saved. Review the changes before opening a pull request.' : 'No files changed. Run again with --write to save.',
    '',
  ].join('\n');

  if (args.write) {
    if (!same(profile, result.profile)) write(profilePath, `${JSON.stringify(result.profile, null, 2)}\n`);
    if (!same(state, result.state)) write(statePath, `${JSON.stringify(result.state, null, 2)}\n`);
    write(join(root, 'content/generated/linkedin-sync-report.md'), body);
  }
  console.log(body);
  return result;
}

export function isMain(name: string): boolean {
  return Boolean(
    process.argv[1] &&
      resolve(process.argv[1])
        .replace(/\\/g, '/')
        .match(new RegExp(`/${name}\\.[cm]?[jt]s$`)),
  );
}
