#!/usr/bin/env tsx
/**
 * Import an official LinkedIn data export (ZIP, folder, CSV, or prepared JSON).
 * Dry run by default. Pass --write to save validated changes.
 */
import { join, resolve } from 'node:path';
import { errorMessage } from './sync/common';
import { loadLocalExport, parseExportFiles } from './sync/linkedin-export';
import { isMain, parseImportArgs, saveManualImport } from './sync/manual-import';

export function runLinkedInImport(args = process.argv.slice(2), root = process.cwd()) {
  const parsed = parseImportArgs(args);
  const path = resolve(root, parsed.path || process.env.LINKEDIN_EXPORT_PATH || join(root, 'linkedin-export'));
  const data = parseExportFiles(loadLocalExport(path));
  return saveManualImport(root, data, parsed);
}

if (isMain('linkedin-import')) {
  try {
    runLinkedInImport();
  } catch (error) {
    console.error(errorMessage(error));
    process.exitCode = 1;
  }
}
