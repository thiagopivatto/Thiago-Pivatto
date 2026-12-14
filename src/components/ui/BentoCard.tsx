import type { ReactNode } from 'react';
import clsx from 'clsx';

export function BentoCard({
  children,
  className,
  glow = false,
}: {
  children: ReactNode;
  className?: string;
  glow?: boolean;
}) {
  return (
    <div
      className={clsx(
        'bento-card relative overflow-hidden rounded-[var(--radius-lg)] border border-border bg-surface p-5 sm:p-6',
        'transition-[transform,border-color,box-shadow] duration-300 ease-[var(--ease-enter)]',
        'hover:-translate-y-0.5 hover:border-[color-mix(in_srgb,var(--accent)_45%,var(--border))]',
        'hover:shadow-[0_18px_50px_-28px_var(--glow)]',
        glow && 'shadow-[0_0_0_1px_color-mix(in_srgb,var(--accent)_18%,transparent),0_20px_60px_-36px_var(--glow)]',
        className,
      )}
    >
      {children}
    </div>
  );
}
