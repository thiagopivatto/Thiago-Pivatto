import type { Profile, Project } from '../../src/lib/profile.schema';
import { httpUrl, kebab, normalize, same, uniqueId, type SyncState } from './common';
import { fetchWithRetry, mapConcurrent, type RetryOptions } from './http';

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

export type UnavailableRepo = {
  projectId: string;
  repo: string;
  reason: 'private' | 'unavailable';
};

export type GitHubSnapshot = {
  projects: { data: GitHubProjectData; existingId?: string }[];
  warnings: string[];
  unavailable?: UnavailableRepo[];
  publicAgain?: string[];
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
  options: { token?: string; fetch?: typeof fetch; concurrency?: number; retry?: RetryOptions } = {},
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
    return fetchWithRetry(
      request,
      `https://api.github.com${path}`,
      () => ({
        headers: raw ? { ...headers, Accept: 'application/vnd.github.raw+json' } : headers,
        redirect: 'follow',
        signal: AbortSignal.timeout(20000),
      }),
      options.retry,
    );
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
  const unavailable: UnavailableRepo[] = [];
  const publicAgain: string[] = [];
  const selected: { repo: GitHubRepo; existingId?: string }[] = [];
  const selectedIds = new Set<number>();
  const concurrency = options.concurrency ?? 4;

  const existingProjects = profile.projects.filter((project) => Boolean(project.repo));
  const resolved = await mapConcurrent(existingProjects, concurrency, async (project) => {
    let repo =
      listed.find((r) => project.githubId && r.id === project.githubId) ||
      listed.find((r) => r.full_name.toLowerCase() === project.repo!.toLowerCase());
    if (!repo) {
      const res = await get(`/repos/${repoPath(project.repo!)}`);
      if (res.status === 404 || res.status === 410) {
        return { project, repo: undefined };
      }
      if (!res.ok) throw new Error(`GitHub repository ${project.repo} returned HTTP ${res.status}.`);
      repo = (await res.json()) as GitHubRepo;
    }
    return { project, repo };
  });

  for (const { project, repo } of resolved) {
    if (!repo) {
      unavailable.push({ projectId: project.id, repo: project.repo!, reason: 'unavailable' });
      warnings.push(`GitHub repository ${project.repo} is unavailable (deleted or private); existing project preserved for review.`);
      continue;
    }
    if (repo.private || (repo as GitHubRepo & { visibility?: string }).visibility === 'private') {
      unavailable.push({ projectId: project.id, repo: project.repo!, reason: 'private' });
      warnings.push(`GitHub repository ${project.repo} is private; existing project preserved and hidden.`);
      continue;
    }
    // Academic projects remain manually maintained; only their repository visibility is checked.
    if (project.category !== 'featured') {
      if (project.archiveReason === 'private' || project.archiveReason === 'unavailable') {
        publicAgain.push(project.id);
      }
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

  const details = await mapConcurrent(selected, concurrency, async (item): Promise<GitHubSnapshot['projects'][number] | null> => {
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

    return {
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
    };
  });
  const projects = details.filter((item): item is GitHubSnapshot['projects'][number] => item !== null);
  return {
    projects,
    warnings,
    ...(unavailable.length ? { unavailable } : {}),
    ...(publicAgain.length ? { publicAgain } : {}),
  };
}

export function mergeGitHub(
  profile: Profile,
  snapshot: GitHubSnapshot,
  state: SyncState,
  previousMeta: GitHubData,
  report: string[],
): GitHubData {
  const repos: Record<string, RepoMeta> = { ...previousMeta.repos };

  const unavailable = [...(snapshot.unavailable || [])];
  for (const { data, existingId } of snapshot.projects) {
    const { repo } = data;
    if (repo.private) {
      const existing = profile.projects.find(
        (p) => p.id === existingId || p.githubId === repo.id || p.repo?.toLowerCase() === repo.full_name.toLowerCase(),
      );
      if (existing && !unavailable.some((u) => u.projectId === existing.id)) {
        unavailable.push({ projectId: existing.id, repo: existing.repo || repo.full_name, reason: 'private' });
      }
      continue;
    }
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

      if (existing.archiveReason === 'private' || existing.archiveReason === 'unavailable') {
        restoreProject(existing);
        report.push(`~ project ${existing.id}: GitHub repository is public again; visibility restored`);
      }
      if (repo.archived && !existing.archived) {
        existing.archived = true;
        existing.pendingReview = true;
        existing.archiveReason = 'archived';
        report.push(`! project ${existing.id}: GitHub repository is archived; pending review`);
      } else if (!repo.archived && existing.archiveReason === 'archived') {
        restoreProject(existing);
        report.push(`~ project ${existing.id}: GitHub repository is active again`);
      }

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

  applyGitHubVisibility(profile, { ...snapshot, unavailable }, repos, report);

  return {
    generatedAt: same(repos, previousMeta.repos) ? previousMeta.generatedAt : new Date().toISOString(),
    repos,
  };
}

function restoreProject(project: Project) {
  if (project.archiveReason === 'private' || project.archiveReason === 'unavailable') {
    delete project.hidden;
  }
  delete project.archived;
  delete project.pendingReview;
  delete project.archiveReason;
}

export function applyGitHubVisibility(
  profile: Profile,
  snapshot: Pick<GitHubSnapshot, 'unavailable' | 'publicAgain'>,
  repos: Record<string, RepoMeta>,
  report: string[],
) {
  for (const entry of snapshot.unavailable || []) {
    const project = profile.projects.find((p) => p.id === entry.projectId);
    if (!project) continue;
    const changed =
      !project.hidden ||
      !project.archived ||
      !project.pendingReview ||
      project.archiveReason !== entry.reason;
    project.hidden = true;
    project.archived = true;
    project.pendingReview = true;
    project.archiveReason = entry.reason;
    if (project.repo) delete repos[project.repo];
    delete repos[entry.repo];
    if (changed) {
      report.push(
        `! project ${project.id}: GitHub repository ${entry.repo} is ${entry.reason}; retained, hidden from public site, and marked for review`,
      );
    }
  }
  for (const id of snapshot.publicAgain || []) {
    const project = profile.projects.find((p) => p.id === id);
    if (project && (project.archiveReason === 'private' || project.archiveReason === 'unavailable')) {
      restoreProject(project);
      report.push(`~ project ${project.id}: GitHub repository is public again; visibility restored`);
    }
  }
}
