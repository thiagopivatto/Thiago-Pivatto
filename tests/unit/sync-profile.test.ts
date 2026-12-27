import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ProfileSchema } from '../../src/lib/profile.schema';
import { extractLinkedIn, parseDate } from '../../scripts/sync/linkedin';
import {
  fetchGitHubSnapshot,
  type GitHubRepo,
  type GitHubSnapshot,
} from '../../scripts/sync/github';
import { emptyState } from '../../scripts/sync/common';
import { runSync } from '../../scripts/sync-profile';

const loadProfile = () =>
  ProfileSchema.parse(JSON.parse(readFileSync(join(process.cwd(), 'content/profile.json'), 'utf8')));

function page(experience: string, structured: unknown[] = []) {
  return `<html><head><script type="application/ld+json">${JSON.stringify({
    '@graph': [{ '@type': 'Person', name: 'Thiago Pivatto', worksFor: structured }],
  })}</script></head><body>
  <section data-section="experience"><h2>Experience</h2><ul>${experience}</ul></section>
  <section data-section="certifications"><ul><li class="profile-section-card">
    <h3>New Certification</h3><h4>Issuer</h4><div><time>Mar 2026</time></div>
  </li></ul></section>
  <section data-section="skills"><ul><li class="profile-section-card"><h3>New Skill</h3></li></ul></section>
  </body></html>`;
}

const visibleExperience = `
<li class="profile-section-card"><div>
  <h3>Persistent Systems</h3><h4>Senior QA Engineer</h4>
  <div class="text-color-text-low-emphasis">
    <span class="date-range"><time>Apr 2025</time> - <time>Dec 2026</time></span>
    <p>Remote</p>
  </div>
  <p class="description">• Tested 42 releases.<br>• Reviewed automation.</p>
</div></li>
<li class="profile-section-card"><div>
  <h3>New Company</h3><h4>QA Lead</h4>
  <div class="text-color-text-low-emphasis">
    <span class="date-range"><time>Jan 2027</time> - <time>Present</time></span>
    <p>São Paulo</p>
  </div>
</div></li>`;

function repo(id: number, name: string, extra: Partial<GitHubRepo> = {}): GitHubRepo {
  return {
    id,
    name,
    full_name: `thiagopivatto/${name}`,
    html_url: `https://github.com/thiagopivatto/${name}`,
    description: `Description of ${name}`,
    homepage: null,
    language: 'TypeScript',
    topics: [],
    private: false,
    fork: false,
    owner: { login: 'thiagopivatto' },
    ...extra,
  };
}

function snapshot(repos: GitHubRepo[], existing: Record<number, string> = {}): GitHubSnapshot {
  return {
    warnings: [],
    projects: repos.map((r) => ({
      existingId: existing[r.id],
      data: {
        repo: r,
        languages: ['TypeScript'],
        readme: '# Project\n\nA detailed project description from the README.',
        meta: { status: 'passing', updatedAt: null, stars: 0, language: 'TypeScript' },
      },
    })),
  };
}

const emptyGitHub = async (): Promise<GitHubSnapshot> => ({ projects: [], warnings: [] });

describe('LinkedIn public extraction', () => {
  it('extracts visible experiences and additional sections', () => {
    const data = extractLinkedIn(page(visibleExperience));
    expect(data.experiences).toHaveLength(2);
    expect(data.experiences[0]).toMatchObject({
      company: 'Persistent Systems',
      title: 'Senior QA Engineer',
      start: '2025-04',
      end: '2026-12',
      location: 'Remote',
      description: '• Tested 42 releases.\n• Reviewed automation.',
    });
    expect(data.experiences[1]).toMatchObject({ company: 'New Company', end: null });
    expect(data.certifications[0]).toEqual({ name: 'New Certification', issuer: 'Issuer', year: 2026 });
    expect(data.skills).toEqual(['New Skill']);
  });

  it('extracts grouped roles and structured data', () => {
    const grouped = `<li class="profile-section-card"><div><h3>Sopra Banking Software</h3><ul>
      <li><h3>QA Team Lead</h3><span class="date-range"><time>Apr 2018</time> - <time>Oct 2020</time></span></li>
      <li><h3>QA Intern</h3><span class="date-range"><time>Aug 2017</time> - <time>Apr 2018</time></span></li>
    </ul></div></li>`;
    const data = extractLinkedIn(
      page(grouped, [
        {
          '@type': 'Organization',
          name: 'Structured Company',
          member: { '@type': 'OrganizationRole', description: 'Tester', startDate: '2024-02' },
        },
      ]),
    );
    expect(data.experiences.map((e) => [e.company, e.title])).toEqual([
      ['Sopra Banking Software', 'QA Team Lead'],
      ['Sopra Banking Software', 'QA Intern'],
      ['Structured Company', 'Tester'],
    ]);
  });

  it('ignores masked experiences', () => {
    const data = extractLinkedIn(
      page(`<li class="profile-section-card"><h3>Persistent Systems</h3><h4>****** ********</h4></li>`),
    );
    expect(data.experiences).toEqual([]);
    expect(data.hiddenExperiences).toBe(1);
    expect(data.warnings.length).toBeGreaterThan(0);
  });

  it('rejects login pages', () => {
    expect(() => extractLinkedIn('<html><body><form>Sign in</form></body></html>')).toThrow(
      /expected public profile/,
    );
  });

  it('parses dates in supported languages', () => {
    expect(parseDate('abr de 2025')).toBe('2025-04');
    expect(parseDate('enero 2024')).toBe('2024-01');
    expect(parseDate('2020')).toBe('2020');
    expect(parseDate('******')).toBeUndefined();
  });
});

describe('profile synchronization', () => {
  it('preserves curated data initially and applies later LinkedIn changes', async () => {
    const profile = loadProfile();
    const first = await runSync(
      { profile, state: emptyState(), github: { generatedAt: null, repos: {} } },
      { linkedin: async () => extractLinkedIn(page(visibleExperience)), github: emptyGitHub },
    );
    const original = profile.positions.find((p) => p.id === 'ascensus-2025')!;
    const preserved = first.profile.positions.find((p) => p.id === 'ascensus-2025')!;
    expect(preserved).toEqual(original);
    expect(first.profile.positions.find((p) => p.title === 'QA Lead')).toMatchObject({
      bullets: [],
      end: null,
      source: 'linkedin-public',
    });
    expect(first.profile.basics).toEqual(profile.basics);
    expect(first.profile.highlights).toEqual(profile.highlights);
    expect(first.profile.logoRailOrgIds).toEqual(profile.logoRailOrgIds);
    expect(first.profile.contact).toEqual(profile.contact);
    expect(first.profile.skills.find((s) => s.name === 'New Skill')).toBeUndefined();
    expect(first.state.pendingSkills).toContain('New Skill');

    const changedHtml = page(
      visibleExperience
        .replace('Senior QA Engineer', 'Principal QA Engineer')
        .replace('Tested 42 releases.', 'Tested 43 releases.'),
    );
    const second = await runSync(
      { profile: first.profile, state: first.state, github: first.github },
      { linkedin: async () => extractLinkedIn(changedHtml), github: emptyGitHub },
    );
    expect(second.profile.positions.find((p) => p.id === 'ascensus-2025')).toMatchObject({
      title: 'Principal QA Engineer',
      clientId: 'ascensus',
      employerId: 'persistent',
      metricIds: original.metricIds,
      source: 'linkedin-public',
    });

    const third = await runSync(
      { profile: second.profile, state: second.state, github: second.github },
      { linkedin: async () => extractLinkedIn(changedHtml), github: emptyGitHub },
    );
    expect(third.profile).toEqual(second.profile);
    expect(third.state).toEqual(second.state);
  });

  it('keeps previous content when LinkedIn is blocked and still updates GitHub', async () => {
    const profile = loadProfile();
    const result = await runSync(
      { profile, state: emptyState(), github: { generatedAt: null, repos: {} } },
      {
        linkedin: async () => {
          throw new Error('blocked');
        },
        github: async () => snapshot([repo(100, 'New-Project', { topics: ['portfolio'] })]),
      },
    );
    expect(result.profile.positions).toEqual(profile.positions);
    expect(result.profile.projects.find((p) => p.id === 'new-project')).toMatchObject({
      category: 'featured',
      source: 'github',
    });
    expect(result.successes).toBe(1);
  });

  it('quarantines unsafe imported content without discarding other items or sources', async () => {
    const profile = loadProfile();
    const data = extractLinkedIn(page(visibleExperience));
    data.experiences[1]!.title = 'Quality Engineering Lead';
    const result = await runSync(
      { profile, state: emptyState(), github: { generatedAt: null, repos: {} } },
      { linkedin: async () => data, github: emptyGitHub },
    );
    expect(result.profile.positions).toEqual(profile.positions);
    expect(result.profile.certifications.some((c) => c.name === 'New Certification')).toBe(true);
    expect(result.state.quarantine).toHaveLength(1);
    expect(result.report.join('\n')).toContain('LinkedIn quarantined');
    expect(result.successes).toBe(2);
  });

  it('updates GitHub projects only when their source changes', async () => {
    const profile = loadProfile();
    const initial = repo(1, 'TuneApp');
    const first = await runSync(
      { profile, state: emptyState(), github: { generatedAt: null, repos: {} } },
      {
        linkedin: async () => {
          throw new Error('offline');
        },
        github: async () => snapshot([initial], { 1: 'tuneapp' }),
      },
    );
    expect(first.profile.projects.find((p) => p.id === 'tuneapp')?.description).toEqual(
      profile.projects.find((p) => p.id === 'tuneapp')?.description,
    );

    const updated = repo(1, 'TuneApp', {
      description: 'Updated description',
      homepage: 'https://example.com/',
    });
    const second = await runSync(
      { profile: first.profile, state: first.state, github: first.github },
      {
        linkedin: async () => {
          throw new Error('offline');
        },
        github: async () => snapshot([updated], { 1: 'tuneapp' }),
      },
    );
    expect(second.profile.projects.find((p) => p.id === 'tuneapp')).toMatchObject({
      description: { en: 'Updated description' },
      liveUrl: 'https://example.com/',
    });
    expect(second.profile.projects.filter((p) => p.category === 'academic')).toEqual(
      profile.projects.filter((p) => p.category === 'academic'),
    );
  });
});

describe('GitHub discovery', () => {
  it('selects existing and tagged public repositories and follows renames', async () => {
    const profile = loadProfile();
    profile.projects = profile.projects.filter((p) => p.id === 'ultron' || p.category === 'academic');
    profile.projects.find((p) => p.id === 'ultron')!.repo = 'thiagopivatto/automato';

    const renamed = repo(10, 'Ultron');
    const tagged = repo(11, 'Tagged', { topics: ['portfolio'] });
    const list = [
      renamed,
      tagged,
      repo(12, 'Untagged'),
      repo(13, 'Fork', { topics: ['portfolio'], fork: true }),
      repo(14, 'Private', { topics: ['portfolio'], private: true }),
    ];
    const mock = (async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes('/users/')) return new Response(JSON.stringify(list));
      if (url.endsWith('/repos/thiagopivatto/automato')) return new Response(JSON.stringify(renamed));
      if (url.endsWith('/languages')) return new Response(JSON.stringify({ TypeScript: 10 }));
      if (url.endsWith('/readme')) return new Response('Readme');
      if (url.includes('/actions/runs')) return new Response(JSON.stringify({ workflow_runs: [] }));
      return new Response('{}', { status: 404 });
    }) as typeof fetch;

    const result = await fetchGitHubSnapshot(profile, { fetch: mock });
    expect(result.projects.map((p) => p.data.repo.full_name)).toEqual([
      'thiagopivatto/Ultron',
      'thiagopivatto/Tagged',
    ]);
    expect(result.projects[0]?.existingId).toBe('ultron');
  });
});
