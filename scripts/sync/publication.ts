import type { Profile } from '../../src/lib/profile.schema';
import { clone, same, type SyncState } from './common';
import type { GitHubData } from './github';

export type PublicationFiles = {
  profile: Profile;
  github: GitHubData;
  state: SyncState | null;
};

export function automaticChanges(base: PublicationFiles, next: PublicationFiles): PublicationFiles {
  const result = clone(base);

  for (const project of result.profile.projects) {
    const updated = next.profile.projects.find((p) => p.id === project.id);
    if (
      updated?.hidden &&
      (updated.archiveReason === 'private' || updated.archiveReason === 'unavailable') &&
      (!project.hidden || project.archiveReason !== updated.archiveReason)
    ) {
      project.hidden = true;
      project.archived = true;
      project.pendingReview = true;
      project.archiveReason = updated.archiveReason;
      if (project.repo) delete result.github.repos[project.repo];
    }
  }

  const baseRepos = new Set(result.profile.projects.map((p) => p.repo).filter(Boolean));
  for (const [repo, meta] of Object.entries(next.github.repos)) {
    const hidden = result.profile.projects.some((p) => p.repo === repo && p.hidden);
    if (hidden) continue;
    if (Object.prototype.hasOwnProperty.call(base.github.repos, repo) || baseRepos.has(repo)) {
      result.github.repos[repo] = clone(meta);
    }
  }
  if (!same(result.github.repos, base.github.repos)) {
    result.github.generatedAt = next.github.generatedAt;
  }

  // Persist monitoring independently so repeated failures are detected while a review PR is open.
  if (next.state?.health || result.state?.health) {
    result.state ||= { version: 1, linkedin: {}, github: {} };
    if (next.state?.health) result.state.health = clone(next.state.health);
    else delete result.state.health;
  }

  // A state-only synchronization can be saved directly when no public content needs review.
  if (same(base.profile, next.profile) && same(result.github, next.github)) {
    result.state = clone(next.state);
  }

  if (!same(base.profile, result.profile)) {
    result.profile.meta = clone(next.profile.meta);
  }
  return result;
}

export function classifyPublication(
  base: PublicationFiles,
  next: PublicationFiles,
  logosChanged = false,
): 'none' | 'auto' | 'review' {
  if (same(base, next) && !logosChanged) return 'none';
  const automatic = automaticChanges(base, next);
  if (!logosChanged && same(automatic, next)) return 'auto';
  return 'review';
}
