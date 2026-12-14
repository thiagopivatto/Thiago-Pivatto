'use client';

import { useEffect, useRef, useState } from 'react';

function parseValue(value: string): { prefix: string; number: number | null; suffix: string } {
  const match = value.match(/^(.*?)(\d+(?:\.\d+)?)(.*)$/);
  if (!match) return { prefix: value, number: null, suffix: '' };
  return {
    prefix: match[1] ?? '',
    number: Number(match[2]),
    suffix: match[3] ?? '',
  };
}

export function CountUpValue({ value }: { value: string }) {
  const parsed = parseValue(value);
  const [display, setDisplay] = useState(value);
  const ref = useRef<HTMLSpanElement>(null);
  const started = useRef(false);

  useEffect(() => {
    if (parsed.number === null) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDisplay(value);
      return;
    }

    const node = ref.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting || started.current) return;
        started.current = true;
        const target = parsed.number!;
        const start = performance.now();
        const duration = 900;
        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / duration);
          const eased = 1 - (1 - t) ** 3;
          const current = Math.round(target * eased);
          setDisplay(`${parsed.prefix}${current}${parsed.suffix}`);
          if (t < 1) requestAnimationFrame(tick);
          else setDisplay(value);
        };
        requestAnimationFrame(tick);
      },
      { threshold: 0.4 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [parsed.number, parsed.prefix, parsed.suffix, value]);

  return (
    <span ref={ref}>
      <span className="sr-only">{value}</span>
      <span aria-hidden>{display}</span>
    </span>
  );
}
