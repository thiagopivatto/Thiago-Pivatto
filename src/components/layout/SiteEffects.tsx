'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { ArrowUp } from 'lucide-react';
import clsx from 'clsx';

const REVEAL_SELECTOR = [
  'main section .container-page > h2',
  'main .bento-card:not(.hero-card)',
  'main .effect-card',
  'main #education li',
  'main article > .space-y-10 > section',
].join(',');

export function SiteEffects({ backToTop }: { backToTop: string }) {
  const pathname = usePathname();
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const nav = navigator as Navigator & {
      deviceMemory?: number;
      connection?: { saveData?: boolean };
    };
    const limited =
      Boolean(nav.connection?.saveData) ||
      (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 4) ||
      (typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency <= 4) ||
      window.matchMedia('(max-width: 767px)').matches;
    const root = document.documentElement;
    if (limited) root.dataset.effects = 'reduced';

    const onVisibility = () => {
      if (document.hidden) root.dataset.pageHidden = 'true';
      else delete root.dataset.pageHidden;
    };
    onVisibility();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      delete root.dataset.effects;
      delete root.dataset.pageHidden;
    };
  }, []);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 600);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const main = document.getElementById('main');
    if (!main) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const touched = new Set<HTMLElement>();
    let observer: IntersectionObserver | undefined;
    let frame = 0;
    let activeCard: HTMLElement | null = null;

    const reveal = (el: HTMLElement) => {
      el.dataset.reveal = 'visible';
      observer?.unobserve(el);
    };

    const reset = () => {
      observer?.disconnect();
      touched.forEach((el) => {
        delete el.dataset.reveal;
        el.style.removeProperty('--reveal-delay');
      });
      touched.clear();
    };

    const setup = () => {
      reset();
      if (reduced.matches || !('IntersectionObserver' in window)) return;
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) reveal(entry.target as HTMLElement);
          }
        },
        { rootMargin: '0px 0px -24px 0px', threshold: 0 },
      );

      main.querySelectorAll<HTMLElement>(REVEAL_SELECTOR).forEach((el) => {
        // Nested cards animate with their parent.
        if (el.parentElement?.closest('[data-reveal]')) return;
        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight) return;
        const siblings = el.parentElement ? Array.from(el.parentElement.children) : [];
        const index = Math.max(0, siblings.indexOf(el));
        el.style.setProperty('--reveal-delay', `${(index % 4) * 70}ms`);
        el.dataset.reveal = 'pending';
        touched.add(el);
        observer?.observe(el);
      });
    };

    setup();

    const clearCard = () => {
      if (!activeCard) return;
      delete activeCard.dataset.spotlight;
      activeCard = null;
    };

    const onMove = (event: PointerEvent) => {
      if (
        reduced.matches ||
        !finePointer.matches ||
        event.pointerType !== 'mouse' ||
        document.documentElement.dataset.effects === 'reduced'
      ) return;
      const target = event.target instanceof Element ? event.target : null;
      const card = target?.closest<HTMLElement>('.bento-card, .effect-card') ?? null;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (card !== activeCard) clearCard();
        if (!card || !main.contains(card)) return;
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${event.clientX - rect.left}px`);
        card.style.setProperty('--my', `${event.clientY - rect.top}px`);
        card.dataset.spotlight = 'true';
        activeCard = card;
      });
    };

    const revealImmediately = (event: Event) => {
      if (!(event.target instanceof Element)) return;
      const el = event.target.closest<HTMLElement>('[data-reveal="pending"]');
      if (!el) return;
      // Keep the element stationary when the user interacts before it animates.
      el.dataset.reveal = 'instant';
      observer?.unobserve(el);
    };

    const onClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;

      const scheduling = event.target.closest<HTMLAnchorElement>('#schedule a');
      if (scheduling) {
        const url = new URL(scheduling.href);
        const params = new URLSearchParams(window.location.search);
        for (const key of ['utm_campaign', 'utm_source', 'utm_medium', 'utm_content', 'utm_term']) {
          const value = params.get(key);
          if (value && !url.searchParams.has(key)) url.searchParams.set(key, value);
        }
        scheduling.href = url.toString();
      }

      if (reduced.matches || document.documentElement.dataset.effects === 'reduced') return;
      const button = event.target.closest<HTMLElement>('a.ui-button, button');
      if (!button) return;
      const rect = button.getBoundingClientRect();
      const ripple = document.createElement('span');
      ripple.className = 'click-ripple no-print';
      ripple.setAttribute('aria-hidden', 'true');
      const x = event.detail === 0 ? rect.left + rect.width / 2 : event.clientX;
      const y = event.detail === 0 ? rect.top + rect.height / 2 : event.clientY;
      ripple.style.left = `${x}px`;
      ripple.style.top = `${y}px`;
      document.body.appendChild(ripple);
      window.setTimeout(() => ripple.remove(), 650);
    };

    const onPreference = () => {
      clearCard();
      setup();
    };

    main.addEventListener('pointermove', onMove, { passive: true });
    main.addEventListener('pointerleave', clearCard);
    main.addEventListener('focusin', revealImmediately);
    main.addEventListener('pointerdown', revealImmediately, true);
    document.addEventListener('click', onClick);
    document.addEventListener('auxclick', onClick);
    reduced.addEventListener('change', onPreference);

    return () => {
      cancelAnimationFrame(frame);
      reset();
      clearCard();
      main.removeEventListener('pointermove', onMove);
      main.removeEventListener('pointerleave', clearCard);
      main.removeEventListener('focusin', revealImmediately);
      main.removeEventListener('pointerdown', revealImmediately, true);
      document.removeEventListener('click', onClick);
      document.removeEventListener('auxclick', onClick);
      reduced.removeEventListener('change', onPreference);
    };
  }, [pathname]);

  return (
    <>
      <div className="site-background no-print" aria-hidden>
        <div className="ambient ambient-one" />
        <div className="ambient ambient-two" />
        <div className="ambient ambient-three" />
      </div>
      <button
        type="button"
        className={clsx('back-to-top no-print', showTop && 'is-visible')}
        aria-label={backToTop}
        title={backToTop}
        tabIndex={showTop ? 0 : -1}
        aria-hidden={!showTop}
        onClick={() => {
          const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
          document.getElementById('main')?.focus({ preventScroll: true });
        }}
      >
        <ArrowUp className="h-5 w-5" aria-hidden />
      </button>
    </>
  );
}
