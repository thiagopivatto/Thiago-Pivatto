import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  metadataBase: new URL('https://thiagopivatto.com'),
};

/** Root layout required by Next.js; locale layout owns html/body. */
export default function RootLayout({ children }: { children: ReactNode }) {
  return children;
}
