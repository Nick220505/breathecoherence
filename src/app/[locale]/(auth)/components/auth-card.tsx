import { useTranslations } from 'next-intl';

import { GeometryFigure } from '@/components/product-image/geometry-figure';

interface AuthCardProps {
  title: string;
  description: React.ReactNode;
  children: React.ReactNode;
}

export function AuthCard({
  title,
  description,
  children,
}: Readonly<AuthCardProps>) {
  const t = useTranslations('AuthCard');

  return (
    <div className="grid min-h-[calc(100dvh-4rem)] lg:grid-cols-2">
      <div className="flex justify-center px-4 py-12 sm:py-20 lg:items-center">
        <div className="enter-rise w-full max-w-sm space-y-8">
          <div className="space-y-2">
            <h1 className="text-3xl font-medium sm:text-4xl">{title}</h1>
            <p className="text-muted-foreground text-pretty">{description}</p>
          </div>
          {children}
        </div>
      </div>
      <div className="bg-brand-900 flex flex-col items-center justify-center gap-8 rounded-l-[2.5rem] p-12 max-lg:hidden">
        <div className="size-[min(32rem,55vh)]">
          <GeometryFigure productId="flower-of-life" />
        </div>
        <p className="font-heading max-w-md text-center text-2xl text-balance text-white">
          {t('tagline')}
        </p>
      </div>
    </div>
  );
}
