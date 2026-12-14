'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { Locale } from '@/lib/profile';
import type { Profile, Skill } from '@/lib/profile.schema';
import clsx from 'clsx';

const PRO_GROUPS = [
  'practices',
  'data',
  'api',
  'automation',
  'languages',
  'cicd-cloud',
  'mobile-tools',
] as const;

export function Skills({ profile }: { locale: Locale; profile: Profile }) {
  const t = useTranslations('skills');
  const [query, setQuery] = useState('');

  const professional = profile.skills.filter((s) => s.level === 'professional' && s.group !== 'ai');
  const ai = profile.skills.filter((s) => s.group === 'ai');
  const personal = profile.skills.filter((s) => s.level === 'personal');

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    return profile.skills.filter((s) => s.name.toLowerCase().includes(q)).map((s) => s.name);
  }, [profile.skills, query]);

  const renderChip = (skill: Skill) => {
    const hit = matches ? matches.includes(skill.name) : false;
    const dim = matches !== null && !hit;
    return (
      <li
        key={`${skill.level}-${skill.name}`}
        className={clsx(
          'rounded-full border border-border bg-surface-subtle px-3 py-1.5 text-sm text-muted transition',
          hit && 'border-accent text-foreground ring-1 ring-accent/40',
          dim && 'opacity-30',
        )}
      >
        {skill.name}
      </li>
    );
  };

  return (
    <section id="skills" className="section-y scroll-mt-20">
      <div className="container-page">
        <p className="text-micro font-medium uppercase tracking-[0.12em] text-faint">{t('eyebrow')}</p>
        <h2 className="mt-4 font-display text-[length:var(--text-h2)] font-semibold">{t('title')}</h2>
        <p className="mt-4 max-w-2xl text-muted">{t('intro')}</p>

        <label className="mt-8 block max-w-md">
          <span className="sr-only">{t('filter')}</span>
          <input
            id="skills-filter"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('filterPlaceholder')}
            className="h-12 w-full rounded-md border border-border bg-surface px-3 text-foreground placeholder:text-faint focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          />
        </label>
        <p className="mt-2 text-sm text-faint" aria-live="polite">
          {matches ? t('matches', { count: matches.length }) : null}
        </p>

        <div className="mt-10 space-y-10">
          <div>
            <h3 className="text-sm font-semibold text-foreground">{t('professional')}</h3>
            <div className="mt-4 space-y-6">
              {PRO_GROUPS.map((group) => {
                const items = professional.filter((s) => s.group === group);
                if (!items.length) return null;
                const labelKey =
                  group === 'cicd-cloud'
                    ? 'cicd'
                    : group === 'mobile-tools'
                      ? 'mobile'
                      : group;
                return (
                  <div key={group}>
                    <p className="mb-3 text-xs uppercase tracking-wide text-faint">{t(labelKey)}</p>
                    <ul className="flex flex-wrap gap-2">{items.map(renderChip)}</ul>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-foreground">{t('ai')}</h3>
            <ul className="mt-4 flex flex-wrap gap-2">{ai.map(renderChip)}</ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-foreground">{t('personal')}</h3>
            <ul className="mt-4 flex flex-wrap gap-2">{personal.map(renderChip)}</ul>
          </div>
        </div>
      </div>
    </section>
  );
}
