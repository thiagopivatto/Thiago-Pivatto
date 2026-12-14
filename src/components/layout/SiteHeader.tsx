'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Download, Menu, Moon, Sun, X } from 'lucide-react';
import { Link, usePathname } from '@/i18n/navigation';
import type { Locale } from '@/lib/profile';
import type { Profile } from '@/lib/profile.schema';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { LocaleSwitcher } from '@/components/ui/LocaleSwitcher';
import { Button } from '@/components/ui/Button';
import clsx from 'clsx';

const SECTIONS = [
  { id: 'experience', key: 'experience' as const },
  { id: 'case-studies', key: 'caseStudies' as const },
  { id: 'projects', key: 'projects' as const },
  { id: 'skills', key: 'skills' as const },
  { id: 'contact', key: 'contact' as const },
];

type Props = { locale: Locale; profile: Profile };

export function SiteHeader({ locale, profile }: Props) {
  const t = useTranslations('nav');
  const [scrolled, setScrolled] = useState(false);
  const [progress, setProgress] = useState(0);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string>('experience');
  const pathname = usePathname();
  const isHome = pathname === '/' || pathname === '';

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      setProgress(max > 0 ? window.scrollY / max : 0);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!isHome) return;
    const nodes = SECTIONS.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[];
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target?.id) setActive(visible.target.id);
      },
      { rootMargin: '-30% 0px -55% 0px', threshold: [0, 0.25, 0.5, 1] },
    );
    nodes.forEach((n) => observer.observe(n));
    return () => observer.disconnect();
  }, [isHome]);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  const cvHref = profile.basics.cvPdf;

  return (
    <header
      className={clsx(
        'sticky top-0 z-50 h-16 transition duration-200',
        scrolled
          ? 'border-b border-border bg-surface/80 shadow-[0_8px_30px_rgba(0,0,0,0.12)] backdrop-blur-[12px]'
          : 'border-b border-transparent bg-transparent',
      )}
    >
      <div className="container-page flex h-full items-center justify-between gap-4">
        <Link href="/" className="font-display text-lg font-bold tracking-tight text-foreground no-underline" aria-label="Thiago Pivatto">
          TP
        </Link>

        <nav className="relative hidden items-center gap-6 lg:flex" aria-label="Primary">
          {SECTIONS.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className={clsx(
                'relative py-1 text-sm no-underline transition-colors',
                active === item.id ? 'text-foreground' : 'text-muted hover:text-foreground',
              )}
              aria-current={active === item.id ? 'true' : undefined}
            >
              {t(item.key)}
              {active === item.id ? (
                <span className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-accent" />
              ) : null}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <LocaleSwitcher locale={locale} />
          <ThemeToggle />
          <Button
            href={cvHref}
            download="Thiago_Pivatto_Senior_QA_Engineer.pdf"
            variant="primary"
            className="hidden sm:inline-flex"
            onClick={() => {
              if (typeof window !== 'undefined') {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                (window as any).va?.('event', { name: 'cv_download' });
              }
            }}
          >
            <Download className="h-4 w-4" aria-hidden />
            {t('downloadCv')}
          </Button>
          <button
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-border lg:hidden"
            aria-label={open ? t('closeMenu') : t('menu')}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-transparent motion-safe:block"
        aria-hidden
      >
        <div className="h-full bg-accent transition-[width] duration-150" style={{ width: `${progress * 100}%` }} />
      </div>

      {open ? (
        <div className="fixed inset-0 top-16 z-40 bg-background/95 backdrop-blur-md lg:hidden" role="dialog" aria-modal="true">
          <nav className="container-page flex flex-col gap-2 py-8" aria-label="Mobile">
            {SECTIONS.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className="rounded-md px-3 py-3 text-lg text-foreground no-underline hover:bg-surface-subtle"
                onClick={() => setOpen(false)}
              >
                {t(item.key)}
              </a>
            ))}
            <Button
              href={cvHref}
              download="Thiago_Pivatto_Senior_QA_Engineer.pdf"
              className="mt-4"
            >
              <Download className="h-4 w-4" />
              {t('downloadCv')}
            </Button>
          </nav>
        </div>
      ) : null}

      {/* silence unused imports if tree-shaken oddly */}
      <span className="hidden">
        <Sun />
        <Moon />
      </span>
    </header>
  );
}
