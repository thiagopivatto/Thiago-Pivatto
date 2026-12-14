#!/usr/bin/env tsx
/**
 * Best-effort LinkedIn "Save to PDF" importer.
 * LinkedIn can change PDF layout at any time — prefer the CSV export path.
 */
console.error(
  'linkedin-pdf-import: use scripts/linkedin-import.ts with a CSV ZIP when possible.\n' +
    'PDF parsing with pdfjs-dist will be wired once a fixture is committed under tests/fixtures/linkedin.',
);
process.exit(1);
