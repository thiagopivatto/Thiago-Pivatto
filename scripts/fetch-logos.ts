#!/usr/bin/env tsx
/**
 * Fetch or generate logos for orgs missing /logos/{id}.*
 * Runs inside LinkedIn sync PRs only — never hotlink at runtime.
 */
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ProfileSchema, type Profile } from '../src/lib/profile.schema';
import { darkTokens } from '../src/lib/tokens';

const ROOT = process.cwd();
const LOGOS = join(ROOT, 'public/logos');

function monogramSvg(name: string): string {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
  <rect width="128" height="128" rx="24" fill="${darkTokens.surface}"/>
  <text x="64" y="76" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="44" font-weight="700" fill="${darkTokens.accent}">${initials.replace(/[&<>"']/g, "")}</text>
</svg>`;
}

export async function prepareLogos(profile: Profile, onlyIds?: Set<string>) {
  const created: string[] = [];
  const files = new Map<string, Buffer | string>();

  for (const org of profile.orgs) {
    if (onlyIds && !onlyIds.has(org.id)) continue;
    const png = join(LOGOS, `${org.id}.png`);
    const svg = join(LOGOS, `${org.id}.svg`);
    const webp = join(LOGOS, `${org.id}.webp`);
    if (existsSync(png) || existsSync(svg) || existsSync(webp) || org.logo) {
      // still ensure path if logo missing on disk
      if (org.logo && existsSync(join(ROOT, 'public', org.logo.replace(/^\//, '')))) continue;
    }

    if (org.domain) {
      try {
        const res = await fetch(`https://${org.domain}`, {
          headers: { 'User-Agent': 'thiagopivatto-logo-pipeline/1.0' },
          signal: AbortSignal.timeout(8000),
        });
        if (res.ok) {
          const html = await res.text();
          const icon =
            html.match(/rel=["']apple-touch-icon["'][^>]*href=["']([^"']+)["']/i)?.[1] ||
            html.match(/rel=["']icon["'][^>]*href=["']([^"']+)["']/i)?.[1];
          if (icon) {
            const url = icon.startsWith('http') ? icon : `https://${org.domain}${icon.startsWith('/') ? '' : '/'}${icon}`;
            const img = await fetch(url, { signal: AbortSignal.timeout(8000) });
            if (img.ok) {
              const buf = Buffer.from(await img.arrayBuffer());
              const ext = url.includes('.svg') ? 'svg' : 'png';
              const out = join(LOGOS, `${org.id}.${ext}`);
              files.set(out, buf);
              org.logo = `/logos/${org.id}.${ext}`;
              created.push(org.id);
              continue;
            }
          }
        }
      } catch {
        // fall through to monogram
      }
    }

    const out = join(LOGOS, `${org.id}.svg`);
    files.set(out, monogramSvg(org.name));
    org.logo = `/logos/${org.id}.svg`;
    created.push(org.id);
  }

  return { created, files };
}

async function main() {
  mkdirSync(LOGOS, { recursive: true });
  const profile = ProfileSchema.parse(
    JSON.parse(readFileSync(join(ROOT, 'content/profile.json'), 'utf8')),
  );
  const { created, files } = await prepareLogos(profile);
  for (const [path, content] of Array.from(files)) writeFileSync(path, content);
  writeFileSync(join(ROOT, 'content/profile.json'), `${JSON.stringify(profile, null, 2)}\n`);
  console.log(created.length ? `Created logos: ${created.join(', ')}` : 'No new logos needed');
}

if (process.argv[1] && /fetch-logos\.[cm]?[jt]s$/.test(process.argv[1])) {
  main();
}
