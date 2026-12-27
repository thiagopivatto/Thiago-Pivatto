import { afterEach, describe, expect, it, vi } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateRawSync, gzipSync } from 'node:zlib';
import { ProfileSchema } from '../../src/lib/profile.schema';
import { runProfileGuards } from '../../src/lib/guard';
import { emptyState } from '../../scripts/sync/common';
import {
  decodeExportSecret,
  emptyLinkedIn,
  loadConfiguredExport,
  loadLocalExport,
  parseExportFiles,
} from '../../scripts/sync/linkedin-export';
import { extractLinkedIn } from '../../scripts/sync/linkedin';
import { loadLinkedInSources } from '../../scripts/sync/linkedin-source';
import { fetchGitHubSnapshot, type GitHubRepo, type GitHubSnapshot } from '../../scripts/sync/github';
import { runSync } from '../../scripts/sync-profile';
import { runLinkedInImport } from '../../scripts/linkedin-import';
import { extractPdfLines, parseLinkedInPdfLines } from '../../scripts/linkedin-pdf-import';
import { translateChanges } from '../../scripts/sync/translate';
import { automaticChanges, classifyPublication, type PublicationFiles } from '../../scripts/sync/publication';
import { alertBody } from '../../scripts/sync/alerts';
import { parseImportArgs } from '../../scripts/sync/manual-import';

const loadProfile = () =>
  ProfileSchema.parse(JSON.parse(readFileSync(join(process.cwd(), 'content/profile.json'), 'utf8')));
const emptyGitHub = async (): Promise<GitHubSnapshot> => ({ projects: [], warnings: [] });
const input = () => ({ profile: loadProfile(), state: emptyState(), github: { generatedAt: null, repos: {} } });

const files: Record<string, string> = {
  'Positions.csv':
    'Company Name,Title,Description,Location,Started On,Finished On\n' +
    'Export Company,QA Tester,"• Reviewed automated tests.\n• Maintained test plans.",Remote,Jan 2024,\n',
  'Education.csv':
    'School Name,Start Date,End Date,Notes,Degree Name,Activities\n' +
    'Export University,2010,2012,,Computer Science,\n',
  'Certifications.csv':
    'Name,Url,Authority,Started On,Finished On,License Number\n' +
    'Export Certificate,,Export Institute,Mar 2023,,\n',
  'Languages.csv': 'Name,Proficiency\nFrench,Limited working proficiency\n',
  'Skills.csv': 'Name\nCypress\nUnknown Talent\n',
  'Courses.csv': 'Name,Number\nExport Course,\n',
  'Recommendations_Received.csv':
    'First Name,Last Name,Company,Job Title,Text,Creation Date,Status\n' +
    'Ana Silva,Example,Manager,Excellent collaboration.,2024-01-01,VISIBLE\n'.replace(
      'Ana Silva,Example',
      'Ana,Silva,Example',
    ),
};

function zip(entries: Record<string, string>): Buffer {
  const locals: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const [name, value] of Object.entries(entries)) {
    const filename = Buffer.from(name);
    const raw = Buffer.from(value);
    const compressed = deflateRawSync(raw);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(filename.length, 26);
    locals.push(local, filename, compressed);

    const header = Buffer.alloc(46);
    header.writeUInt32LE(0x02014b50, 0);
    header.writeUInt16LE(20, 4);
    header.writeUInt16LE(20, 6);
    header.writeUInt16LE(8, 10);
    header.writeUInt32LE(compressed.length, 20);
    header.writeUInt32LE(raw.length, 24);
    header.writeUInt16LE(filename.length, 28);
    header.writeUInt32LE(offset, 42);
    central.push(header, filename);
    offset += local.length + filename.length + compressed.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(entries).length, 8);
  end.writeUInt16LE(Object.keys(entries).length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

function pdf(lines: string[]): Buffer {
  const escape = (s: string) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const stream =
    'BT /F1 12 Tf 50 780 Td 16 TL\n' +
    lines.map((line) => `(${escape(line)}) Tj T*`).join('\n') +
    '\nET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
  ];
  let output = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(output));
    output += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = Buffer.byteLength(output);
  output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) output += `${String(offset).padStart(10, '0')} 00000 n \n`;
  output += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(output);
}

const temps: string[] = [];
function temp() {
  const dir = mkdtempSync(join(tmpdir(), 'portfolio-import-'));
  temps.push(dir);
  return dir;
}
afterEach(() => {
  for (const dir of temps.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function repo(id: number, name: string, extra: Partial<GitHubRepo> = {}): GitHubRepo {
  return {
    id,
    name,
    full_name: `thiagopivatto/${name}`,
    html_url: `https://github.com/thiagopivatto/${name}`,
    description: `Description of ${name}`,
    homepage: null,
    language: 'TypeScript',
    topics: ['portfolio'],
    private: false,
    fork: false,
    owner: { login: 'thiagopivatto' },
    ...extra,
  };
}

function githubSnapshot(repositories: GitHubRepo[], existing: Record<number, string> = {}): GitHubSnapshot {
  return {
    warnings: [],
    projects: repositories.map((r) => ({
      existingId: existing[r.id],
      data: {
        repo: r,
        languages: ['TypeScript'],
        readme: '',
        meta: { status: 'passing', updatedAt: null, stars: 0, language: 'TypeScript' },
      },
    })),
  };
}

describe('official LinkedIn exports', () => {
  it('reads ZIP, encoded secrets, and private remote exports', async () => {
    const archive = zip({ ...files, 'Messages.csv': 'private messages' });
    const parsed = parseExportFiles(decodeExportSecret(archive.toString('base64')));
    expect(parsed.experiences[0]).toMatchObject({
      company: 'Export Company',
      title: 'QA Tester',
      start: '2024-01',
      end: null,
    });
    expect(parsed.testimonials?.[0]).toMatchObject({ author: 'Ana Silva', text: 'Excellent collaboration.' });

    const compact = gzipSync(JSON.stringify({ files })).toString('base64');
    expect(parseExportFiles(decodeExportSecret(compact)).skills).toEqual(['Cypress', 'Unknown Talent']);

    let authorization = '';
    const remote = await loadConfiguredExport(
      { LINKEDIN_EXPORT_URL: 'https://api.github.com/repos/me/private/contents/export.zip', LINKEDIN_EXPORT_TOKEN: 'test-token' },
      temp(),
      (async (_url: unknown, init?: RequestInit) => {
        authorization = new Headers(init?.headers).get('authorization') || '';
        return new Response(new Uint8Array(archive));
      }) as typeof fetch,
    );
    expect(authorization).toBe('Bearer test-token');
    expect(remote?.education[0]?.school).toBe('Export University');
  });

  it('uses an export when the public LinkedIn profile is blocked', async () => {
    const exported = parseExportFiles(new Map(Object.entries(files)));
    const data = await loadLinkedInSources('https://www.linkedin.com/in/example', 'Thiago Pivatto', {
      loadExport: async () => exported,
      loadPublic: async () => {
        throw new Error('blocked');
      },
    });
    expect(data.experiences).toHaveLength(1);
    expect(data.sourceHealth?.linkedin).toBeNull();

    const result = await runSync(input(), { linkedin: async () => data, github: emptyGitHub });
    expect(result.profile.positions.find((p) => p.title === 'QA Tester')).toMatchObject({
      source: 'linkedin-export',
      end: null,
    });
    expect(result.profile.education.some((e) => e.school === 'Export University')).toBe(true);
    expect(result.profile.certifications.some((c) => c.name === 'Export Certificate')).toBe(true);
    expect(result.profile.certifications.some((c) => c.name === 'Export Course')).toBe(true);
    expect(result.profile.languages.some((l) => l.name.en === 'French')).toBe(true);
    expect(result.profile.skills.find((s) => s.name === 'Cypress')).toMatchObject({
      group: 'automation',
      level: 'personal',
    });
    expect(result.state.pendingSkills).toEqual(['Unknown Talent']);
    expect(result.profile.testimonials?.some((t) => t.author === 'Ana Silva')).toBe(true);
    expect(result.profile.basics).toEqual(loadProfile().basics);
  });

  it('keeps public data when a configured export fails', async () => {
    const publicData = emptyLinkedIn();
    publicData.experiences.push({ company: 'Public Company', title: 'Tester', start: '2024-01', end: null });
    const data = await loadLinkedInSources('', '', {
      loadExport: async () => {
        throw new Error('unavailable');
      },
      loadPublic: async () => publicData,
    });
    expect(data.experiences).toHaveLength(1);
    expect(data.sourceHealth?.['linkedin-export']).toBe('unavailable');
  });

  it('defaults manual imports to dry run and saves only with --write', () => {
    const root = temp();
    mkdirSync(join(root, 'content'), { recursive: true });
    mkdirSync(join(root, 'linkedin-export'));
    const original = readFileSync(join(process.cwd(), 'content/profile.json'), 'utf8');
    writeFileSync(join(root, 'content/profile.json'), original);
    writeFileSync(join(root, 'linkedin-export/export.zip'), zip(files));
    expect(loadLocalExport(join(root, 'linkedin-export')).has('Positions.csv')).toBe(true);

    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    try {
      runLinkedInImport([], root);
      expect(readFileSync(join(root, 'content/profile.json'), 'utf8')).toBe(original);
      expect(existsSync(join(root, 'content/generated/profile-sync.json'))).toBe(false);
      runLinkedInImport(['--write'], root);
    } finally {
      log.mockRestore();
    }
    const saved = ProfileSchema.parse(JSON.parse(readFileSync(join(root, 'content/profile.json'), 'utf8')));
    expect(saved.positions.some((p) => p.title === 'QA Tester')).toBe(true);
    expect(existsSync(join(root, 'content/generated/profile-sync.json'))).toBe(true);
    expect(() => parseImportArgs(['--write', '--dry-run'])).toThrow();
  });

  it('extracts and parses a LinkedIn PDF', async () => {
    const lines = await extractPdfLines(
      new Uint8Array(
        pdf([
          'Top Skills',
          'Selenium',
          'Cypress',
          'Languages',
          'English (Full Professional)',
          'Experience',
          'Export Company',
          'QA Tester',
          'January 2024 - Present (2 years)',
          'Remote',
          'Reviewed automated tests.',
          'Education',
          'Export University',
          "Bachelor's degree, Computer Science · (2016 - 2020)".replace('·', '-'),
        ]),
      ),
    );
    // Use the separator emitted by LinkedIn for the education entry.
    const normalized = lines.map((line) => line.replace("Computer Science - (2016", "Computer Science · (2016"));
    const data = parseLinkedInPdfLines(normalized);
    expect(data.experiences[0]).toMatchObject({
      company: 'Export Company',
      title: 'QA Tester',
      start: '2024-01',
      end: null,
      location: 'Remote',
      description: 'Reviewed automated tests.',
    });
    expect(data.education[0]).toMatchObject({
      school: 'Export University',
      degree: "Bachelor’s degree, Computer Science",
      start: '2016',
      end: '2020',
    });
    expect(data.skills).toEqual(['Selenium', 'Cypress']);
    expect(data.languages).toEqual([{ name: 'English', level: 'Full Professional' }]);
  });
});

describe('recommendations', () => {
  const html = `<html><head><script type="application/ld+json">${JSON.stringify({
    '@type': 'Person',
    name: 'Thiago Pivatto',
  })}</script></head><body>
  <section data-section="recommendations"><h2>Recommendations received</h2><ul>
  <li><div class="endorsement-card"><a href="https://br.linkedin.com/in/jaydll?trk=public_profile_recommendations">
  <h3 class="base-main-card__title">James Liddell</h3>
  <p class="endorsement-card__content">“I had the pleasure of working with Thiago at Sopra Banking Software.”</p>
  </a></div></li>
  <li><div class="endorsement-card"><a href="https://br.linkedin.com/in/paulo-henrique-c-f?trk=public_profile_recommendations">
  <h3 class="base-main-card__title">Paulo Ferreira</h3>
  <p class="endorsement-card__content">“Tive o prazer de estudar ao lado do Thiago.”</p>
  </a></div></li>
  </ul></section></body></html>`;

  it('extracts and merges public recommendations idempotently', async () => {
    const data = extractLinkedIn(html);
    expect(data.testimonials).toHaveLength(2);
    const initial = input();
    delete initial.profile.testimonials;
    const first = await runSync(initial, { linkedin: async () => data, github: emptyGitHub });
    expect(first.profile.testimonials).toEqual([
      {
        id: 'recommendation-james-liddell',
        author: 'James Liddell',
        text: { en: 'I had the pleasure of working with Thiago at Sopra Banking Software.' },
        url: 'https://br.linkedin.com/in/jaydll',
        source: 'linkedin-public',
      },
      {
        id: 'recommendation-paulo-ferreira',
        author: 'Paulo Ferreira',
        text: { en: 'Tive o prazer de estudar ao lado do Thiago.' },
        url: 'https://br.linkedin.com/in/paulo-henrique-c-f',
        source: 'linkedin-public',
      },
    ]);
    expect(runProfileGuards(first.profile)).toEqual([]);
    const second = await runSync(
      { profile: first.profile, state: first.state, github: first.github },
      { linkedin: async () => data, github: emptyGitHub },
    );
    expect(second.profile).toEqual(first.profile);

    const saved = 'C:/Users/User/AppData/Local/Temp/linkedin-now.html';
    if (existsSync(saved)) {
      const actual = extractLinkedIn(readFileSync(saved, 'utf8'));
      expect(actual.testimonials?.map((t) => t.author)).toEqual(['James Liddell', 'Paulo Ferreira']);
      const result = await runSync(input(), { linkedin: async () => actual, github: emptyGitHub });
      expect(result.profile.testimonials).toHaveLength(2);
      expect(runProfileGuards(result.profile)).toEqual([]);
    }
  });
});

describe('quarantine, locks, and missing items', () => {
  it('retains quarantined items and retries them later', async () => {
    const initial = input();
    const data = emptyLinkedIn();
    data.experiences = [
      { company: 'Bad Company', title: 'Tester', start: '2025-05', end: '2024-01' },
      { company: 'Good Company', title: 'Tester', start: '2024-01', end: null },
    ];
    const first = await runSync(initial, { linkedin: async () => data, github: emptyGitHub });
    expect(first.profile.positions.some((p) => p.title === 'Tester' && p.employerId === 'good-company')).toBe(true);
    expect(first.profile.orgs.some((o) => o.id === 'bad-company')).toBe(false);
    expect(first.state.quarantine).toHaveLength(1);

    const corrected = cloneData(first.state);
    (corrected.quarantine![0]!.item as { end: string }).end = '2025-06';
    const second = await runSync(
      { profile: first.profile, state: corrected, github: first.github },
      { linkedin: async () => emptyLinkedIn(), github: emptyGitHub },
    );
    expect(second.state.quarantine).toBeUndefined();
    expect(second.profile.positions.some((p) => p.employerId === 'bad-company')).toBe(true);
  });

  it('quarantines invalid GitHub projects independently', async () => {
    const bad = repo(1, 'Bad', { html_url: 'not a url' });
    const good = repo(2, 'Good');
    const result = await runSync(input(), {
      linkedin: async () => emptyLinkedIn(),
      github: async () => githubSnapshot([bad, good]),
    });
    expect(result.profile.projects.some((p) => p.name === 'Good')).toBe(true);
    expect(result.profile.projects.some((p) => p.name === 'Bad')).toBe(false);
    expect(result.state.quarantine?.[0]).toMatchObject({ source: 'github', section: 'projects' });
    expect(result.state.github['1']).toBeUndefined();

    const fixed = repo(1, 'Bad');
    const retry = await runSync(
      { profile: result.profile, state: result.state, github: result.github },
      { linkedin: async () => emptyLinkedIn(), github: async () => githubSnapshot([fixed]) },
    );
    expect(retry.state.quarantine).toBeUndefined();
    expect(retry.profile.projects.some((p) => p.name === 'Bad')).toBe(true);
  });

  it('preserves locked LinkedIn and GitHub fields', async () => {
    const initial = input();
    const data = emptyLinkedIn();
    data.experiences = [{ company: 'Persistent Systems', title: 'Senior QA Engineer', start: '2025-04', end: '2026-12' }];
    data.languages = [{ name: 'English', level: 'Fluent' }];
    const first = await runSync(initial, {
      linkedin: async () => data,
      github: async () => githubSnapshot([repo(1, 'TuneApp')], { 1: 'tuneapp' }),
    });
    first.profile.positions.find((p) => p.id === 'ascensus-2025')!.lockedFields = ['title'];
    first.profile.projects.find((p) => p.id === 'tuneapp')!.lockedFields = ['description'];
    first.profile.languages.find((l) => l.name.en === 'English')!.lockedFields = ['level'];

    const changed = cloneData(data);
    changed.experiences[0]!.title = 'Principal QA Engineer';
    changed.experiences[0]!.end = '2026-11';
    changed.languages[0]!.level = 'Native';
    const second = await runSync(
      { profile: first.profile, state: first.state, github: first.github, overwriteExisting: true },
      {
        linkedin: async () => changed,
        github: async () =>
          githubSnapshot([repo(1, 'TuneApp', { description: 'Changed description', homepage: 'https://example.com/' })], {
            1: 'tuneapp',
          }),
      },
    );
    expect(second.profile.positions.find((p) => p.id === 'ascensus-2025')).toMatchObject({
      title: 'Senior QA Engineer',
      end: '2026-11',
    });
    expect(second.profile.projects.find((p) => p.id === 'tuneapp')?.description).toEqual(
      initial.profile.projects.find((p) => p.id === 'tuneapp')?.description,
    );
    expect(second.profile.projects.find((p) => p.id === 'tuneapp')?.liveUrl).toBe('https://example.com/');
    expect(second.profile.languages.find((l) => l.name.en === 'English')?.level).toBe('Fluent');
  });

  it('marks missing LinkedIn items without deleting them and clears flags when restored', async () => {
    const initial = input();
    const data = parseExportFiles(
      new Map([['Languages.csv', 'Name,Proficiency\nEnglish,Fluent\nPortuguese,Native\n']]),
    );
    const first = await runSync(initial, { linkedin: async () => data, github: emptyGitHub });
    expect(first.profile.languages).toHaveLength(initial.profile.languages.length);
    expect(first.profile.languages.find((l) => l.name.en === 'Spanish')).toMatchObject({
      archived: true,
      pendingReview: true,
    });
    expect(first.report.join('\n')).toContain('missing from export');

    data.languages.push({ name: 'Spanish', level: 'B1' });
    const second = await runSync(
      { profile: first.profile, state: first.state, github: first.github },
      { linkedin: async () => data, github: emptyGitHub },
    );
    expect(second.profile.languages.find((l) => l.name.en === 'Spanish')?.archived).toBeUndefined();
  });

  it('hides private repositories even when the project is locked', async () => {
    const initial = input();
    initial.profile.projects = initial.profile.projects.filter((p) => p.id === 'tuneapp' || p.id === 'ultron');
    initial.profile.projects[0]!.lockedFields = ['*'];
    const mock = (async (url: string | URL | Request) => {
      const value = String(url);
      if (value.includes('/users/')) return Response.json([]);
      if (value.endsWith('/repos/thiagopivatto/TuneApp')) return Response.json(repo(1, 'TuneApp', { private: true }));
      return new Response('{}', { status: 404 });
    }) as typeof fetch;
    const snapshot = await fetchGitHubSnapshot(initial.profile, { fetch: mock });
    const result = await runSync(initial, {
      linkedin: async () => emptyLinkedIn(),
      github: async () => snapshot,
    });
    expect(result.profile.projects).toHaveLength(2);
    expect(result.profile.projects[0]).toMatchObject({ hidden: true, archived: true, archiveReason: 'private' });
    expect(result.profile.projects[1]).toMatchObject({ hidden: true, archived: true, archiveReason: 'unavailable' });
    expect(
      classifyPublication(
        { profile: initial.profile, github: initial.github, state: initial.state },
        { profile: result.profile, github: result.github, state: result.state },
      ),
    ).toBe('auto');
    const automatic = automaticChanges(
      { profile: initial.profile, github: initial.github, state: initial.state },
      { profile: result.profile, github: result.github, state: result.state },
    );
    expect(automatic.profile.projects.every((p) => p.hidden)).toBe(true);

    const restored = await runSync(
      { profile: result.profile, state: result.state, github: result.github },
      {
        linkedin: async () => emptyLinkedIn(),
        github: async () => githubSnapshot([repo(1, 'TuneApp')], { 1: 'tuneapp' }),
      },
    );
    // A fully locked project keeps its editorial state; unlock to restore visibility.
    expect(restored.profile.projects[0]?.hidden).toBe(true);
    result.profile.projects[0]!.lockedFields = [];
    const unlocked = await runSync(
      { profile: result.profile, state: result.state, github: result.github },
      {
        linkedin: async () => emptyLinkedIn(),
        github: async () => githubSnapshot([repo(1, 'TuneApp')], { 1: 'tuneapp' }),
      },
    );
    expect(unlocked.profile.projects[0]?.hidden).toBeUndefined();
  });
});

function cloneData<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

describe('GitHub retries and concurrency', () => {
  it('retries transient errors and rate limits with backoff', async () => {
    const profile = loadProfile();
    profile.projects = [];
    const delays: number[] = [];
    let calls = 0;
    const mock = (async () => {
      calls++;
      if (calls === 1) return new Response('', { status: 503 });
      if (calls === 2) return new Response('', { status: 429, headers: { 'retry-after': '3' } });
      if (calls === 3) return new Response('secondary rate limit', { status: 403 });
      return Response.json([]);
    }) as typeof fetch;
    await fetchGitHubSnapshot(profile, {
      fetch: mock,
      retry: { sleep: async (ms) => void delays.push(ms) },
    });
    expect(calls).toBe(4);
    expect(delays).toEqual([1000, 3000, 60000]);
  });

  it('does not retry permanent errors and stops after the retry limit', async () => {
    const profile = loadProfile();
    profile.projects = [];
    let calls = 0;
    const permanent = (async () => {
      calls++;
      return new Response('forbidden', { status: 403 });
    }) as typeof fetch;
    await expect(fetchGitHubSnapshot(profile, { fetch: permanent })).rejects.toThrow('403');
    expect(calls).toBe(1);

    calls = 0;
    const transient = (async () => {
      calls++;
      throw new Error('network');
    }) as typeof fetch;
    await expect(
      fetchGitHubSnapshot(profile, { fetch: transient, retry: { retries: 2, sleep: async () => undefined } }),
    ).rejects.toThrow('network');
    expect(calls).toBe(3);
  });

  it('limits concurrent repository requests', async () => {
    const profile = loadProfile();
    profile.projects = [];
    let active = 0;
    let maximum = 0;
    const list = Array.from({ length: 8 }, (_, i) => repo(i + 1, `Repo-${i + 1}`));
    const mock = (async (url: string | URL | Request) => {
      const value = String(url);
      if (value.includes('/users/')) return Response.json(list);
      active++;
      maximum = Math.max(maximum, active);
      await new Promise((resolve) => setTimeout(resolve, 2));
      active--;
      if (value.endsWith('/languages')) return Response.json({ TypeScript: 1 });
      if (value.endsWith('/readme')) return new Response('Readme');
      return Response.json({ workflow_runs: [] });
    }) as typeof fetch;
    const result = await fetchGitHubSnapshot(profile, { fetch: mock, concurrency: 3 });
    expect(result.projects).toHaveLength(8);
    expect(maximum).toBe(3);
    expect(result.projects.map((p) => p.data.repo.id)).toEqual(list.map((r) => r.id));
  });
});

describe('publication, translation, and alerts', () => {
  it('publishes metadata automatically and sends content changes to review', () => {
    const initial = input();
    const base = { profile: initial.profile, github: initial.github, state: initial.state };
    const metadata: PublicationFiles = cloneData(base);
    metadata.github = {
      generatedAt: '2026-12-26T00:00:00.000Z',
      repos: {
        'thiagopivatto/TuneApp': { status: 'passing', updatedAt: null, stars: 0, language: 'TypeScript' },
      },
    };
    expect(classifyPublication(base, base)).toBe('none');
    expect(classifyPublication(base, metadata)).toBe('auto');

    const content = cloneData(metadata);
    content.profile.projects[0]!.name = 'Changed project';
    content.profile.meta.syncedAt = '2026-12-26T00:00:00.000Z';
    expect(classifyPublication(base, content)).toBe('review');
    const automatic = automaticChanges(base, content);
    expect(automatic.profile.projects[0]!.name).toBe(base.profile.projects[0]!.name);
    expect(automatic.github).toEqual(metadata.github);
  });

  it('falls back to configured translation providers and respects locks', async () => {
    const before = loadProfile();
    const profile = cloneData(before);
    profile.projects[0]!.description = { en: 'New description' };
    profile.projects[1]!.description = { en: 'Locked description' };
    profile.projects[1]!.lockedFields = ['description'];
    const calls: string[] = [];
    const mock = (async (url: string | URL | Request, init?: RequestInit) => {
      calls.push(String(url));
      if (String(url).includes('deepl')) return new Response('', { status: 503 });
      const body = JSON.parse(String(init?.body)) as { target: string };
      return Response.json({ data: { translations: [{ translatedText: `translated-${body.target}`, detectedSourceLanguage: 'en' }] } });
    }) as typeof fetch;
    const state = emptyState();
    await translateChanges(profile, before, state, [], {
      apiKey: 'test',
      config: { googleKey: 'test-google' },
      fetch: mock,
    });
    expect(profile.projects[0]!.description).toEqual({
      en: 'New description',
      'pt-br': 'translated-pt-BR',
      es: 'translated-es',
    });
    expect(profile.projects[1]!.description).toEqual({ en: 'Locked description' });
    expect(calls.filter((c) => c.includes('deepl'))).toHaveLength(1);
  });

  it('supports LibreTranslate', async () => {
    const before = loadProfile();
    const profile = cloneData(before);
    profile.education[0]!.degree = { en: 'New degree' };
    const mock = (async (_url: unknown, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { target: string };
      return Response.json({ translatedText: body.target, detectedLanguage: { language: 'en' } });
    }) as typeof fetch;
    await translateChanges(profile, before, emptyState(), [], {
      config: { libreUrl: 'https://translate.example.com' },
      fetch: mock,
    });
    expect(profile.education[0]!.degree).toEqual({ en: 'New degree', 'pt-br': 'pt-BR', es: 'es' });
  });

  it('alerts after failures on distinct days and resets after recovery', async () => {
    let state = emptyState();
    const initial = input();
    const fail = async (day: string) => {
      const result = await runSync(
        { ...initial, state, now: new Date(`${day}T09:00:00.000Z`) },
        {
          linkedin: async () => {
            throw new Error('blocked');
          },
          github: emptyGitHub,
        },
      );
      state = result.state;
    };
    await fail('2026-12-23');
    await fail('2026-12-23');
    await fail('2026-12-24');
    expect(alertBody(state)).toBeNull();
    await fail('2026-12-25');
    expect(alertBody(state)).toContain('linkedin');

    const recovered = await runSync(
      { ...initial, state, now: new Date('2026-12-26T09:00:00.000Z') },
      { linkedin: async () => emptyLinkedIn(), github: emptyGitHub },
    );
    expect(alertBody(recovered.state)).toBeNull();
  });
});

describe('synchronization workflow', () => {
  it('publishes independently of LinkedIn visibility while retaining the publication gate', () => {
    const workflow = readFileSync(join(process.cwd(), '.github/workflows/sync-profile.yml'), 'utf8');
    expect(workflow).toContain('vars.PROFILE_SYNC_PUBLISH');
    expect(workflow).not.toContain('EXPERIENCES_VISIBLE');
    expect(workflow).toContain('pull-requests: write');
    expect(workflow).toContain('scripts/sync/publish.ts');
  });
});
