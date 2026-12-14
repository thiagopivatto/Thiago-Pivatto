import type { Locale } from '@/lib/profile';
import { t as localize } from '@/lib/profile';
import type { Profile } from '@/lib/profile.schema';
import { CountUpValue } from '@/components/ui/CountUpValue';

export function ProofStrip({ locale, profile }: { locale: Locale; profile: Profile }) {
  return (
    <section aria-label="Highlights" className="container-page pb-16">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {profile.highlights.map((item) => (
          <div
            key={item.id}
            className="rounded-lg border border-border bg-surface p-5 transition-colors duration-150 hover:border-[color-mix(in_srgb,var(--accent)_40%,transparent)]"
          >
            <p className="font-display text-3xl font-bold tabular-nums tracking-tight text-foreground lg:text-4xl">
              <CountUpValue value={item.value} />
            </p>
            <p className="mt-2 text-sm text-muted">{localize(item.label, locale)}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
