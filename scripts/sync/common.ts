export function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9+#]+/g, ' ')
    .trim();
}

export function kebab(value: string): string {
  return (
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'item'
  );
}

export function same(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function uniqueId(base: string, used: Iterable<string>): string {
  const ids = new Set(used);
  let id = base;
  let n = 2;
  while (ids.has(id)) id = `${base}-${n++}`;
  return id;
}

export function httpUrl(value: string | null | undefined): string | undefined {
  if (!value?.trim()) return undefined;
  try {
    const url = new URL(value.trim());
    if (url.protocol === 'http:') url.protocol = 'https:';
    return url.protocol === 'https:' && !url.username && !url.password ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export type LinkedInSection =
  | 'experiences'
  | 'education'
  | 'certifications'
  | 'languages'
  | 'skills'
  | 'testimonials';

export type QuarantinedItem = {
  source: 'linkedin' | 'github';
  section: LinkedInSection | 'projects';
  key: string;
  item: unknown;
  errors: string[];
  origin?: 'linkedin-export' | 'linkedin-public';
};

export type SourceHealth = {
  firstFailure: string;
  lastFailure: string;
  failedDays: string[];
  message: string;
};

export type SyncState = {
  version: 1;
  linkedin: Record<string, Record<string, unknown>>;
  github: Record<string, Record<string, unknown>>;
  pendingTranslations?: string[];
  quarantine?: QuarantinedItem[];
  pendingSkills?: string[];
  health?: Record<string, SourceHealth>;
};

export function clone<T>(value: T): T {
  return value === undefined ? value : (JSON.parse(JSON.stringify(value)) as T);
}

export function emptyState(): SyncState {
  return { version: 1, linkedin: {}, github: {} };
}
