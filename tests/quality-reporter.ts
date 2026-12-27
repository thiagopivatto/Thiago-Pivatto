import fs from 'node:fs';
import path from 'node:path';
import type { FullResult, Reporter, TestCase, TestResult } from '@playwright/test/reporter';

type Category = 'a11y' | 'visual' | 'links' | 'performance';

export default class QualityReporter implements Reporter {
  private tests = new Map<string, { test: TestCase; status: TestResult['status'] }>();
  private axeViolations = 0;
  private axeRuns = 0;

  onTestEnd(test: TestCase, result: TestResult) {
    this.tests.set(test.id, { test, status: result.status });
    for (const attachment of result.attachments) {
      if (attachment.name === 'axe-violations' && attachment.body) {
        const count = Number(attachment.body.toString());
        if (Number.isFinite(count)) {
          this.axeViolations += count;
          this.axeRuns++;
        }
      }
    }
  }

  onEnd(result: FullResult) {
    const all = [...this.tests.values()];
    const passed = (status: string) => status === 'passed';

    const summarize = (items: typeof all) => {
      if (!items.length) return 'skipped';
      if (items.some((i) => ['failed', 'timedOut', 'interrupted'].includes(i.status))) return 'fail';
      if (items.some((i) => passed(i.status))) return 'pass';
      return 'skipped';
    };

    const categories: Record<string, string> = {};
    for (const category of ['a11y', 'visual', 'links', 'performance'] as Category[]) {
      categories[category] = summarize(
        all.filter(({ test }) => {
          const title = test.titlePath().join(' ');
          return test.tags.includes(`@${category}`) || title.includes(`@${category}`);
        }),
      );
    }

    const browsers: Record<string, string> = {};
    for (const item of all) {
      const name = item.test.parent.project()?.name ?? 'unknown';
      browsers[name] = summarize(all.filter((i) => (i.test.parent.project()?.name ?? 'unknown') === name));
    }

    const report = {
      status: result.status === 'passed' ? 'pass' : 'fail',
      total: all.length,
      passed: all.filter((i) => passed(i.status)).length,
      failed: all.filter((i) => ['failed', 'timedOut', 'interrupted'].includes(i.status)).length,
      skipped: all.filter((i) => i.status === 'skipped').length,
      categories,
      browsers,
      ...(this.axeRuns ? { axeViolations: this.axeViolations } : {}),
    };

    const dir = path.join(process.cwd(), '.quality');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'quality-e2e.json'), JSON.stringify(report, null, 2) + '\n');
  }
}
