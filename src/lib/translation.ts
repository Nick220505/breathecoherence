import { DeepLClient, type TargetLanguageCode } from 'deepl-node';
import { hasLocale, type Locale } from 'next-intl';

import { routing } from '@/i18n/routing';

const deeplApiKey = process.env.DEEPL_API_KEY;

if (!deeplApiKey) {
  throw new Error('DEEPL_API_KEY is not set in the environment variables');
}

const translator = new DeepLClient(deeplApiKey);

const deepLTargetLanguages: Record<Locale, TargetLanguageCode> = {
  en: 'en-US',
  es: 'es',
};

export async function translate(
  texts: string[],
  targetLocale: string,
): Promise<string[]> {
  if (!hasLocale(routing.locales, targetLocale)) {
    throw new Error(`Unsupported translation locale: ${targetLocale}`);
  }

  const deepLTargetLang = deepLTargetLanguages[targetLocale];
  const results = await translator.translateText(texts, null, deepLTargetLang);
  return results.map((result) => result.text);
}
