#!/usr/bin/env node
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dest = path.join(root, 'public', 'logos', 'eshopworld.png');

// Official-ish ESW wordmark: dark letters + Persian Green (#00B3AD) terminal dot
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="256" viewBox="0 0 512 256">
  <text x="236" y="168" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="140" font-weight="800" fill="#1a1a1a">esw</text>
  <circle cx="392" cy="168" r="22" fill="#00B3AD"/>
</svg>`;

const out = await sharp(Buffer.from(svg))
  .ensureAlpha()
  .resize(256, 256, {
    fit: 'contain',
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  })
  .png({ compressionLevel: 9 })
  .toBuffer();

writeFileSync(dest, out);
console.log('wrote ESW logo', dest, out.length);
