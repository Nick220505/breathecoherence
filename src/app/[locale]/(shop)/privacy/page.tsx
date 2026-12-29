import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import { PageHeader } from '@/components/page-header';
import { Link } from '@/i18n/navigation';
import { getPageAlternates } from '@/lib/site-metadata';

const COLLECTED_DATA = [
  'account',
  'orders',
  'appointments',
  'security',
] as const;
const SERVICES = [
  'payments',
  'emails',
  'hosting',
  'chat',
  'passwords',
] as const;
const DETAILS = ['chat', 'browser', 'retention'] as const;

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = await getTranslations('PrivacyPage');

  return {
    title: t('title'),
    description: t('metadataDescription'),
    alternates: getPageAlternates(locale, () => '/privacy'),
  };
}

export default async function PrivacyPage() {
  const t = await getTranslations('PrivacyPage');

  return (
    <article className="page-container max-w-3xl space-y-10 py-10 sm:py-14">
      <PageHeader title={t('title')} description={t('introduction')} />
      <section className="space-y-3">
        <h2 className="text-2xl font-medium">{t('collected.title')}</h2>
        <ul className="list-disc space-y-2 pl-5 leading-relaxed">
          {COLLECTED_DATA.map((item) => (
            <li key={item}>{t(`collected.${item}`)}</li>
          ))}
        </ul>
      </section>
      <section className="space-y-3">
        <h2 className="text-2xl font-medium">{t('services.title')}</h2>
        <p className="leading-relaxed">{t('services.description')}</p>
        <ul className="list-disc space-y-2 pl-5 leading-relaxed">
          {SERVICES.map((service) => (
            <li key={service}>{t(`services.${service}`)}</li>
          ))}
        </ul>
      </section>
      {DETAILS.map((detail) => (
        <section key={detail} className="space-y-3">
          <h2 className="text-2xl font-medium">
            {t(`details.${detail}.title`)}
          </h2>
          <p className="leading-relaxed">
            {t(`details.${detail}.description`)}
          </p>
        </section>
      ))}
      <section className="space-y-3">
        <h2 className="text-2xl font-medium">{t('choices.title')}</h2>
        <p className="leading-relaxed">
          {t.rich('choices.description', {
            account: (chunks) => (
              <Link
                href="/account"
                className="underline underline-offset-4 hover:no-underline"
              >
                {chunks}
              </Link>
            ),
          })}
        </p>
      </section>
      <p className="text-muted-foreground text-sm">{t('updated')}</p>
    </article>
  );
}
