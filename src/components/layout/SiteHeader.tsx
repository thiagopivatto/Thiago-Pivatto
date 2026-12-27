'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Menu, X } from 'lucide-react';
import { Link, usePathname } from '@/i18n/navigation';
import type { Locale } from '@/lib/profile';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { LocaleSwitcher } from '@/components/ui/LocaleSwitcher';
import clsx from 'clsx';

const SECTIONS = [
  { id: 'experience', key: 'experience' as const },
  { id: 'case-studies', key: 'caseStudies' as const },
  { id: 'projects', key: 'projects' as const },
  { id: 'skills', key: 'skills' as const },
  { id: 'contact', key: 'contact' as const },
];

type Props = { locale: Locale };

export function SiteHeader({ locale }: Props) {
  const t = useTranslations('nav');
  const common = useTranslations('common');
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
    let frame = 0;
    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        onScroll();
      });
    };
    onScroll();
    window.addEventListener('scroll', schedule, { passive: true });
    return () => {
      window.removeEventListener('scroll', schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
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
    document.documentElement.style.overflow = open ? 'hidden' : '';
    return () => {
      document.documentElement.style.overflow = '';
    };
  }, [open]);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia('(min-width: 1024px)');
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const onResize = () => {
      if (desktop.matches) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    desktop.addEventListener('change', onResize);
    return () => {
      window.removeEventListener('keydown', onKey);
      desktop.removeEventListener('change', onResize);
    };
  }, [open]);

  const home = locale === 'en' ? '/' : `/${locale}`;
  const sectionHref = (id: string) => (isHome ? `#${id}` : `${home}#${id}`);

  return (
    <header
      className={clsx(
        'sticky top-0 z-50 h-16 transition duration-200',
        scrolled
          ? 'border-b border-border bg-surface/80 shadow-[0_8px_30px_rgba(0,0,0,0.12)] backdrop-blur-[12px]'
          : 'border-b border-transparent bg-transparent',
      )}
    >
      <div className="container-page flex h-full items-center justify-between gap-2 sm:gap-4">
        <Link href="/" className="inline-flex min-h-11 shrink-0 items-center font-display text-lg font-bold tracking-tight text-foreground no-underline transition-colors hover:text-accent" aria-label="TP — Thiago Pivatto">
          TP
        </Link>

        <nav className="relative hidden items-center gap-6 lg:flex" aria-label={common('primaryNav')}>
          {SECTIONS.map((item) => (
            <a
              key={item.id}
              href={sectionHref(item.id)}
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

        <div className="flex min-w-0 items-center gap-1 sm:gap-2">
          <LocaleSwitcher locale={locale} />
          <ThemeToggle />
          <button
            type="button"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-border transition-colors hover:border-accent lg:hidden"
            aria-label={open ? t('closeMenu') : t('menu')}
            aria-expanded={open}
            aria-controls="mobile-menu"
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
        <div id="mobile-menu" className="mobile-menu absolute inset-x-0 top-full z-40 h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain bg-background lg:hidden" role="dialog" aria-modal="true" aria-label={t('menu')}>
          <nav className="container-page flex flex-col gap-2 py-4 sm:py-8 [@media(max-height:500px)_and_(orientation:landscape)]:grid [@media(max-height:500px)_and_(orientation:landscape)]:grid-cols-2 [@media(max-height:500px)_and_(orientation:landscape)]:py-3" aria-label={common('mobileNav')}>
            {SECTIONS.map((item) => (
              <a
                key={item.id}
                href={sectionHref(item.id)}
                className="rounded-md border border-transparent px-3 py-3 text-lg text-foreground no-underline transition-colors hover:border-border hover:bg-surface-subtle active:bg-surface-subtle"
                onClick={() => setOpen(false)}
              >
                {t(item.key)}
              </a>
            ))}
          </nav>
        </div>
      ) : null}
    </header>
  );
}
