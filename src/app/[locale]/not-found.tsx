import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';

export default async function NotFound() {
  const t = await getTranslations('notFound');

  return (
    <section className="container-page section-y">
      <h1 className="font-display text-[length:var(--text-h2)] font-semibold">{t('title')}</h1>
      <p className="mt-4 max-w-xl text-muted">{t('body')}</p>
      <ul className="mt-8 flex flex-wrap gap-4 text-sm">
        <li>
          <Link href="/#experience" className="text-accent">
            {t('experience')}
          </Link>
        </li>
        <li>
          <Link href="/#projects" className="text-accent">
            {t('projects')}
          </Link>
        </li>
        <li>
          <Link href="/#contact" className="text-accent">
            {t('contact')}
          </Link>
        </li>
        <li>
          <Link href="/" className="text-accent">
            {t('home')}
          </Link>
        </li>
      </ul>
    </section>
  );
}
