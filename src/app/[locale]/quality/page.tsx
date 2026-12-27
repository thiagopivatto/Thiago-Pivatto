import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isLocale, type Locale } from '@/lib/profile';
import { pageMetadata } from '@/lib/seo';
import { CheckCircle2, CircleAlert, CircleDashed } from 'lucide-react';

type QualityReport = {
  updatedAt: string | null;
  commit: string | null;
  status: string;
  checks?: Record<string, string>;
  playwright?: Record<string, unknown>;
  axeViolations?: number;
  lighthouse?: Record<string, number>;
  visual?: string;
  links?: string;
  schema?: string;
  guards?: string;
  reportUrl?: string;
};

type Props = { params: Promise<{ locale: string }> };

function loadReport(): QualityReport {
  try {
    return JSON.parse(
      readFileSync(join(process.cwd(), 'public/quality/latest.json'), 'utf8'),
    ) as QualityReport;
  } catch {
    return { updatedAt: null, commit: null, status: 'pending' };
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getTranslations({ locale, namespace: 'quality' });
  return pageMetadata({
    locale,
    path: '/quality',
    title: `${t('title')} — Thiago Pivatto`,
    description: t('intro'),
  });
}

function Status({
  status,
  label,
  labels,
}: {
  status: string | undefined;
  label: string;
  labels: Record<'pass' | 'fail' | 'pending' | 'skipped', string>;
}) {
  const normalized =
    status === 'pass' || status === 'fail' || status === 'skipped' ? status : 'pending';
  const Icon =
    normalized === 'pass' ? CheckCircle2 : normalized === 'fail' ? CircleAlert : CircleDashed;
  const color =
    normalized === 'pass' ? 'text-success' : normalized === 'fail' ? 'text-danger' : 'text-faint';

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface px-4 py-3">
      <span className="text-sm text-foreground">{label}</span>
      <span className={`inline-flex items-center gap-2 text-sm ${color}`}>
        <Icon className="h-4 w-4" aria-hidden />
        {labels[normalized]}
      </span>
    </li>
  );
}

export default async function QualityPage({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'quality' });
  const report = loadReport();
  const labels = {
    pass: t('pass'),
    fail: t('fail'),
    pending: t('pending'),
    skipped: t('skipped'),
  };

  const legacyA11y =
    typeof report.axeViolations === 'number'
      ? report.axeViolations === 0
        ? 'pass'
        : 'fail'
      : undefined;

  const rows: [string, string | undefined][] = report.checks
    ? Object.entries(report.checks)
    : [
        ['guards', report.guards],
        ['schema', report.schema],
        ['a11y', legacyA11y],
        ['visual', report.visual],
        ['links', report.links],
        ['playwright', report.status],
      ];

  const reportUrl =
    report.reportUrl && /^https:\/\//.test(report.reportUrl) ? report.reportUrl : undefined;

  return (
    <section className="container-page section-y">
      <h1 className="font-display text-[length:var(--text-h2)] font-semibold">{t('title')}</h1>
      <p className="mt-4 max-w-2xl text-muted">{t('intro')}</p>

      {!report.updatedAt ? (
        <p className="mt-10 text-muted">{t('noData')}</p>
      ) : (
        <div className="mt-10 space-y-4">
          <p className="break-all font-mono text-xs text-faint">
            {t('updated')}:{' '}
            <time dateTime={report.updatedAt}>
              {new Intl.DateTimeFormat(locale === 'pt-br' ? 'pt-BR' : locale, {
                dateStyle: 'medium',
                timeStyle: 'short',
                timeZone: 'America/Sao_Paulo',
              }).format(new Date(report.updatedAt))}
            </time>
            {report.commit ? ` · ${t('commit')} ${report.commit.slice(0, 7)}` : ''}
          </p>
          <ul className="space-y-3">
            {rows.map(([key, status]) => (
              <Status
                key={key}
                status={status}
                label={t.has(key) ? t(key) : key}
                labels={labels}
              />
            ))}
          </ul>
          {report.lighthouse ? (
            <div className="rounded-lg border border-border bg-surface p-4">
              <h2 className="text-sm font-semibold">Lighthouse</h2>
              <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {Object.entries(report.lighthouse).map(([key, value]) => (
                  <div key={key}>
                    <dt className="text-xs uppercase tracking-wide text-faint">
                      {t.has(`lighthouseCategories.${key}`)
                        ? t(`lighthouseCategories.${key}`)
                        : key}
                    </dt>
                    <dd className="font-mono text-lg text-foreground">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : null}
          {reportUrl ? (
            <a
              href={reportUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-accent"
            >
              {t('report')}
            </a>
          ) : null}
        </div>
      )}
    </section>
  );
}
