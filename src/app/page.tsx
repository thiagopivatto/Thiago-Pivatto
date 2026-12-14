import { redirect } from 'next/navigation';

/** Fallback when edge middleware is skipped (e.g. UNC/Windows builds). */
export default function RootPage() {
  redirect('/en');
}
