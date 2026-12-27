#!/usr/bin/env node
/**
 * Download transparent PNGs for org domains, normalize with sharp into
 * 256×256 padded squares, write to public/logos/{id}.png
 */
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'public', 'logos');
mkdirSync(outDir, { recursive: true });

const colors = JSON.parse(readFileSync(path.join(root, 'src', 'lib', 'colors.json'), 'utf8')).dark;
const profile = JSON.parse(readFileSync(path.join(root, 'content', 'profile.json'), 'utf8'));

async function fetchLogo(domain) {
  const urls = [
    `https://api.companyenrich.com/logo/${domain}`,
    `https://logo.debounce.com/${domain}`,
    `https://www.google.com/s2/favicons?domain=${domain}&sz=128`,
  ];
  for (const url of urls) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'thiagopivatto-portfolio-logo-refresh/1.0' },
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 200) continue;
      return buf;
    } catch {
      // try next
    }
  }
  return null;
}

async function normalizePng(input) {
  return sharp(input)
    .ensureAlpha()
    .resize(256, 256, {
      fit: 'contain',
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

function monogram(name) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256">
  <rect width="256" height="256" rx="48" fill="${colors.surface}"/>
  <text x="128" y="148" text-anchor="middle" font-family="Arial,sans-serif" font-size="88" font-weight="700" fill="${colors.accent}">${initials}</text>
</svg>`;
  return Buffer.from(svg);
}

const report = [];

for (const org of profile.orgs) {
  const dest = path.join(outDir, `${org.id}.png`);
  let buf = null;
  if (org.domain) {
    buf = await fetchLogo(org.domain);
  }
  if (!buf) {
    buf = monogram(org.name);
    report.push(`${org.id}: monogram`);
  } else {
    report.push(`${org.id}: fetched`);
  }
  const normalized = await normalizePng(buf);
  writeFileSync(dest, normalized);
  org.logo = `/logos/${org.id}.png`;
}

writeFileSync(path.join(root, 'content', 'profile.json'), `${JSON.stringify(profile, null, 2)}\n`);
console.log(report.join('\n'));
console.log(`Wrote ${profile.orgs.length} logos to ${outDir}`);
