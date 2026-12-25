import { getTranslations } from 'next-intl/server';

import { Card, CardContent } from '@/components/ui/card';

export async function FeaturesSection() {
  const t = await getTranslations('FeaturesSection');

  const features = [
    {
      id: 'geometry',
      icon: '🔮',
      title: t('geometry.title'),
      description: t('geometry.description'),
    },
    {
      id: 'essences',
      icon: '🌸',
      title: t('essences.title'),
      description: t('essences.description'),
    },
    {
      id: 'harmony',
      icon: '✨',
      title: t('harmony.title'),
      description: t('harmony.description'),
    },
  ];

  return (
    <section className="bg-white/5 py-24 backdrop-blur-xs dark:bg-black/20">
      <div className="container mx-auto px-4">
        <div className="reveal-on-scroll mb-16 space-y-4 text-center">
          <h2 className="text-3xl font-bold md:text-4xl dark:text-white">
            {t('title')}
          </h2>
          <div className="bg-brand-gradient mx-auto h-1 w-24 rounded-full" />
        </div>

        <div className="grid grid-cols-1 gap-8 px-4 md:grid-cols-3">
          {features.map((feature) => (
            <div key={feature.id} className="reveal-on-scroll">
              <Card className="border-brand-500/10 transform bg-white/5 shadow-lg backdrop-blur-xs transition-transform duration-300 hover:scale-105 dark:bg-white/5">
                <CardContent className="p-8 text-center">
                  <div className="mb-6 flex justify-center text-5xl">
                    {feature.icon}
                  </div>
                  <h3 className="text-brand-gradient mb-4 text-xl font-semibold">
                    {feature.title}
                  </h3>
                  <p className="text-muted-foreground leading-relaxed">
                    {feature.description}
                  </p>
                </CardContent>
              </Card>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
