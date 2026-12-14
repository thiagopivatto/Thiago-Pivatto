#!/usr/bin/env node
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dest = path.join(root, 'public', 'logos', 'paccar-bank.png');

// Clean Paccar wordmark on transparent background (reads well on white logo tiles)
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="160" viewBox="0 0 512 160">
  <text x="256" y="110" text-anchor="middle" font-family="Arial Black, Helvetica, Arial, sans-serif" font-size="96" font-weight="900" letter-spacing="8" fill="#0b0b0b">PACCAR</text>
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
console.log('wrote clean Paccar wordmark', dest, out.length);
