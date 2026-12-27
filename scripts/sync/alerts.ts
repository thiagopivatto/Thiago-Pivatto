import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { emptyState, type SyncState } from './common';
import { alertThreshold, failingSources } from './health';

const TITLE = 'Profile synchronization: repeated source failures';

type Issue = { number: number; title: string; body?: string; pull_request?: unknown };

function api<T>(method: string, endpoint: string, body?: unknown): T {
  const args = ['api', '--method', method, endpoint];
  if (body !== undefined) args.push('--input', '-');
  const output = execFileSync('gh', args, {
    encoding: 'utf8',
    input: body === undefined ? undefined : JSON.stringify(body),
    maxBuffer: 10 * 1024 * 1024,
  });
  return JSON.parse(output) as T;
}

export function alertBody(state: SyncState, threshold = 3, runUrl?: string): string | null {
  const failures = failingSources(state, threshold);
  if (!failures.length) return null;
  return [
    'The following profile synchronization sources have failed repeatedly:',
    '',
    ...failures.map(
      (f) =>
        `- **${f.source}**: ${f.failedDays.length} failed days since ${f.firstFailure}; last failure ${f.lastFailure}. ${f.message.replace(/[<>]/g, '')}`,
    ),
    '',
    'Previous profile content has been retained. For LinkedIn, provide a fresh official data export as described in the README.',
    ...(runUrl ? ['', `Latest workflow run: ${runUrl}`] : []),
  ].join('\n');
}

function main() {
  if (process.env.PROFILE_SYNC_PUBLISH !== 'true') {
    console.log('Synchronization alerts are disabled because publication is disabled.');
    return;
  }
  const repository = process.env.GITHUB_REPOSITORY;
  if (!repository) throw new Error('Missing GITHUB_REPOSITORY.');
  const path = 'content/generated/profile-sync.json';
  const state = existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as SyncState) : emptyState();
  const runUrl =
    process.env.GITHUB_RUN_ID && process.env.GITHUB_SERVER_URL
      ? `${process.env.GITHUB_SERVER_URL}/${repository}/actions/runs/${process.env.GITHUB_RUN_ID}`
      : undefined;
  const body = alertBody(state, alertThreshold(process.env.PROFILE_SYNC_ALERT_DAYS), runUrl);

  let existing: Issue | undefined;
  for (let page = 1; ; page++) {
    const issues = api<Issue[]>(
      'GET',
      `repos/${repository}/issues?state=open&per_page=100&page=${page}`,
    );
    existing = issues.find((issue) => !issue.pull_request && issue.title === TITLE);
    if (existing || issues.length < 100) break;
  }

  if (body && existing) {
    api('PATCH', `repos/${repository}/issues/${existing.number}`, { body });
    console.log(`Updated synchronization alert #${existing.number}.`);
  } else if (body) {
    const created = api<Issue>('POST', `repos/${repository}/issues`, { title: TITLE, body });
    console.log(`Created synchronization alert #${created.number}.`);
  } else if (existing) {
    api('PATCH', `repos/${repository}/issues/${existing.number}`, { state: 'closed', state_reason: 'completed' });
    console.log(`Closed recovered synchronization alert #${existing.number}.`);
  }
}

if (process.argv[1] && /[\\/]alerts\.[cm]?[jt]s$/.test(process.argv[1])) main();
