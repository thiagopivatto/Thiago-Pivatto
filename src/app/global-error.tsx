'use client';

import { ErrorFallback } from '@/components/monitoring/ErrorFallback';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body style={{ background: '#07070b', color: '#f4ece6', margin: 0 }}>
        <ErrorFallback error={error} reset={reset} global />
      </body>
    </html>
  );
}
