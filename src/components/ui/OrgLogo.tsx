import Image from 'next/image';
import clsx from 'clsx';
import type { Org } from '@/lib/profile.schema';

type Props = {
  org: Org;
  size?: 16 | 40;
  mono?: boolean;
  className?: string;
};

export function OrgLogo({ org, size = 40, mono = true, className }: Props) {
  const box = size === 40 ? 'h-10 w-10 rounded-xl p-1.5' : 'h-4 w-4 rounded-sm p-0';

  return (
    <span
      className={clsx(
        'inline-flex shrink-0 items-center justify-center border border-border bg-surface',
        box,
        className,
      )}
      title={org.name}
    >
      {org.logo ? (
        <Image
          src={org.logo}
          alt={org.name}
          width={size}
          height={size}
          className={clsx(
            'object-contain',
            mono && 'opacity-70 grayscale transition duration-200 group-hover:opacity-100 group-hover:grayscale-0 group-focus-within:opacity-100 group-focus-within:grayscale-0',
          )}
        />
      ) : (
        <span
          aria-hidden
          className="flex h-full w-full items-center justify-center rounded-[inherit] bg-surface-subtle text-[10px] font-semibold text-accent"
        >
          {org.name
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0])
            .join('')
            .toUpperCase()}
        </span>
      )}
    </span>
  );
}
