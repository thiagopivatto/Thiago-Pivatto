import type { Locale } from '@/lib/profile';
import { t as localize } from '@/lib/profile';
import type { Profile } from '@/lib/profile.schema';
import { CountUpValue } from '@/components/ui/CountUpValue';
import { BentoCard } from '@/components/ui/BentoCard';

export function ProofStrip({ locale, profile }: { locale: Locale; profile: Profile }) {
  return (
    <section aria-label="Highlights" className="container-page pb-4 sm:pb-6">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 sm:gap-2.5 lg:gap-3">
        {profile.highlights.map((item) => (
          <BentoCard key={item.id} className="!p-3 sm:!p-3.5 lg:!p-4">
            <p className="font-display text-lg font-bold tabular-nums tracking-tight text-foreground sm:text-xl lg:text-2xl">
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
