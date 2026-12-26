import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { cacheLife } from 'next/cache';
import { ImageResponse } from 'next/og';
import { hasLocale } from 'next-intl';
import { getTranslations } from 'next-intl/server';

import { routing } from '@/i18n/routing';
import { COMPANY_NAME } from '@/lib/site';
import { SITE_LOGO_PATH } from '@/lib/site-metadata';

export const alt = COMPANY_NAME;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

interface ImageTexts {
  title: string;
  description: string;
}

interface OpenGraphImageProps {
  params: Promise<{ locale: string }>;
}

const drawImage = async ({ title, description }: ImageTexts) => {
  'use cache';
  cacheLife('max');

  const logo = await readFile(
    path.join(process.cwd(), 'public', SITE_LOGO_PATH),
    'base64',
  );
  const image = new ImageResponse(
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 72,
        width: '100%',
        height: '100%',
        padding: '0 88px',
        backgroundImage: 'linear-gradient(120deg, #faf5ff, #eff6ff)',
      }}
    >
      <div
        style={{
          width: 292,
          height: 300,
          backgroundImage: `url(data:image/png;base64,${logo})`,
          backgroundSize: '292px 300px',
        }}
      />
      <div
        style={{ display: 'flex', flexDirection: 'column', gap: 28, flex: 1 }}
      >
        <div
          style={{
            fontSize: 68,
            lineHeight: 1.15,
            letterSpacing: -1.5,
            color: 'transparent',
            backgroundImage: 'linear-gradient(90deg, #9333ea, #2563eb)',
            backgroundClip: 'text',
          }}
        >
          {title}
        </div>
        <div style={{ fontSize: 32, lineHeight: 1.45, color: '#52525b' }}>
          {description}
        </div>
      </div>
    </div>,
    size,
  );
  return image.arrayBuffer();
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function OpenGraphImage({
  params,
}: Readonly<OpenGraphImageProps>) {
  const { locale: requestedLocale } = await params;
  const locale = hasLocale(routing.locales, requestedLocale)
    ? requestedLocale
    : routing.defaultLocale;
  const t = await getTranslations({ locale, namespace: 'OpenGraphImage' });
  const image = await drawImage({
    title: t('title'),
    description: t('description'),
  });

  return new Response(image, { headers: { 'Content-Type': contentType } });
}
