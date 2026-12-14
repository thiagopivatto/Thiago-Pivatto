'use client';

import { useMemo, useState } from 'react';
import { Link2 } from 'lucide-react';
import type { Locale } from '@/lib/profile';
import type { Org, Position } from '@/lib/profile.schema';
import { OrgLogo } from '@/components/ui/OrgLogo';
import clsx from 'clsx';

type Entry = {
  position: Position;
  employer: Org;
  client?: Org;
  dateRange: string;
  duration: string;
  bullets: string[];
  typeLabel: string;
};

type Labels = {
  via: string;
  concurrent: string;
  concurrentHint: string;
  showMore: string;
  showLess: string;
  showEarlier: string;
  hideEarlier: string;
  linkCopied: string;
  copyLink: string;
  remote: string;
};

export function ExperienceList({
  entries,
  labels,
}: {
  locale: Locale;
  entries: Entry[];
  labels: Labels;
}) {
  const [expandedBullets, setExpandedBullets] = useState<Record<string, boolean>>({});
  const [showEarlier, setShowEarlier] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const sopraGroup = useMemo(
    () => entries.filter((e) => e.employer.id === 'sopra'),
    [entries],
  );

  const chronological = entries;

  const mobileVisible = showEarlier ? chronological : chronological.slice(0, 3);
  const hiddenCount = Math.max(0, chronological.length - 3);

  const renderCard = (entry: Entry, nested = false) => {
    const { position, employer, client } = entry;
    const open = expandedBullets[position.id] ?? false;
    const visibleBullets = open ? entry.bullets : entry.bullets.slice(0, 2);
    const primary = client ?? employer;

    return (
      <article
        key={position.id}
        id={`role-${position.id}`}
        className={clsx(
          'group relative rounded-lg border border-border bg-surface p-5 transition duration-200 hover:-translate-y-px hover:border-[color-mix(in_srgb,var(--accent)_30%,transparent)]',
          nested && 'ml-4 border-l-2 border-l-border-strong',
        )}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex gap-3">
            <OrgLogo org={primary} size={40} mono />
            <div>
              <h3 className="font-semibold text-foreground">{position.title}</h3>
              <p className="text-sm text-foreground">{primary.name}</p>
              {client ? (
                <p className="mt-1 flex items-center gap-2 text-sm text-muted">
                  <OrgLogo org={employer} size={16} mono={false} />
                  <span>{labels.via.replace('{employer}', employer.name)}</span>
                </p>
              ) : null}
            </div>
          </div>
          <div className="text-right font-mono text-xs text-faint">
            <p>{entry.dateRange}</p>
            <p>{entry.duration}</p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <span className="rounded-full border border-border px-2.5 py-1 text-xs text-muted">
            {entry.typeLabel}
          </span>
          <span className="rounded-full border border-border px-2.5 py-1 text-xs text-muted">
            {position.remote ? labels.remote : position.location}
          </span>
          {position.concurrent ? (
            <span
              className="rounded-full border border-accent/40 px-2.5 py-1 text-xs text-accent"
              title={labels.concurrentHint}
            >
              {labels.concurrent}
            </span>
          ) : null}
          {position.domains.slice(0, 3).map((domain) => (
            <span key={domain} className="rounded-full border border-border px-2.5 py-1 text-xs text-muted">
              {domain}
            </span>
          ))}
        </div>

        <ul className="mt-4 space-y-2">
          {visibleBullets.map((bullet) => (
            <li key={bullet} className="flex gap-3 text-[length:var(--text-body)] leading-[1.65] text-muted">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
              <span>{bullet}</span>
            </li>
          ))}
        </ul>

        {entry.bullets.length > 2 ? (
          <button
            type="button"
            className="mt-3 text-sm text-accent hover:text-accent-hover"
            aria-expanded={open}
            onClick={() =>
              setExpandedBullets((prev) => ({ ...prev, [position.id]: !open }))
            }
          >
            {open ? labels.showLess : labels.showMore}
          </button>
        ) : null}

        <div className="mt-4 flex flex-wrap gap-2">
          {position.stack.map((tool) => (
            <span
              key={tool}
              className="rounded-md border border-border bg-surface-subtle px-2 py-1 font-mono text-[11px] text-muted"
            >
              {tool}
            </span>
          ))}
        </div>

        <button
          type="button"
          className="absolute right-3 top-3 hidden rounded-md border border-border p-1.5 text-faint opacity-0 transition group-hover:opacity-100 hover:text-foreground md:inline-flex"
          aria-label={labels.copyLink}
          onClick={async () => {
            const url = `${window.location.origin}${window.location.pathname}#role-${position.id}`;
            await navigator.clipboard.writeText(url);
            setToast(labels.linkCopied);
            window.setTimeout(() => setToast(null), 2000);
          }}
        >
          <Link2 className="h-3.5 w-3.5" />
        </button>
      </article>
    );
  };

  return (
    <div className="relative mt-12">
      <div className="absolute bottom-0 left-[19px] top-2 w-px bg-border" aria-hidden />
      <ol className="space-y-6">
        {mobileVisible.map((entry, index) => {
          const isCurrent = entry.position.end === null;
          const isSopraLead = entry.position.id === 'sopra-lead-2018';
          const isSopraIntern = entry.position.id === 'sopra-intern-2017';

          if (isSopraIntern) return null;

          return (
            <li key={entry.position.id} className="relative pl-12">
              <span
                className={clsx(
                  'absolute left-3 top-6 h-2 w-2 rounded-full bg-accent',
                  isCurrent && 'motion-safe:animate-pulse ring-4 ring-accent/20',
                )}
                aria-hidden
              />
              {renderCard(entry)}
              {isSopraLead
                ? sopraGroup
                    .filter((e) => e.position.id === 'sopra-intern-2017')
                    .map((nested) => (
                      <div key={nested.position.id} className="mt-4">
                        {renderCard(nested, true)}
                      </div>
                    ))
                : null}
              {index === 2 && !showEarlier && hiddenCount > 0 ? (
                <button
                  type="button"
                  className="mt-6 text-sm text-accent md:hidden"
                  onClick={() => setShowEarlier(true)}
                >
                  {labels.showEarlier.replace('{count}', String(hiddenCount))}
                </button>
              ) : null}
            </li>
          );
        })}
      </ol>

      {showEarlier ? (
        <button
          type="button"
          className="mt-6 text-sm text-accent md:hidden"
          onClick={() => setShowEarlier(false)}
        >
          {labels.hideEarlier}
        </button>
      ) : null}

      <div className="sr-only" aria-live="polite">
        {toast}
      </div>
    </div>
  );
}
