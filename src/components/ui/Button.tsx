import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { useLocale } from 'next-intl';
import clsx from 'clsx';

type Variant = 'primary' | 'secondary' | 'ghost';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  href?: string;
  download?: string | boolean;
  external?: boolean;
  target?: '_blank';
  children: ReactNode;
};

const styles: Record<Variant, string> = {
  primary:
    'bg-accent-solid text-on-accent hover:bg-accent-solid-hover border border-transparent',
  secondary:
    'bg-transparent text-foreground border border-border-strong hover:border-accent hover:text-accent',
  ghost: 'bg-transparent text-muted hover:text-foreground border border-transparent',
};

function NewTabLabel() {
  const locale = useLocale();
  const label =
    locale === 'pt-br'
      ? '(abre em uma nova aba)'
      : locale === 'es'
        ? '(se abre en una nueva pestaña)'
        : '(opens in a new tab)';
  return <span className="sr-only"> {label}</span>;
}

export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { variant = 'primary', className, href, download, external, target, children, ...props },
  ref,
) {
  const classes = clsx(
    'ui-button inline-flex min-h-11 max-w-full items-center justify-center gap-2 rounded-md px-4 py-2 text-center text-sm font-medium transition-colors duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50',
    styles[variant],
    className,
  );

  if (href) {
    return (
      <a
        href={href}
        className={classes}
        download={download}
        {...(external || target === '_blank'
          ? { target: '_blank', rel: 'noopener noreferrer' }
          : {})}
      >
        {children}
        {external ? <NewTabLabel /> : null}
      </a>
    );
  }

  return (
    <button ref={ref} className={classes} {...props}>
      {children}
    </button>
  );
});