import { errorMessage } from './common';
import { fetchLinkedIn, type LinkedInData } from './linkedin';
import { combineLinkedIn, loadConfiguredExport, type ExportEnv } from './linkedin-export';

export type LinkedInSourceResult = LinkedInData & {
  sourceHealth?: Record<string, string | null>;
};

export async function loadLinkedInSources(
  url: string,
  name: string,
  options: {
    env?: ExportEnv;
    root?: string;
    loadExport?: () => Promise<LinkedInData | undefined>;
    loadPublic?: () => Promise<LinkedInData>;
  } = {},
): Promise<LinkedInSourceResult> {
  const [exported, publicResult] = await Promise.allSettled([
    (options.loadExport ?? (() => loadConfiguredExport(options.env ?? process.env, options.root)))(),
    (options.loadPublic ?? (() => fetchLinkedIn(url, name)))(),
  ]);

  const health: Record<string, string | null> = {};
  const exportConfigured = exported.status === 'rejected' || Boolean(exported.value);

  health['linkedin-export'] =
    exportConfigured && exported.status === 'rejected' ? errorMessage(exported.reason) : null;

  if (exported.status === 'fulfilled' && exported.value) {
    const data = combineLinkedIn(
      exported.value,
      publicResult.status === 'fulfilled' ? publicResult.value : undefined,
    );
    data.warnings.unshift('LinkedIn official data export loaded; exported sections take precedence over public profile data.');
    if (publicResult.status === 'rejected') {
      data.warnings.push(`Public LinkedIn unavailable; using official export: ${errorMessage(publicResult.reason)}`);
      health.linkedin = exported.value.experiences.length ? null : errorMessage(publicResult.reason);
    } else {
      health.linkedin = null;
    }
    return { ...data, sourceHealth: health };
  }

  if (publicResult.status === 'rejected') {
    const errors = [
      exported.status === 'rejected' ? `LinkedIn export: ${errorMessage(exported.reason)}` : '',
      errorMessage(publicResult.reason),
    ].filter(Boolean);
    const error = new Error(errors.join('; ')) as Error & { sourceHealth?: Record<string, string | null> };
    health.linkedin = errorMessage(publicResult.reason);
    error.sourceHealth = health;
    throw error;
  }

  const data = publicResult.value;
  health.linkedin =
    data.experiences.length > 0
      ? null
      : 'LinkedIn experiences are unavailable on the public profile; configure an official LinkedIn data export.';
  if (exported.status === 'rejected') {
    data.warnings.push(`LinkedIn export unavailable; using public profile: ${errorMessage(exported.reason)}`);
  } else if (!data.experiences.length) {
    data.warnings.push('Configure LINKEDIN_EXPORT_PATH, LINKEDIN_EXPORT_DATA, or LINKEDIN_EXPORT_URL to import the official LinkedIn export.');
  }
  return { ...data, sourceHealth: health };
}
