import clsx from 'clsx';
import { getTranslations } from 'next-intl/server';
import type { Locale } from '@/lib/profile';
import { t as localize } from '@/lib/profile';
import type { Profile } from '@/lib/profile.schema';
import { CountUpValue } from '@/components/ui/CountUpValue';
import { BentoCard } from '@/components/ui/BentoCard';

export async function ProofStrip({ locale, profile }: { locale: Locale; profile: Profile }) {
  const common = await getTranslations({ locale, namespace: 'common' });
  return (
    <section aria-label={common('highlights')} className="container-page pb-4 sm:pb-6">
      <div className="highlight-grid grid grid-cols-2 gap-2 sm:grid-cols-6 sm:gap-2.5 lg:grid-cols-5 lg:gap-3">
        {profile.highlights.map((item, index) => (
          <BentoCard
            key={item.id}
            className={clsx(
              '!p-3 sm:!p-3.5 lg:col-span-1 lg:!p-4',
              profile.highlights.length === 5 && index >= 3 ? 'sm:col-span-3' : 'sm:col-span-2',
              profile.highlights.length % 2 === 1 && index === profile.highlights.length - 1 && 'max-sm:col-span-2',
            )}
          >
            <p className="font-display text-lg font-bold tabular-nums tracking-tight text-foreground sm:text-xl lg:text-xl xl:text-2xl">
              <CountUpValue value={item.value} />
            </p>
            <p className="mt-1.5 text-[11px] leading-snug text-muted sm:text-xs">
              {localize(item.label, locale)}
            </p>
          </BentoCard>
        ))}
      </div>
    </section>
  );
}
