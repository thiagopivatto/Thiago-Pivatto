#!/usr/bin/env tsx
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ProfileSchema } from '../src/lib/profile.schema';

const ROOT = process.cwd();
const OUT = join(ROOT, 'content/generated/github.json');
const CACHE = OUT;

type RepoMeta = {
  status: 'passing' | 'failing' | 'unknown';
  updatedAt: string | null;
  stars: number;
  language: string | null;
};

async function fetchRepo(repo: string, token?: string): Promise<RepoMeta> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'thiagopivatto-portfolio',
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const repoRes = await fetch(`https://api.github.com/repos/${repo}`, { headers });
  if (repoRes.status === 403) throw new Error('rate_limited');
  if (!repoRes.ok) {
    return { status: 'unknown', updatedAt: null, stars: 0, language: null };
  }
  const repoJson = (await repoRes.json()) as {
    stargazers_count?: number;
    language?: string;
    pushed_at?: string;
  };

  const wfRes = await fetch(`https://api.github.com/repos/${repo}/actions/runs?per_page=1`, {
    headers,
  });
  let status: RepoMeta['status'] = 'unknown';
  if (wfRes.ok) {
    const wf = (await wfRes.json()) as {
      workflow_runs?: Array<{ conclusion?: string | null; status?: string }>;
    };
    const run = wf.workflow_runs?.[0];
    if (run?.conclusion === 'success') status = 'passing';
    else if (run?.conclusion === 'failure') status = 'failing';
  }

  return {
    status,
    updatedAt: repoJson.pushed_at ?? null,
    stars: repoJson.stargazers_count ?? 0,
    language: repoJson.language ?? null,
  };
}

async function main() {
  mkdirSync(join(ROOT, 'content/generated'), { recursive: true });
  const profile = ProfileSchema.parse(
    JSON.parse(readFileSync(join(ROOT, 'content/profile.json'), 'utf8')),
  );
  let cached: { generatedAt: string | null; repos: Record<string, RepoMeta> } = {
    generatedAt: null,
    repos: {},
  };
  try {
    cached = JSON.parse(readFileSync(CACHE, 'utf8'));
  } catch {
    // empty
  }

  const token = process.env.GITHUB_TOKEN;
  const repos = profile.projects.map((p) => p.repo).filter(Boolean) as string[];
  const next = { ...cached.repos };

  try {
    for (const repo of repos) {
      next[repo] = await fetchRepo(repo, token);
    }
    writeFileSync(
      OUT,
      `${JSON.stringify({ generatedAt: new Date().toISOString(), repos: next }, null, 2)}\n`,
    );
    console.log(`Updated GitHub metadata for ${repos.length} repos`);
  } catch (error) {
    if (error instanceof Error && error.message === 'rate_limited') {
      console.warn('Rate limited — keeping cached github.json');
      writeFileSync(OUT, `${JSON.stringify(cached, null, 2)}\n`);
      return;
    }
    throw error;
  }
}

main();
