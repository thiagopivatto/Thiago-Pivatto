import type { Profile, Project } from '../../src/lib/profile.schema';
import { httpUrl, kebab, normalize, same, uniqueId, type SyncState } from './common';

export type RepoMeta = {
  status: 'passing' | 'failing' | 'unknown';
  updatedAt: string | null;
  stars: number;
  language: string | null;
};

export type GitHubData = {
  generatedAt: string | null;
  repos: Record<string, RepoMeta>;
};

export type GitHubRepo = {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  homepage: string | null;
  language: string | null;
  topics?: string[];
  private: boolean;
  fork: boolean;
  archived?: boolean;
  pushed_at?: string | null;
  stargazers_count?: number;
  owner?: { login: string };
};

export type GitHubProjectData = {
  repo: GitHubRepo;
  languages: string[];
  readme: string;
  meta: RepoMeta;
};

export type GitHubSnapshot = {
  projects: { data: GitHubProjectData; existingId?: string }[];
  warnings: string[];
};

export function readmeSummary(readme: string): string {
  const clean = readme
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/<[^>]*>/g, '');
  const paragraphs = clean.split(/\r?\n\s*\r?\n/);
  for (const paragraph of paragraphs) {
    const lines = paragraph
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !/^(#|!\[|\[!\[|---|\||>|\[.*\]:)/.test(l));
    const value = lines
      .join(' ')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/[*_`]/g, '')
      .replace(/^[-+]\s+/, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (value.length >= 20) {
      if (value.length <= 400) return value;
      return value.slice(0, 397).replace(/\s+\S*$/, '') + '...';
    }
  }
  return '';
}

export async function fetchGitHubSnapshot(
  profile: Profile,
  options: { token?: string; fetch?: typeof fetch } = {},
): Promise<GitHubSnapshot> {
  const request = options.fetch ?? fetch;
  const owner = new URL(profile.contact.github).pathname.split('/').filter(Boolean)[0];
  if (!owner) throw new Error('GitHub profile URL has no username.');

  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'thiagopivatto-portfolio',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  async function get(path: string, raw = false): Promise<Response> {
    return request(`https://api.github.com${path}`, {
      headers: raw ? { ...headers, Accept: 'application/vnd.github.raw+json' } : headers,
      redirect: 'follow',
      signal: AbortSignal.timeout(20000),
    });
  }

  async function json<T>(path: string): Promise<T> {
    const res = await get(path);
    if (!res.ok) throw new Error(`GitHub ${path} returned HTTP ${res.status}.`);
    return (await res.json()) as T;
  }

  const repoPath = (repo: string) => repo.split('/').map(encodeURIComponent).join('/');
  const listed: GitHubRepo[] = [];
  for (let page = 1; ; page++) {
    const batch = await json<GitHubRepo[]>(
      `/users/${encodeURIComponent(owner)}/repos?type=owner&per_page=100&page=${page}`,
    );
    if (!Array.isArray(batch)) throw new Error('GitHub returned an invalid repository list.');
    listed.push(...batch);
    if (batch.length < 100) break;
  }

  const warnings: string[] = [];
  const selected: { repo: GitHubRepo; existingId?: string }[] = [];
  const selectedIds = new Set<number>();

  for (const project of profile.projects) {
    if (!project.repo || project.category !== 'featured') continue;
    let repo =
      listed.find((r) => project.githubId && r.id === project.githubId) ||
      listed.find((r) => r.full_name.toLowerCase() === project.repo!.toLowerCase());
    if (!repo) {
      const res = await get(`/repos/${repoPath(project.repo)}`);
      if (res.status === 404) {
        warnings.push(`GitHub repository ${project.repo} is unavailable; existing project preserved.`);
        continue;
      }
      if (!res.ok) throw new Error(`GitHub repository ${project.repo} returned HTTP ${res.status}.`);
      repo = (await res.json()) as GitHubRepo;
    }
    if (repo.private) {
      warnings.push(`GitHub repository ${project.repo} is private; skipped.`);
      continue;
    }
    if (!selectedIds.has(repo.id)) {
      selected.push({ repo, existingId: project.id });
      selectedIds.add(repo.id);
    }
  }

  for (const repo of listed) {
    if (
      !selectedIds.has(repo.id) &&
      !repo.private &&
      !repo.fork &&
      !repo.archived &&
      (repo.topics || []).some((topic) => topic.toLowerCase() === 'portfolio') &&
      (!repo.owner || repo.owner.login.toLowerCase() === owner.toLowerCase())
    ) {
      selected.push({ repo });
      selectedIds.add(repo.id);
    }
  }

  const projects: GitHubSnapshot['projects'] = [];
  for (const item of selected) {
    const { repo } = item;
    const path = `/repos/${repoPath(repo.full_name)}`;
    const languages = await json<Record<string, number>>(`${path}/languages`);
    const readmeRes = await get(`${path}/readme`, true);
    if (!readmeRes.ok && readmeRes.status !== 404) {
      throw new Error(`GitHub README for ${repo.full_name} returned HTTP ${readmeRes.status}.`);
    }
    const readme = readmeRes.ok ? await readmeRes.text() : '';

    let status: RepoMeta['status'] = 'unknown';
    const runs = await get(`${path}/actions/runs?per_page=1`);
    if (runs.ok) {
      const body = (await runs.json()) as { workflow_runs?: { conclusion?: string | null }[] };
      const conclusion = body.workflow_runs?.[0]?.conclusion;
      if (conclusion === 'success') status = 'passing';
      else if (conclusion === 'failure') status = 'failing';
    } else if (runs.status === 403 || runs.status === 429) {
      throw new Error(`GitHub Actions for ${repo.full_name} returned HTTP ${runs.status}.`);
    }

    projects.push({
      existingId: item.existingId,
      data: {
        repo,
        languages: Object.entries(languages)
          .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
          .map(([name]) => name),
        readme,
        meta: {
          status,
          updatedAt: repo.pushed_at ?? null,
          stars: repo.stargazers_count ?? 0,
          language: repo.language,
        },
      },
    });
  }
  return { projects, warnings };
}

export function mergeGitHub(
  profile: Profile,
  snapshot: GitHubSnapshot,
  state: SyncState,
  previousMeta: GitHubData,
  report: string[],
): GitHubData {
  const repos: Record<string, RepoMeta> = { ...previousMeta.repos };

  for (const { data, existingId } of snapshot.projects) {
    const { repo } = data;
    if (repo.private) continue;
    const key = String(repo.id);
    const previous = state.github[key];
    const description = repo.description?.trim() || readmeSummary(data.readme);
    const homepage = httpUrl(repo.homepage);
    const current = {
      fullName: repo.full_name,
      description: repo.description?.trim() || '',
      readmeSummary: readmeSummary(data.readme),
      homepage: homepage || '',
      languages: data.languages,
    };
    const existing = existingId
      ? profile.projects.find((p) => p.id === existingId)
      : profile.projects.find((p) => p.githubId === repo.id);

    if (existing) {
      const before = JSON.stringify(existing);
      if (existing.repo && existing.repo !== repo.full_name) {
        delete repos[existing.repo];
        report.push(`~ project ${existing.id}: repository renamed from ${existing.repo} to ${repo.full_name}`);
      }
      existing.repo = repo.full_name;
      existing.repoUrl = repo.html_url;
      existing.githubId = repo.id;

      if (previous) {
        if (description && (previous.description !== current.description || (!current.description && previous.readmeSummary !== current.readmeSummary))) {
          existing.description = { en: description };
        }
        if (previous.homepage !== current.homepage && homepage) {
          existing.liveUrl = homepage;
        }
        if (!same(previous.languages, current.languages)) {
          const oldLanguages = Array.isArray(previous.languages) ? (previous.languages as string[]) : [];
          const retained = existing.stack.filter(
            (item) =>
              !oldLanguages.some((l) => normalize(l) === normalize(item)) ||
              data.languages.some((l) => normalize(l) === normalize(item)),
          );
          for (const language of data.languages) {
            if (!retained.some((item) => normalize(item) === normalize(language))) retained.push(language);
          }
          existing.stack = retained;
        }
      }
      // The first synchronization records a baseline and preserves curated project content.
      if (before !== JSON.stringify(existing)) report.push(`~ project: ${existing.name}`);
    } else {
      if (repo.fork) continue;
      const summary = description || repo.name;
      const project: Project = {
        id: uniqueId(kebab(repo.name), profile.projects.map((p) => p.id)),
        name: repo.name,
        tagline: {
          en: repo.description?.trim() || 'Open-source project on GitHub',
          ...(repo.description?.trim()
            ? {}
            : { 'pt-br': 'Projeto de código aberto no GitHub', es: 'Proyecto de código abierto en GitHub' }),
        },
        description: { en: summary },
        stack: data.languages.length ? data.languages : repo.language ? [repo.language] : [],
        repoUrl: repo.html_url,
        repo: repo.full_name,
        ...(homepage ? { liveUrl: homepage } : {}),
        testing: [],
        category: 'featured',
        source: 'github',
        githubId: repo.id,
      };
      const academicIndex = profile.projects.findIndex((p) => p.category === 'academic');
      if (academicIndex >= 0) profile.projects.splice(academicIndex, 0, project);
      else profile.projects.push(project);
      report.push(`+ project: ${project.name}`);
    }

    // Store only visible status changes; stars and push timestamps would cause daily noise.
    const old = repos[repo.full_name];
    if (!old || old.status !== data.meta.status || old.language !== data.meta.language) {
      repos[repo.full_name] = data.meta;
      report.push(`~ GitHub metadata: ${repo.full_name}`);
    }
    state.github[key] = current;
  }

  return {
    generatedAt: same(repos, previousMeta.repos) ? previousMeta.generatedAt : new Date().toISOString(),
    repos,
  };
}
