#!/usr/bin/env tsx
/**
 * Semi-automatic LinkedIn sync: drop a "Get a copy of your data" ZIP or folder
 * into linkedin-export/, then run `npm run sync:linkedin`.
 *
 * Merges into content/profile.json while preserving source:"manual" fields.
 * Never auto-promotes new skills to professional.
 */
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'papaparse';
import { ProfileSchema } from '../src/lib/profile.schema';
import { runProfileGuards } from '../src/lib/guard';

const ROOT = process.cwd();
const EXPORT_DIR = join(ROOT, 'linkedin-export');
const PROFILE_PATH = join(ROOT, 'content/profile.json');

type CsvRow = Record<string, string>;

function findExportRoot(): string {
  if (!existsSync(EXPORT_DIR)) {
    throw new Error('Place a LinkedIn export ZIP (extracted) in linkedin-export/');
  }
  const entries = readdirSync(EXPORT_DIR);
  for (const entry of entries) {
    const full = join(EXPORT_DIR, entry);
    if (statSync(full).isDirectory() && existsSync(join(full, 'Positions.csv'))) return full;
    if (entry === 'Positions.csv') return EXPORT_DIR;
  }
  // nested one level
  for (const entry of entries) {
    const full = join(EXPORT_DIR, entry);
    if (!statSync(full).isDirectory()) continue;
    const nested = readdirSync(full);
    for (const child of nested) {
      const childFull = join(full, child);
      if (statSync(childFull).isDirectory() && existsSync(join(childFull, 'Positions.csv'))) {
        return childFull;
      }
    }
  }
  throw new Error('Could not find Positions.csv inside linkedin-export/');
}

function readCsv(path: string): CsvRow[] {
  if (!existsSync(path)) return [];
  const text = readFileSync(path, 'utf8');
  const result = parse<CsvRow>(text, { header: true, skipEmptyLines: true });
  return result.data;
}

function toYearMonth(raw: string | undefined): string | null {
  if (!raw || !raw.trim()) return null;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function parseDescription(description: string) {
  const lines = description.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let clientName: string | undefined;
  const bullets: string[] = [];
  let stack: string[] = [];

  for (const line of lines) {
    const clientMatch = line.match(/^Client:\s*(.+)$/i);
    if (clientMatch) {
      clientName = clientMatch[1]!.trim();
      continue;
    }
    if (line.startsWith('•') || line.startsWith('-')) {
      bullets.push(line.replace(/^[•\-]\s*/, ''));
      continue;
    }
    const stackMatch = line.match(/^Stack:\s*(.+)$/i);
    if (stackMatch) {
      stack = stackMatch[1]!.split(/\s*·\s*|\s*,\s*/).map((s) => s.trim()).filter(Boolean);
    }
  }

  return { clientName, bullets, stack };
}

function kebab(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function main() {
  const exportRoot = findExportRoot();
  const current = ProfileSchema.parse(JSON.parse(readFileSync(PROFILE_PATH, 'utf8')));
  const positionsCsv = readCsv(join(exportRoot, 'Positions.csv'));
  const skillsCsv = readCsv(join(exportRoot, 'Skills.csv'));
  const profileCsv = readCsv(join(exportRoot, 'Profile.csv'));

  const report: string[] = [];
  const awaitingSkills: string[] = [];

  // Skills: add unknown as personal only
  for (const row of skillsCsv) {
    const name = (row.Name || row['Skill Name'] || '').trim();
    if (!name) continue;
    const exists = current.skills.some((s) => s.name.toLowerCase() === name.toLowerCase());
    if (!exists) {
      current.skills.push({ name, group: 'practices', level: 'personal' });
      awaitingSkills.push(name);
      report.push(`+ skill (personal, needs confirmation): ${name}`);
    }
  }

  // Positions: only attach unknown orgs; never overwrite manual positions wholesale
  for (const row of positionsCsv) {
    const company = (row['Company Name'] || '').trim();
    const title = (row.Title || '').trim();
    if (!company || !title) continue;
    const orgId = kebab(company);
    if (!current.orgs.some((o) => o.id === orgId)) {
      current.orgs.push({
        id: orgId,
        name: company,
        logoMono: true,
      });
      report.push(`+ org flagged for logo fetch: ${company} (${orgId})`);
    }

    const { clientName, bullets, stack } = parseDescription(row.Description || '');
    const start = toYearMonth(row['Started On'] || row.StartedOn);
    const end = toYearMonth(row['Finished On'] || row.FinishedOn);
    if (!start) continue;

    const id = `${orgId}-${start}`;
    const existing = current.positions.find((p) => p.id === id);
    if (existing?.source === 'manual') {
      report.push(`= preserved manual position: ${id}`);
      continue;
    }

    // Do not auto-create bullets with unapproved numbers — leave for human PR review
    report.push(`~ mapped export position (not auto-merged): ${title} @ ${company}`);
    void clientName;
    void bullets;
    void stack;
    void end;
  }

  if (profileCsv[0]) {
    report.push('~ Profile.csv present (headline/summary left manual)');
  }

  current.meta.syncedAt = new Date().toISOString();
  current.meta.source = 'linkedin-export';

  const errors = runProfileGuards(current);
  if (errors.length) {
    console.error('Guard failures:\n' + errors.join('\n'));
    process.exit(1);
  }

  writeFileSync(PROFILE_PATH, `${JSON.stringify(current, null, 2)}\n`);
  const body = [
    '## LinkedIn sync diff',
    '',
    ...report.map((l) => `- ${l}`),
    '',
    '## Skills awaiting confirmation',
    awaitingSkills.length ? awaitingSkills.map((s) => `- ${s}`).join('\n') : '- none',
  ].join('\n');

  writeFileSync(join(ROOT, 'content/generated/linkedin-sync-report.md'), body);
  console.log(body);
}

main();
