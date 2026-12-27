import Image from 'next/image';
import clsx from 'clsx';
import type { Org } from '@/lib/profile.schema';

type Props = {
  org: Org;
  size?: 16 | 40 | 56 | 72;
  mono?: boolean;
  className?: string;
  decorative?: boolean;
};

const SIZE_BOX: Record<NonNullable<Props['size']>, string> = {
  16: 'h-4 w-4 rounded-sm bg-transparent p-0',
  40: 'h-10 w-10 rounded-xl border border-border/60 bg-white p-1.5',
  56: 'h-14 w-14 rounded-2xl border border-border/60 bg-white p-2',
  72: 'h-[4.5rem] w-[4.5rem] rounded-2xl border border-border/60 bg-white p-2.5 shadow-sm',
};

const SIZE_PX: Record<NonNullable<Props['size']>, number> = {
  16: 32,
  40: 80,
  56: 112,
  72: 144,
};

/** Color logos on a light tile so brand colors stay visible on dark UI. */
export function OrgLogo({ org, size = 40, className, decorative = false }: Props) {
  const px = SIZE_PX[size];

  return (
    <span
      className={clsx(
        'inline-flex shrink-0 items-center justify-center',
        SIZE_BOX[size],
        className,
      )}
      title={org.name}
    >
      {org.logo ? (
        <Image
          src={org.logo}
          alt={decorative ? '' : org.name}
          width={px}
          height={px}
          sizes={`${size}px`}
          className="h-full w-full object-contain"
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
