'use client';

import { useMemo, useState } from 'react';
import { ChevronDown, Link2 } from 'lucide-react';
import type { Org, Position } from '@/lib/profile.schema';
import { OrgLogo } from '@/components/ui/OrgLogo';
import { BentoCard } from '@/components/ui/BentoCard';
import clsx from 'clsx';

type Entry = {
  position: Position;
  employer: Org;
  client?: Org;
  dateRange: string;
  bullets: string[];
  typeLabel: string;
};

type Labels = {
  via: string;
  showMore: string;
  showLess: string;
  linkCopied: string;
  copyLink: string;
  remote: string;
};

export function ExperienceList({
  entries,
  labels,
}: {
  entries: Entry[];
  labels: Labels;
}) {
  // All roles start collapsed (header + pills only)
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<string | null>(null);

  // Nest an internship under the earliest later role at the same employer.
  const nestedRoles = useMemo(() => {
    const groups = new Map<string, Entry[]>();
    const nestedIds = new Set<string>();

    for (const entry of entries) {
      if (entry.position.type !== 'internship') continue;
      const parent = entries
        .filter(
          (candidate) =>
            candidate.position.id !== entry.position.id &&
            candidate.employer.id === entry.employer.id &&
            candidate.position.type !== 'internship' &&
            candidate.position.start >= entry.position.start,
        )
        .sort((a, b) => a.position.start.localeCompare(b.position.start))[0];
      if (!parent) continue;
      const children = groups.get(parent.position.id) ?? [];
      children.push(entry);
      groups.set(parent.position.id, children);
      nestedIds.add(entry.position.id);
    }
    return { groups, nestedIds };
  }, [entries]);

  const currentMonth = new Date().toISOString().slice(0, 7);

  const renderCard = (entry: Entry, nested = false) => {
    const { position, employer, client } = entry;
    const open = expanded[position.id] ?? false;
    const primary = client ?? employer;

    return (
      <BentoCard
        key={position.id}
        className={clsx('!p-0', nested && 'ml-3 border-l-2 border-l-accent/40 sm:ml-4')}
      >
        <article id={`role-${position.id}`} className="group relative scroll-mt-20 p-3.5 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4">
            <div className="flex min-w-0 flex-1 basis-full gap-3 sm:basis-0">
              <OrgLogo org={primary} size={40} mono />
              <div className="min-w-0">
                <h3 className="font-semibold text-foreground">{position.title}</h3>
                <p className="text-sm text-foreground">{primary.name}</p>
                {client ? (
                  <p className="mt-1 flex items-center gap-2 text-sm text-muted">
                    <OrgLogo org={employer} size={16} mono={false} />
                    <span className="min-w-0">{labels.via.replace('{employer}', employer.name)}</span>
                  </p>
                ) : null}
              </div>
            </div>
            <div className="w-full pl-[52px] text-left font-mono text-[11px] text-faint sm:ml-auto sm:w-auto sm:pl-0 sm:text-right sm:text-xs">
              <p className="sm:whitespace-nowrap">{entry.dateRange}</p>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {entry.typeLabel ? (
              <span className="rounded-full border border-border px-2.5 py-1 text-xs text-muted">
                {entry.typeLabel}
              </span>
            ) : null}
            {position.remote || position.location !== '—' ? (
              <span className="rounded-full border border-border px-2.5 py-1 text-xs text-muted">
                {position.remote ? labels.remote : position.location}
              </span>
            ) : null}
            {position.domains.slice(0, 3).map((domain) => (
              <span
                key={domain}
                className="rounded-full border border-border px-2.5 py-1 text-xs text-muted"
              >
                {domain}
              </span>
            ))}
          </div>

          {open ? (
            <div className="expanded-content">
              <ul className="mt-4 space-y-2">
                {entry.bullets.map((bullet, index) => (
                  <li
                    key={`${index}-${bullet}`}
                    className="flex gap-3 text-[length:var(--text-body)] leading-[1.65] text-muted"
                  >
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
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
            </div>
          ) : null}

          <div className="mt-4 flex items-center justify-between gap-3 border-t border-border/60 pt-4">
            {entry.bullets.length > 0 || position.stack.length > 0 ? (
            <button
              type="button"
              className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border bg-surface-subtle px-4 text-sm font-medium text-accent transition hover:border-accent hover:bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] focus-visible:outline-none"
              aria-expanded={open}
              onClick={() =>
                setExpanded((prev) => ({ ...prev, [position.id]: !open }))
              }
            >
              <ChevronDown
                className={clsx('h-4 w-4 transition-transform duration-300', open && 'rotate-180')}
                aria-hidden
              />
              {open ? labels.showLess : labels.showMore}
            </button>
            ) : <span />}

            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-border text-faint opacity-100 transition hover:text-foreground sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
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
          </div>
        </article>
      </BentoCard>
    );
  };

  return (
    <div className="relative mt-10 sm:mt-12">
      <ol className="space-y-3 sm:space-y-4">
        {entries.map((entry) => {
          const isCurrent =
            entry.position.end === null || entry.position.end >= currentMonth;

          if (nestedRoles.nestedIds.has(entry.position.id)) return null;

          return (
            <li key={entry.position.id} className="relative">
              <span
                className={clsx(
                  'absolute -left-1 top-8 hidden h-2.5 w-2.5 rounded-full bg-accent md:block',
                  isCurrent && 'motion-safe:animate-pulse ring-4 ring-accent/25',
                )}
                aria-hidden
              />
              {renderCard(entry)}
              {(nestedRoles.groups.get(entry.position.id) ?? []).map((nested) => (
                <div key={nested.position.id} className="mt-3">
                  {renderCard(nested, true)}
                </div>
              ))}
            </li>
          );
        })}
      </ol>

      <div className="sr-only" aria-live="polite">
        {toast}
      </div>
    </div>
  );
}
