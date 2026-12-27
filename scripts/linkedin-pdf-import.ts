#!/usr/bin/env tsx
/**
 * Best-effort LinkedIn "Save to PDF" importer.
 * Dry run by default. Pass --write to save validated changes.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { errorMessage, normalize } from './sync/common';
import { employmentType, parseDate, type LinkedInData, type LinkedInExperience } from './sync/linkedin';
import { emptyLinkedIn } from './sync/linkedin-export';
import { isMain, parseImportArgs, saveManualImport } from './sync/manual-import';

type PdfItem = {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

type Section =
  | 'contact'
  | 'skills'
  | 'languages'
  | 'certifications'
  | 'experience'
  | 'education'
  | 'summary'
  | 'other';

const headings: [RegExp, Section][] = [
  [/^(contact|contato|contacto)$/, 'contact'],
  [/^(top skills|skills|principais competencias|competencias|aptitudes principales|aptitudes|core technical skills)$/, 'skills'],
  [/^(languages|idiomas)$/, 'languages'],
  [/^(certifications|licenses certifications|certificacoes|licencas e certificados|certificaciones)$/, 'certifications'],
  [/^(experience|professional experience|experiencia|experiencia profissional|experiencia profesional|work experience)$/, 'experience'],
  [/^(education|formacao academica|educacao|educacion|formacion)$/, 'education'],
  [/^(summary|resumo|resumen|professional summary|about)$/, 'summary'],
  [/^(honors awards|honors and awards|publications|patents|projects|volunteer|volunteering|premios e reconhecimentos|publicacoes|projetos)$/, 'other'],
];

function heading(line: string): Section | undefined {
  const value = normalize(line);
  return headings.find(([pattern]) => pattern.test(value))?.[1];
}

const datePattern =
  '(?:(?:[A-Za-zÀ-ÿ]+\\.?\\s+(?:de\\s+)?)?\\d{4}|\\d{1,2}[/]\\d{4})';
const rangePattern = new RegExp(
  `(${datePattern})\\s*[-–—]\\s*(${datePattern}|Present|Current|Atual|Presente|Actualidad)(?:\\s*\\([^)]*\\))?\\s*$`,
  'i',
);

function date(value: string): string | undefined {
  const parsed = parseDate(value);
  if (parsed) return parsed;
  const numeric = value.match(/^(\d{1,2})\/(\d{4})$/);
  if (numeric && Number(numeric[1]) >= 1 && Number(numeric[1]) <= 12) {
    return `${numeric[2]}-${numeric[1]!.padStart(2, '0')}`;
  }
  return undefined;
}

function range(line: string): { start: string; end: string | null; prefix: string } | undefined {
  const match = line.match(rangePattern);
  if (!match) return undefined;
  const start = date(match[1]!);
  const end = /^(present|current|atual|presente|actualidad)$/i.test(match[2]!) ? null : date(match[2]!);
  if (!start || end === undefined) return undefined;
  return { start, end, prefix: line.slice(0, match.index).replace(/[\s|·-]+$/, '').trim() };
}

function linesOf(items: PdfItem[]): string[] {
  const sorted = [...items].sort((a, b) => (Math.abs(a.y - b.y) > 2 ? b.y - a.y : a.x - b.x));
  const lines: { y: number; items: PdfItem[] }[] = [];
  for (const item of sorted) {
    if (!item.str.trim()) continue;
    const line = lines.find((l) => Math.abs(l.y - item.y) <= 2);
    if (line) line.items.push(item);
    else lines.push({ y: item.y, items: [item] });
  }
  return lines
    .sort((a, b) => b.y - a.y)
    .map((line) => {
      const ordered = line.items.sort((a, b) => a.x - b.x);
      let result = '';
      let previous: PdfItem | undefined;
      for (const item of ordered) {
        if (previous) {
          const gap = item.x - (previous.x + previous.width);
          if (gap > 1 || (!result.endsWith(' ') && !item.str.startsWith(' '))) result += ' ';
        }
        result += item.str;
        previous = item;
      }
      return result.replace(/\s+/g, ' ').trim();
    })
    .filter((line) => line && !/^(page|página|pagina)\s+\d+\s+(of|de)\s+\d+$/i.test(line));
}

export async function extractPdfLines(buffer: Uint8Array): Promise<string[]> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    isEvalSupported: false,
    disableFontFace: true,
  });
  const doc = await task.promise;
  try {
    const sidebar: string[] = [];
    const main: string[] = [];
    for (let number = 1; number <= doc.numPages; number++) {
      const page = await doc.getPage(number);
      const content = await page.getTextContent();
      const items: PdfItem[] = [];
      for (const item of content.items) {
        if ('str' in item && item.str) {
          items.push({
            str: item.str,
            x: item.transform[4] ?? 0,
            y: item.transform[5] ?? 0,
            width: item.width,
            height: item.height,
          });
        }
      }
      const width = page.getViewport({ scale: 1 }).width;
      // LinkedIn's PDF export places contact details and skills in a left sidebar.
      const sidebarHeading = items.find(
        (item) =>
          item.x < width * 0.3 &&
          ['contact', 'skills', 'languages', 'certifications'].includes(heading(item.str.trim()) || ''),
      );
      const mainHeading = items.find(
        (item) =>
          item.x >= width * 0.25 &&
          ['experience', 'summary', 'education'].includes(heading(item.str.trim()) || ''),
      );
      if (sidebarHeading && mainHeading && mainHeading.x - sidebarHeading.x > width * 0.15) {
        const boundary = mainHeading.x - 8;
        sidebar.push(...linesOf(items.filter((item) => item.x < boundary)));
        main.push(...linesOf(items.filter((item) => item.x >= boundary)));
      } else {
        main.push(...linesOf(items));
      }
      page.cleanup();
    }
    return [...sidebar, ...main];
  } finally {
    await doc.destroy();
  }
}

function looksLikeLocation(line: string): boolean {
  if (line.length > 90 || /^[•●▪*-]/.test(line)) return false;
  return (
    /^(remote|remoto|hybrid|híbrido|on-site)$/i.test(line) ||
    /\b(Brazil|Brasil|United States|Portugal|Spain|Canada|Germany|United Kingdom|Remote|Remoto)\b/i.test(line) ||
    /^[\p{L} .'-]+,\s*[\p{L} .'-]+(?:,\s*[\p{L} .'-]+)?$/u.test(line)
  );
}

const durationOnly = /^\d+\s+(?:years?|months?|anos?|m[eê]s(?:es)?|años?)(?:\s+\d+\s+(?:years?|months?|anos?|m[eê]s(?:es)?|años?))?$/i;

export function parseLinkedInPdfLines(lines: string[]): LinkedInData {
  const data = emptyLinkedIn();
  data.source = 'linkedin-export';
  data.bestEffort = true;
  const sections = new Map<Section, string[]>();
  let current: Section = 'other';

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const found = heading(line);
    if (found) {
      current = found;
      if (!sections.has(current)) sections.set(current, []);
      continue;
    }
    if (!sections.has(current)) sections.set(current, []);
    sections.get(current)!.push(line);
  }

  const experience = sections.get('experience') || [];
  type Found = { index: number; headerStart: number; item: LinkedInExperience };
  const found: Found[] = [];
  let groupedCompany: string | undefined;

  for (let i = 0; i < experience.length; i++) {
    const line = experience[i]!;
    if (durationOnly.test(line) && i > 0) {
      groupedCompany = experience[i - 1];
      continue;
    }
    const dates = range(line);
    if (!dates) continue;

    let company = '';
    let title = '';
    let headerStart = i;
    let type = undefined as LinkedInExperience['type'];

    if (dates.prefix && dates.prefix.includes('|')) {
      const parts = dates.prefix.split('|').map((p) => p.trim());
      title = parts[0] || '';
      company = parts[1] || '';
      const via = company.match(/^(.+?)\s+\(via\s+(.+)\)$/i);
      if (via) company = via[2]!;
    } else if (i >= 1) {
      title = experience[i - 1]!;
      headerStart = i - 1;
      if (i >= 2 && durationOnly.test(experience[i - 2]!)) {
        company = groupedCompany || '';
      } else if (groupedCompany && i >= 3 && durationOnly.test(experience[i - 2]!)) {
        company = groupedCompany;
      } else if (i >= 2) {
        const previous = found[found.length - 1];
        // A grouped role follows the previous role's description and has no repeated company.
        if (groupedCompany && previous && previous.item.company === groupedCompany) {
          const candidate = experience[i - 2]!;
          if (
            previous.index === i - 2 ||
            /[.!?]$/.test(candidate) ||
            /^[•●▪*-]/.test(candidate) ||
            looksLikeLocation(candidate)
          ) {
            company = groupedCompany;
          } else {
            company = candidate;
            headerStart = i - 2;
            groupedCompany = undefined;
          }
        } else {
          company = experience[i - 2]!;
          headerStart = i - 2;
        }
      }
    }

    const employment = title.split(/\s+·\s+/);
    if (employment.length > 1) {
      title = employment[0]!;
      type = employmentType(employment[1]);
    }
    if (!company || !title) {
      data.warnings.push(`PDF experience could not be parsed near "${line}".`);
      continue;
    }
    found.push({
      index: i,
      headerStart,
      item: { company, title, start: dates.start, end: dates.end, ...(type ? { type } : {}) },
    });
  }

  for (let i = 0; i < found.length; i++) {
    const entry = found[i]!;
    let end = found[i + 1]?.headerStart ?? experience.length;
    // Remove the next grouped company's heading and duration from this description.
    for (let j = entry.index + 1; j < end; j++) {
      if (durationOnly.test(experience[j]!)) {
        end = Math.max(entry.index + 1, j - 1);
        break;
      }
    }
    const body = experience.slice(entry.index + 1, end);
    if (body.length && employmentType(body[0])) {
      entry.item.type = employmentType(body.shift());
    }
    if (body.length && looksLikeLocation(body[0]!)) entry.item.location = body.shift();

    const bullets: string[] = [];
    for (const line of body) {
      if (/^(?:[•●▪*-]|\d+[.)])\s+/.test(line) || /^(Client|Cliente|Stack|Tech stack|Technologies|Tecnologias):/i.test(line)) {
        bullets.push(line);
      } else if (bullets.length) {
        bullets[bullets.length - 1] += ` ${line}`;
      } else {
        bullets.push(line);
      }
    }
    if (bullets.length) entry.item.description = bullets.join('\n');
    data.experiences.push(entry.item);
  }

  const education = sections.get('education') || [];
  for (let i = 0; i < education.length; i++) {
    const line = education[i]!;
    const next = education[i + 1];
    const inlineDates = range(line);
    if (inlineDates && inlineDates.prefix) {
      // School and dates on the same line.
      data.education.push({
        school: inlineDates.prefix,
        degree: next && !range(next) ? next : undefined,
        start: inlineDates.start,
        end: inlineDates.end ?? undefined,
      });
      if (next && !range(next)) i++;
      continue;
    }
    if (next) {
      const dates = range(next);
      if (dates) {
        const degree = dates.prefix.replace(/\s*[·(]\s*$/, '').trim();
        // LinkedIn format: "Degree · (2016 - 2020)"
        data.education.push({
          school: line,
          degree: degree || undefined,
          start: dates.start,
          end: dates.end ?? undefined,
        });
        i++;
        continue;
      }
      const parenthesized = next.match(/^(.*?)\s*[·(]\s*\(?(\d{4}(?:\s*[-–—]\s*\d{4})?)\)?\s*$/);
      if (parenthesized) {
        const years = parenthesized[2]!.split(/\s*[-–—]\s*/);
        data.education.push({
          school: line,
          degree: parenthesized[1]!.replace(/[\s·(]+$/, '').trim() || undefined,
          start: years[0],
          end: years[1],
        });
        i++;
        continue;
      }
    }
    data.warnings.push(`PDF education could not be parsed: ${line}`);
  }

  for (const line of sections.get('languages') || []) {
    const match = line.match(/^(.+?)\s*\((.+)\)\s*$/) || line.match(/^(.+?)\s*[:–—-]\s*(.+)$/);
    data.languages.push(match ? { name: match[1]!.trim(), level: match[2]!.trim() } : { name: line });
  }

  for (const line of sections.get('skills') || []) {
    const content = line.replace(/^[^:]{2,60}:\s*/, '');
    for (const part of content.split(/\s*[,;|]\s*/)) {
      const name = part.replace(/^[•●▪*-]\s*/, '').trim();
      if (name && !data.skills.some((s) => normalize(s) === normalize(name))) data.skills.push(name);
    }
  }

  for (const line of sections.get('certifications') || []) {
    const parts = line.split(/\s+[|–—-]\s+/).map((p) => p.trim());
    if (parts.length >= 2) {
      const year = parts.slice(2).join(' ').match(/\b(19|20)\d{2}\b/);
      data.certifications.push({
        name: parts[0]!,
        issuer: parts[1]!,
        ...(year ? { year: Number(year[0]) } : {}),
      });
    } else {
      data.warnings.push(`PDF certification needs an issuer and was not imported: ${line}`);
    }
  }

  data.warnings.push('PDF import is best effort. Review all extracted fields before saving.');
  if (
    !data.experiences.length &&
    !data.education.length &&
    !data.skills.length &&
    !data.languages.length &&
    !data.certifications.length
  ) {
    throw new Error('No profile data could be extracted from the PDF. Use the official LinkedIn CSV export.');
  }
  return data;
}

export async function readLinkedInPdf(path: string): Promise<LinkedInData> {
  return parseLinkedInPdfLines(await extractPdfLines(new Uint8Array(readFileSync(path))));
}

if (isMain('linkedin-pdf-import')) {
  (async () => {
    const args = parseImportArgs(process.argv.slice(2));
    if (!args.path) throw new Error('Usage: npm run sync:linkedin:pdf -- <file.pdf> [--write]');
    const data = await readLinkedInPdf(resolve(process.cwd(), args.path));
    saveManualImport(process.cwd(), data, args);
  })().catch((error) => {
    console.error(errorMessage(error));
    process.exitCode = 1;
  });
}
