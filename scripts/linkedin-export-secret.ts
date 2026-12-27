#!/usr/bin/env tsx
/**
 * Prepare a compact LinkedIn export for the LINKEDIN_EXPORT_DATA GitHub secret.
 * Writes only profile-related CSV files to an ignored local file.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { errorMessage } from './sync/common';
import { loadLocalExport, parseExportFiles } from './sync/linkedin-export';

try {
  const args = process.argv.slice(2);
  if (args.length > 2 || args.some((arg) => arg.startsWith('--'))) {
    throw new Error('Usage: npm run sync:linkedin:secret -- [export-path] [output-file]');
  }
  const root = process.cwd();
  const input = resolve(root, args[0] || 'linkedin-export');
  const output = resolve(root, args[1] || 'linkedin-export/export-secret.txt');
  const files = loadLocalExport(input);
  files.delete('Profile.csv');
  const data = parseExportFiles(files);
  const encoded = gzipSync(Buffer.from(JSON.stringify({ files: Object.fromEntries(files) }))).toString('base64');
  if (Buffer.byteLength(encoded) > 48 * 1024) {
    throw new Error('Prepared export exceeds the GitHub Actions secret limit of 48 KB. Use LINKEDIN_EXPORT_URL with private storage.');
  }
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, encoded, { mode: 0o600 });
  console.log(
    `Prepared ${encoded.length} characters from ${data.experiences.length} experiences in ${output}. Store this file content as the LINKEDIN_EXPORT_DATA secret; do not commit it.`,
  );
} catch (error) {
  console.error(errorMessage(error));
  process.exitCode = 1;
}
