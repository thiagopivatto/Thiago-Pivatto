import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { gunzipSync, inflateRawSync } from 'node:zlib';
import { parse } from 'papaparse';
import { errorMessage, httpUrl, normalize, type LinkedInSection } from './common';
import {
  employmentType,
  isMasked,
  parseDate,
  type LinkedInData,
} from './linkedin';

export const EXPORT_FILES = [
  'Positions.csv',
  'Education.csv',
  'Certifications.csv',
  'Languages.csv',
  'Skills.csv',
  'Courses.csv',
  'Recommendations_Received.csv',
  'Profile.csv',
] as const;

const MAX_BYTES = 50 * 1024 * 1024;
type Files = Map<string, string>;

export function emptyLinkedIn(): LinkedInData {
  return {
    experiences: [],
    education: [],
    certifications: [],
    languages: [],
    skills: [],
    hiddenExperiences: 0,
    warnings: [],
  };
}

function canonical(name: string): string | undefined {
  const file = name.replace(/\\/g, '/').split('/').pop() || '';
  return EXPORT_FILES.find((known) => known.toLowerCase() === file.toLowerCase());
}

function decode(buffer: Buffer): string {
  if (buffer[0] === 0xff && buffer[1] === 0xfe) return buffer.subarray(2).toString('utf16le');
  return buffer.toString('utf8').replace(/^\uFEFF/, '');
}

function addFile(files: Files, name: string, content: string) {
  const key = canonical(name);
  if (!key) return;
  if (files.has(key) && files.get(key) !== content) {
    throw new Error(`LinkedIn export contains multiple different ${key} files.`);
  }
  files.set(key, content);
}

export function readZip(buffer: Buffer): Files {
  let end = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 22 - 65535); i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new Error('Invalid LinkedIn ZIP archive.');
  const count = buffer.readUInt16LE(end + 10);
  let offset = buffer.readUInt32LE(end + 16);
  const files: Files = new Map();
  let total = 0;

  for (let i = 0; i < count; i++) {
    if (offset + 46 > buffer.length || buffer.readUInt32LE(offset) !== 0x02014b50) {
      throw new Error('Invalid LinkedIn ZIP directory.');
    }
    const flags = buffer.readUInt16LE(offset + 8);
    const method = buffer.readUInt16LE(offset + 10);
    const compressed = buffer.readUInt32LE(offset + 20);
    const size = buffer.readUInt32LE(offset + 24);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const local = buffer.readUInt32LE(offset + 42);
    const name = buffer.subarray(offset + 46, offset + 46 + nameLength).toString('utf8');
    offset += 46 + nameLength + extraLength + commentLength;
    if (!canonical(name)) continue;
    if (flags & 1) throw new Error('Encrypted ZIP archives are not supported.');
    total += size;
    if (total > MAX_BYTES) throw new Error('LinkedIn export is too large.');
    if (local + 30 > buffer.length || buffer.readUInt32LE(local) !== 0x04034b50) {
      throw new Error('Invalid LinkedIn ZIP entry.');
    }
    const start = local + 30 + buffer.readUInt16LE(local + 26) + buffer.readUInt16LE(local + 28);
    if (start + compressed > buffer.length) throw new Error('Truncated LinkedIn ZIP entry.');
    const content = buffer.subarray(start, start + compressed);
    let output: Buffer;
    if (method === 0) output = content;
    else if (method === 8) output = inflateRawSync(content, { maxOutputLength: MAX_BYTES });
    else throw new Error(`Unsupported ZIP compression method ${method}.`);
    addFile(files, name, decode(output));
  }
  return files;
}

function readDirectory(path: string, files: Files, depth = 0) {
  if (depth > 4) return;
  for (const entry of readdirSync(path, { withFileTypes: true })) {
    const full = join(path, entry.name);
    if (entry.isDirectory()) readDirectory(full, files, depth + 1);
    else if (entry.isFile()) {
      if (canonical(entry.name)) {
        if (statSync(full).size > MAX_BYTES) throw new Error('LinkedIn export is too large.');
        addFile(files, entry.name, decode(readFileSync(full)));
      } else if (/\.zip$/i.test(entry.name)) {
        for (const [name, content] of Array.from(readZip(readFileSync(full)))) addFile(files, name, content);
      }
    }
  }
}

export function readExportFiles(buffer: Buffer, filename = ''): Files {
  if (buffer.length > MAX_BYTES) throw new Error('LinkedIn export is too large.');
  if (buffer.length >= 4 && buffer.readUInt32LE(0) === 0x04034b50) return readZip(buffer);
  if (buffer.length >= 2 && buffer[0] === 0x1f && buffer[1] === 0x8b) {
    return readExportFiles(gunzipSync(buffer, { maxOutputLength: MAX_BYTES }), filename);
  }
  const content = decode(buffer);
  const trimmed = content.trim();
  const files: Files = new Map();
  if (trimmed.startsWith('{')) {
    let value: Record<string, unknown>;
    try {
      value = JSON.parse(trimmed) as Record<string, unknown>;
    } catch {
      throw new Error('LinkedIn export contains invalid JSON.');
    }
    const entries = value.files && typeof value.files === 'object' ? (value.files as Record<string, unknown>) : value;
    for (const [name, csv] of Object.entries(entries)) {
      if (canonical(name)) {
        if (typeof csv !== 'string') throw new Error(`LinkedIn export ${name} must contain CSV text.`);
        addFile(files, name, csv);
      }
    }
    return files;
  }
  if (filename && canonical(filename)) {
    addFile(files, filename, content);
    return files;
  }
  // A single CSV supplied through a secret can be identified by its headers.
  const header = content.split(/\r?\n/)[0] || '';
  if (/Company Name/i.test(header) && /Title/i.test(header)) addFile(files, 'Positions.csv', content);
  else throw new Error('Unsupported LinkedIn export format. Use a ZIP, CSV folder, or prepared JSON export.');
  return files;
}

function exportDate(raw: string | undefined): string | undefined {
  if (!raw?.trim()) return undefined;
  const value = raw.trim();
  const parsed = parseDate(value);
  if (parsed) return parsed;
  const numeric = value.match(/^(\d{1,2})[/.](\d{4})$/);
  if (numeric) {
    const month = Number(numeric[1]);
    if (month >= 1 && month <= 12) return `${numeric[2]}-${String(month).padStart(2, '0')}`;
  }
  const full = value.match(/^(\d{1,2})\s+([A-Za-zÀ-ÿ]+)\s+(\d{4})$/);
  if (full) return parseDate(`${full[2]} ${full[3]}`);
  return undefined;
}

export function parseExportFiles(files: Files): LinkedInData {
  const useful = Array.from(files.keys()).filter((name) => name !== 'Profile.csv');
  if (!useful.length) {
    throw new Error('No supported LinkedIn export files found (expected Positions.csv, Education.csv, Skills.csv, etc.).');
  }
  const data = emptyLinkedIn();
  data.source = 'linkedin-export';
  data.completeSections = [];

  const rows = (name: string, required: string[][]): Record<string, string>[] => {
    const content = files.get(name);
    if (content === undefined) return [];
    const result = parse<Record<string, string>>(content.replace(/^\uFEFF/, ''), {
      header: true,
      delimiter: ',',
      skipEmptyLines: 'greedy',
      transformHeader: (header) => header.replace(/^\uFEFF/, '').trim(),
    });
    const fields = result.meta.fields || [];
    if (!fields.length && !content.trim()) return [];
    for (const alternatives of required) {
      if (!alternatives.some((field) => fields.includes(field))) {
        throw new Error(`LinkedIn ${name} is missing required column: ${alternatives.join(' or ')}.`);
      }
    }
    if (result.errors.some((e) => e.type === 'Quotes')) {
      throw new Error(`LinkedIn ${name} contains malformed CSV quoting.`);
    }
    for (const error of result.errors) {
      data.warnings.push(`LinkedIn ${name}: CSV warning on row ${(error.row ?? 0) + 1} (${error.code}).`);
    }
    return result.data;
  };
  const get = (row: Record<string, string>, ...names: string[]) => {
    for (const name of names) {
      const value = row[name];
      if (typeof value === 'string' && value.trim()) return value.trim();
    }
    return '';
  };
  const optional = (value: string) => value || undefined;
  const complete = (name: string, section: LinkedInSection) => {
    if (files.has(name) && !data.completeSections!.includes(section)) data.completeSections!.push(section);
  };

  for (const row of rows('Positions.csv', [
    ['Company Name', 'Company'],
    ['Title'],
    ['Started On', 'StartedOn'],
  ])) {
    const startRaw = get(row, 'Started On', 'StartedOn');
    const endRaw = get(row, 'Finished On', 'FinishedOn');
    const present = /^(present|current|atual|presente)$/i.test(endRaw);
    const end = !endRaw || present ? null : exportDate(endRaw) || endRaw;
    data.experiences.push({
      company: get(row, 'Company Name', 'Company'),
      title: get(row, 'Title'),
      start: exportDate(startRaw) || startRaw,
      end,
      location: optional(get(row, 'Location')),
      type: employmentType(get(row, 'Employment Type', 'EmploymentType')),
      description: optional(get(row, 'Description')),
    });
  }
  complete('Positions.csv', 'experiences');

  for (const row of rows('Education.csv', [['School Name', 'School']])) {
    const start = get(row, 'Start Date', 'Started On');
    const end = get(row, 'End Date', 'Finished On');
    const degree = get(row, 'Degree Name', 'Degree');
    data.education.push({
      school: get(row, 'School Name', 'School'),
      degree: optional(degree),
      start: exportDate(start) || optional(start),
      end: exportDate(end) || optional(end),
    });
  }
  complete('Education.csv', 'education');

  for (const row of rows('Certifications.csv', [['Name'], ['Authority', 'Issuer']])) {
    const date = exportDate(get(row, 'Started On', 'Issue Date', 'Finished On'));
    data.certifications.push({
      name: get(row, 'Name'),
      issuer: get(row, 'Authority', 'Issuer'),
      ...(date ? { year: Number(date.slice(0, 4)) } : {}),
    });
  }
  for (const row of rows('Courses.csv', [['Name', 'Course Name']])) {
    data.certifications.push({
      name: get(row, 'Name', 'Course Name'),
      issuer: get(row, 'Authority', 'Issuer') || 'LinkedIn',
      category: 'course',
    });
  }
  complete('Certifications.csv', 'certifications');
  if (files.has('Courses.csv')) data.includesCourses = true;

  for (const row of rows('Languages.csv', [['Name', 'Language']])) {
    data.languages.push({
      name: get(row, 'Name', 'Language'),
      level: optional(get(row, 'Proficiency', 'Level')),
    });
  }
  complete('Languages.csv', 'languages');

  for (const row of rows('Skills.csv', [['Name', 'Skill Name']])) {
    const name = get(row, 'Name', 'Skill Name');
    if (name && !data.skills.some((s) => normalize(s) === normalize(name))) data.skills.push(name);
  }
  complete('Skills.csv', 'skills');

  const recommendations = rows('Recommendations_Received.csv', [['First Name', 'Author'], ['Text']]);
  for (const row of recommendations) {
    const status = get(row, 'Status');
    if (status && /hidden|rejected|discarded|pending/i.test(status)) continue;
    const author = get(row, 'Author') || [get(row, 'First Name'), get(row, 'Last Name')].filter(Boolean).join(' ');
    const role = [get(row, 'Job Title'), get(row, 'Company')].filter(Boolean).join(', ');
    const url = httpUrl(get(row, 'Url', 'URL'));
    data.testimonials ||= [];
    data.testimonials.push({
      author,
      text: get(row, 'Text'),
      ...(role ? { role } : {}),
      ...(url ? { url } : {}),
    });
  }
  complete('Recommendations_Received.csv', 'testimonials');

  if (files.has('Profile.csv')) {
    data.warnings.push('Profile.csv present; headline, summary, and contact details remain manual.');
  }
  for (const section of data.completeSections) {
    data.sectionSources ||= {};
    data.sectionSources[section] = 'linkedin-export';
  }
  return data;
}

export function loadLocalExport(path: string): Files {
  const full = resolve(path);
  if (!existsSync(full)) throw new Error(`LinkedIn export not found: ${path}`);
  if (statSync(full).isDirectory()) {
    const files: Files = new Map();
    readDirectory(full, files);
    return files;
  }
  if (statSync(full).size > MAX_BYTES) throw new Error('LinkedIn export is too large.');
  return readExportFiles(readFileSync(full), basename(full));
}

export function decodeExportSecret(secret: string): Files {
  const value = secret.trim();
  if (value.startsWith('{')) return readExportFiles(Buffer.from(value, 'utf8'));
  const compact = value.replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(compact)) {
    return readExportFiles(Buffer.from(value, 'utf8'));
  }
  return readExportFiles(Buffer.from(compact, 'base64'));
}

async function limitedBuffer(response: Response): Promise<Buffer> {
  const length = Number(response.headers.get('content-length') || 0);
  if (length > MAX_BYTES) throw new Error('LinkedIn export is too large.');
  if (!response.body) return Buffer.alloc(0);
  const reader = response.body.getReader();
  const chunks: Buffer[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) throw new Error('LinkedIn export is too large.');
      chunks.push(Buffer.from(value));
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  return Buffer.concat(chunks);
}

export type ExportEnv = Record<string, string | undefined>;

export function configuredExport(env: ExportEnv, root = process.cwd()): boolean {
  return Boolean(
    env.LINKEDIN_EXPORT_DATA ||
      env.LINKEDIN_EXPORT_URL ||
      env.LINKEDIN_EXPORT_PATH ||
      existsSync(join(root, 'linkedin-export')),
  );
}

export async function loadConfiguredExport(
  env: ExportEnv = process.env,
  root = process.cwd(),
  request: typeof fetch = fetch,
): Promise<LinkedInData | undefined> {
  const configured = [
    env.LINKEDIN_EXPORT_DATA && 'LINKEDIN_EXPORT_DATA',
    env.LINKEDIN_EXPORT_URL && 'LINKEDIN_EXPORT_URL',
    env.LINKEDIN_EXPORT_PATH && 'LINKEDIN_EXPORT_PATH',
  ].filter(Boolean);
  if (configured.length > 1) {
    throw new Error(`Configure only one LinkedIn export source: ${configured.join(', ')}.`);
  }

  if (env.LINKEDIN_EXPORT_DATA) {
    try {
      return parseExportFiles(decodeExportSecret(env.LINKEDIN_EXPORT_DATA));
    } catch (error) {
      throw new Error(`Could not read LINKEDIN_EXPORT_DATA: ${errorMessage(error)}`);
    }
  }

  if (env.LINKEDIN_EXPORT_URL) {
    let url: URL;
    try {
      url = new URL(env.LINKEDIN_EXPORT_URL);
    } catch {
      throw new Error('LINKEDIN_EXPORT_URL is not a valid URL.');
    }
    if (url.protocol !== 'https:') throw new Error('LINKEDIN_EXPORT_URL must use HTTPS.');
    if (/(^|\.)linkedin\.com$/i.test(url.hostname)) {
      throw new Error('LINKEDIN_EXPORT_URL must point to a private storage location containing your downloaded export.');
    }
    const headers: Record<string, string> = {
      'User-Agent': 'thiagopivatto-portfolio',
      Accept: url.hostname === 'api.github.com' ? 'application/vnd.github.raw+json' : '*/*',
    };
    if (env.LINKEDIN_EXPORT_TOKEN) headers.Authorization = `Bearer ${env.LINKEDIN_EXPORT_TOKEN}`;

    let response: Response;
    try {
      response = await request(url.toString(), {
        headers,
        redirect: 'error',
        signal: AbortSignal.timeout(20000),
      });
    } catch {
      // URLs may contain signed credentials; do not include them in logs.
      throw new Error('Could not download the private LinkedIn export (network error or redirect).');
    }
    if (!response.ok) throw new Error(`Private LinkedIn export returned HTTP ${response.status}.`);
    const filename = decodeURIComponent(url.pathname.split('/').pop() || '');
    return parseExportFiles(readExportFiles(await limitedBuffer(response), filename));
  }

  if (env.LINKEDIN_EXPORT_PATH) {
    return parseExportFiles(loadLocalExport(resolve(root, env.LINKEDIN_EXPORT_PATH)));
  }
  const fallback = join(root, 'linkedin-export');
  if (existsSync(fallback)) return parseExportFiles(loadLocalExport(fallback));
  return undefined;
}

export const LINKEDIN_SECTIONS: LinkedInSection[] = [
  'experiences',
  'education',
  'certifications',
  'languages',
  'skills',
  'testimonials',
];

export function combineLinkedIn(exported: LinkedInData, publicData?: LinkedInData): LinkedInData {
  const result: LinkedInData = JSON.parse(JSON.stringify(exported)) as LinkedInData;
  result.warnings = [...exported.warnings];
  if (!publicData) return result;
  result.warnings.push(...publicData.warnings.filter((w) => {
    if (exported.completeSections?.includes('experiences')) {
      return !/experience/i.test(w);
    }
    return true;
  }));

  for (const section of LINKEDIN_SECTIONS) {
    if (exported.completeSections?.includes(section)) continue;
    const incoming = publicData[section];
    if (incoming?.length) {
      Object.assign(result, { [section]: JSON.parse(JSON.stringify(incoming)) });
      result.sectionSources ||= {};
      result.sectionSources[section] = 'linkedin-public';
    }
  }
  if (!exported.completeSections?.includes('experiences')) {
    result.hiddenExperiences = publicData.hiddenExperiences;
  }
  return result;
}

export function containsMasked(value: unknown): boolean {
  if (typeof value === 'string') return isMasked(value);
  if (Array.isArray(value)) return value.some(containsMasked);
  if (value && typeof value === 'object') return Object.values(value).some(containsMasked);
  return false;
}
