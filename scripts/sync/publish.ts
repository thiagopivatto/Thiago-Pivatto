import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { ProfileSchema } from '../../src/lib/profile.schema';
import { same, type SyncState } from './common';
import type { GitHubData } from './github';
import { automaticChanges, classifyPublication, type PublicationFiles } from './publication';

const PROFILE = 'content/profile.json';
const GITHUB = 'content/generated/github.json';
const STATE = 'content/generated/profile-sync.json';
const BRANCH = 'automation/sync-profile';
const PATHS = [PROFILE, GITHUB, STATE, 'public/logos'];

function run(command: string, args: string[], input?: string | Buffer): string {
  return execFileSync(command, args, {
    encoding: 'utf8',
    input,
    stdio: ['pipe', 'pipe', 'pipe'],
    maxBuffer: 20 * 1024 * 1024,
  }).trim();
}
const git = (...args: string[]) => run('git', args);

function original(path: string): string | null {
  try {
    return execFileSync('git', ['show', `HEAD:${path}`], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 20 * 1024 * 1024,
    });
  } catch {
    return null;
  }
}

function current(path: string): Buffer | null {
  return existsSync(path) ? readFileSync(path) : null;
}

function write(path: string, content: string | Buffer | null) {
  if (content === null) {
    rmSync(path, { force: true });
    return;
  }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

function parseFiles(read: (path: string) => string | Buffer | null): PublicationFiles {
  const profile = read(PROFILE);
  const github = read(GITHUB);
  const state = read(STATE);
  if (!profile || !github) throw new Error('Profile synchronization files are missing.');
  return {
    profile: ProfileSchema.parse(JSON.parse(profile.toString())),
    github: JSON.parse(github.toString()) as GitHubData,
    state: state ? (JSON.parse(state.toString()) as SyncState) : null,
  };
}

function stage() {
  const paths = PATHS.filter((path) => existsSync(path) || Boolean(git('ls-files', '--', path)));
  git('add', '--all', '--', ...paths);
}

function commit(message: string) {
  git(
    '-c', 'user.name=github-actions[bot]',
    '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com',
    'commit', '-m', message,
  );
}

function hasStagedChanges(): boolean {
  return Boolean(git('diff', '--cached', '--name-only'));
}

type Pull = { number: number; html_url: string; head: { ref: string } };

function main() {
  if (process.env.PROFILE_SYNC_PUBLISH !== 'true') {
    throw new Error('Publication is disabled by PROFILE_SYNC_PUBLISH.');
  }
  const baseBranch = process.env.PROFILE_SYNC_BASE_BRANCH;
  const repository = process.env.GITHUB_REPOSITORY;
  if (!baseBranch || !repository) throw new Error('Missing publication branch or repository.');
  if (process.env.GITHUB_REF !== `refs/heads/${baseBranch}`) {
    throw new Error('Publication is allowed only from the default branch.');
  }

  const baseRaw = {
    profile: original(PROFILE),
    github: original(GITHUB),
    state: original(STATE),
  };
  const full = {
    profile: current(PROFILE),
    github: current(GITHUB),
    state: current(STATE),
  };
  const base = parseFiles((path) =>
    path === PROFILE ? baseRaw.profile : path === GITHUB ? baseRaw.github : baseRaw.state,
  );
  const next = parseFiles(current);
  const changedLogos = git('status', '--porcelain', '--', 'public/logos');
  const mode = classifyPublication(base, next, Boolean(changedLogos));
  if (mode === 'none') {
    console.log('No synchronization changes to publish.');
    return;
  }

  const logoFiles = new Map<string, Buffer | null>();
  if (changedLogos) {
    const names = execFileSync('git', ['status', '--porcelain', '-z', '--untracked-files=all', '--', 'public/logos'], {
      encoding: 'utf8',
    }).split('\0').filter(Boolean);
    for (const entry of names) {
      const path = entry.slice(3);
      logoFiles.set(path, current(path));
    }
  }

  const automatic = mode === 'auto' ? next : automaticChanges(base, next);

  if (mode === 'review') {
    const writeSelected = (path: string, value: unknown, before: unknown, raw: string | null) => {
      if (same(value, before)) write(path, raw);
      else write(path, `${JSON.stringify(value, null, 2)}\n`);
    };
    writeSelected(PROFILE, automatic.profile, base.profile, baseRaw.profile);
    writeSelected(GITHUB, automatic.github, base.github, baseRaw.github);
    writeSelected(STATE, automatic.state, base.state, baseRaw.state);
    for (const path of Array.from(logoFiles.keys())) {
      const previous = originalBinary(path);
      write(path, previous);
    }
  }

  stage();
  if (hasStagedChanges()) {
    commit('chore: update portfolio synchronization status');
    git('push', 'origin', `HEAD:refs/heads/${baseBranch}`);
    console.log('Published automatic synchronization changes.');
  }

  if (mode === 'auto') return;

  write(PROFILE, full.profile);
  write(GITHUB, full.github);
  write(STATE, full.state);
  for (const [path, content] of Array.from(logoFiles)) write(path, content);
  stage();

  const tree = git('write-tree');
  const parent = git('rev-parse', 'HEAD');
  const remote = git('ls-remote', '--heads', 'origin', `refs/heads/${BRANCH}`);
  let remoteSha = remote ? remote.split(/\s+/)[0]! : '';
  let unchanged = false;

  if (remoteSha) {
    git('fetch', 'origin', `refs/heads/${BRANCH}`);
    remoteSha = git('rev-parse', 'FETCH_HEAD');
    unchanged = git('rev-parse', `${remoteSha}^{tree}`) === tree &&
      git('merge-base', parent, remoteSha) === parent;
  }

  if (!unchanged) {
    const args = [
      '-c', 'user.name=github-actions[bot]',
      '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com',
      'commit-tree', tree, '-p', parent,
    ];
    // Keep the automation branch history so updating it never requires a force push.
    if (remoteSha) args.push('-p', remoteSha);
    args.push('-m', 'chore: sync portfolio from LinkedIn and GitHub');
    const sha = git(...args);
    git('push', 'origin', `${sha}:refs/heads/${BRANCH}`);
  }

  const pulls = JSON.parse(
    run('gh', [
      'api',
      `repos/${repository}/pulls?state=open&base=${encodeURIComponent(baseBranch)}&head=${encodeURIComponent(`${repository.split('/')[0]}:${BRANCH}`)}`,
    ]),
  ) as Pull[];

  const reportPath = process.env.PROFILE_SYNC_REPORT;
  const report = reportPath && existsSync(reportPath) ? readFileSync(reportPath, 'utf8') : '';
  const body = [
    'Automated profile synchronization. Review the changes and the Vercel preview before merging.',
    '',
    report.slice(0, 55000),
  ].join('\n');

  const temp = mkdtempSync(join(tmpdir(), 'profile-sync-'));
  try {
    const payload = join(temp, 'payload.json');
    writeFileSync(
      payload,
      JSON.stringify(
        pulls[0]
          ? { body }
          : {
              title: 'chore: sync portfolio from LinkedIn and GitHub',
              head: BRANCH,
              base: baseBranch,
              body,
            },
      ),
    );
    const endpoint = pulls[0]
      ? `repos/${repository}/pulls/${pulls[0].number}`
      : `repos/${repository}/pulls`;
    const result = JSON.parse(
      run('gh', ['api', '--method', pulls[0] ? 'PATCH' : 'POST', endpoint, '--input', payload]),
    ) as Pull;
    console.log(`Review pull request: ${result.html_url}`);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

function originalBinary(path: string): Buffer | null {
  try {
    return execFileSync('git', ['show', `HEAD:${path}`], {
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 20 * 1024 * 1024,
    });
  } catch {
    return null;
  }
}

main();
