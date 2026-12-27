import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function readJson(relative, base = root) {
  try {
    return JSON.parse(fs.readFileSync(path.join(base, relative), 'utf8'));
  } catch {
    return null;
  }
}

function outcome(value) {
  if (value === 'success') return 'pass';
  if (value === 'failure' || value === 'cancelled') return 'fail';
  return 'skipped';
}

function combine(...values) {
  if (values.includes('fail')) return 'fail';
  if (values.every((v) => v === 'pass')) return 'pass';
  if (values.includes('skipped')) return 'skipped';
  return 'pending';
}

/**
 * @param {object} [input]
 * @param {Record<string, { outcome?: string } | undefined>} [input.steps]
 * @param {{ testResults?: { name?: string, assertionResults?: { title?: string, status?: string }[] }[] } | null} [input.unit]
 * @param {any} [input.e2e]
 * @param {{ passed: boolean, scores: Record<string, number> } | null} [input.lighthouse]
 * @param {Record<string, string | undefined>} [input.env]
 */
export function buildQualityReport({ steps = {}, unit = null, e2e = null, lighthouse = null, env = {} } = {}) {
  const checks = {
    lint: outcome(steps.lint?.outcome),
    typecheck: outcome(steps.typecheck?.outcome),
    unit: outcome(steps.unit?.outcome),
    build: outcome(steps.build?.outcome),
    playwright: outcome(steps.e2e?.outcome),
  };

  const assertions = (unit?.testResults ?? []).flatMap((file) =>
    (file.assertionResults ?? []).map((test) => ({
      ...test,
      file: file.name ?? '',
    })),
  );

  const unitCheck = (predicate) => {
    const selected = assertions.filter(predicate);
    if (!selected.length) return checks.unit === 'fail' ? 'fail' : 'skipped';
    if (selected.some((t) => t.status === 'failed')) return 'fail';
    return selected.every((t) => t.status === 'passed') ? 'pass' : 'skipped';
  };

  checks.guards = unitCheck((t) => /guard\.test\.ts$/.test(t.file));
  checks.schema = unitCheck(
    (t) => /guard\.test\.ts$/.test(t.file) && /validates profile\.json/.test(t.title ?? ''),
  );

  for (const category of ['a11y', 'visual', 'links', 'performance']) {
    checks[category] = e2e?.categories?.[category] ?? (checks.playwright === 'fail' ? 'fail' : 'skipped');
  }

  const lighthouseScores = lighthouse?.scores ?? null;
  checks.lighthouse = lighthouse
    ? lighthouse.passed
      ? 'pass'
      : 'fail'
    : outcome(steps.lighthouse?.outcome);
  if (steps.lighthouse?.outcome === 'failure') checks.lighthouse = 'fail';

  const values = Object.values(checks);
  const status = values.includes('fail')
    ? 'fail'
    : values.every((v) => v === 'pass')
      ? 'pass'
      : 'pending';

  const runUrl =
    env.GITHUB_SERVER_URL && env.GITHUB_REPOSITORY && env.GITHUB_RUN_ID
      ? `${env.GITHUB_SERVER_URL}/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}`
      : undefined;

  return {
    updatedAt: new Date().toISOString(),
    commit: env.GITHUB_SHA ?? null,
    status,
    checks,
    schema: checks.schema,
    guards: checks.guards,
    visual: checks.visual,
    links: checks.links,
    ...(typeof e2e?.axeViolations === 'number' ? { axeViolations: e2e.axeViolations } : {}),
    ...(e2e
      ? {
          playwright: {
            total: e2e.total,
            passed: e2e.passed,
            failed: e2e.failed,
            skipped: e2e.skipped,
            browsers: e2e.browsers,
          },
        }
      : {}),
    ...(lighthouseScores ? { lighthouse: lighthouseScores } : {}),
    ...(runUrl ? { reportUrl: runUrl } : {}),
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let steps = {};
  try {
    steps = JSON.parse(process.env.CI_STEPS || '{}');
  } catch {
    throw new Error('CI_STEPS must contain valid JSON.');
  }
  const report = buildQualityReport({
    steps,
    unit: readJson('.quality/unit.json'),
    e2e: readJson('.quality/quality-e2e.json'),
    lighthouse: readJson('.quality/lighthouse-summary.json'),
    env: process.env,
  });
  const output = process.env.QUALITY_REPORT_PATH || path.join(root, 'test-results', 'quality.json');
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
  console.log(`Quality report: ${report.status} (${output})`);
}
