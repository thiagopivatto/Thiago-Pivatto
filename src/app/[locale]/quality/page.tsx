import { getTranslations, setRequestLocale } from 'next-intl/server';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Locale } from '@/lib/profile';
import { CheckCircle2, CircleAlert, CircleDashed } from 'lucide-react';

type QualityReport = {
  updatedAt: string | null;
  commit: string | null;
  status: string;
  playwright?: Record<string, unknown>;
  axeViolations?: number;
  lighthouse?: Record<string, number>;
  visual?: string;
  links?: string;
  schema?: string;
  guards?: string;
  reportUrl?: string;
};

function loadReport(): QualityReport {
  try {
    return JSON.parse(
      readFileSync(join(process.cwd(), 'public/quality/latest.json'), 'utf8'),
    ) as QualityReport;
  } catch {
    return { updatedAt: null, commit: null, status: 'pending' };
  }
}

function Status({ ok, label }: { ok: boolean | null; label: string }) {
  const Icon = ok === null ? CircleDashed : ok ? CheckCircle2 : CircleAlert;
  const color = ok === null ? 'text-faint' : ok ? 'text-success' : 'text-danger';
  const text = ok === null ? 'Pending' : ok ? 'Pass' : 'Fail';
  return (
    <li className="flex items-center justify-between rounded-lg border border-border bg-surface px-4 py-3">
      <span className="text-sm text-foreground">{label}</span>
      <span className={`inline-flex items-center gap-2 text-sm ${color}`}>
        <Icon className="h-4 w-4" aria-hidden />
        {text}
      </span>
    </li>
  );
}

export default async function QualityPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'quality' });
  const report = loadReport();

  return (
    <section className="container-page section-y">
      <h1 className="font-display text-[length:var(--text-h2)] font-semibold">{t('title')}</h1>
      <p className="mt-4 max-w-2xl text-muted">{t('intro')}</p>

      {!report.updatedAt ? (
        <p className="mt-10 text-muted">{t('noData')}</p>
      ) : (
        <div className="mt-10 space-y-4">
          <p className="font-mono text-xs text-faint">
            {report.updatedAt} · {report.commit}
          </p>
          <ul className="space-y-3">
            <Status ok={report.guards === 'pass'} label="Guard tests" />
            <Status ok={report.schema === 'pass'} label="Schema validation" />
            <Status
              ok={typeof report.axeViolations === 'number' ? report.axeViolations === 0 : null}
              label="axe accessibility"
            />
            <Status ok={report.visual === 'pass'} label="Visual regression" />
            <Status ok={report.links === 'pass'} label="Link check" />
            <Status ok={report.status === 'pass'} label="Playwright suite" />
          </ul>
          {report.lighthouse ? (
            <div className="rounded-lg border border-border bg-surface p-4">
              <h2 className="text-sm font-semibold">Lighthouse</h2>
              <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {Object.entries(report.lighthouse).map(([key, value]) => (
                  <div key={key}>
                    <dt className="text-xs uppercase tracking-wide text-faint">{key}</dt>
                    <dd className="font-mono text-lg text-foreground">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : null}
          {report.reportUrl ? (
            <a href={report.reportUrl} className="text-sm text-accent">
              Playwright HTML report
            </a>
          ) : null}
        </div>
      )}
    </section>
  );
}
