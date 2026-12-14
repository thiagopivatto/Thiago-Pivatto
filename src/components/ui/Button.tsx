import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import clsx from 'clsx';

type Variant = 'primary' | 'secondary' | 'ghost';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  href?: string;
  download?: string | boolean;
  external?: boolean;
  children: ReactNode;
};

const styles: Record<Variant, string> = {
  primary:
    'bg-accent text-on-accent hover:bg-accent-hover border border-transparent',
  secondary:
    'bg-transparent text-foreground border border-border-strong hover:border-accent hover:text-accent',
  ghost: 'bg-transparent text-muted hover:text-foreground border border-transparent',
};

export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { variant = 'primary', className, href, download, external, children, ...props },
  ref,
) {
  const classes = clsx(
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 text-sm font-medium transition-colors duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50',
    styles[variant],
    className,
  );

  if (href) {
    return (
      <a
        href={href}
        className={classes}
        download={download}
        {...(external
          ? { target: '_blank', rel: 'noopener noreferrer' }
          : {})}
      >
        {children}
        {external ? <span className="sr-only"> (opens in a new tab)</span> : null}
      </a>
    );
  }

  return (
    <button ref={ref} className={classes} {...props}>
      {children}
    </button>
  );
});
