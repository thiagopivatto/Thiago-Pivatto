import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export const dynamic = 'force-dynamic';

const files = [
  'content/profile.json',
  'content/i18n/pt-br.json',
  'content/i18n/en.json',
  'content/i18n/es.json',
];

export async function GET() {
  if (process.env.NODE_ENV !== 'development') {
    return new Response('Not found', { status: 404 });
  }

  const entries = await Promise.all(
    files.map(async (file) => [
      file,
      JSON.parse(await readFile(join(process.cwd(), file), 'utf8')),
    ] as const),
  );

  return Response.json(Object.fromEntries(entries), {
    headers: { 'Cache-Control': 'no-store' },
  });
}
