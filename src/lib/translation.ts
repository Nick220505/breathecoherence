import * as deepl from 'deepl-node';
import { hasLocale, type Locale } from 'next-intl';

import { routing } from '@/i18n/routing';

const deeplApiKey = process.env.DEEPL_API_KEY;

if (!deeplApiKey) {
  throw new Error('DEEPL_AUTH_KEY is not set in the environment variables');
}

const translator = new deepl.Translator(deeplApiKey);

const deepLTargetLanguages: Record<Locale, deepl.TargetLanguageCode> = {
  en: 'en-US',
  es: 'es',
};

export async function translate(
  text: string,
  targetLocale: string,
): Promise<string> {
  if (!hasLocale(routing.locales, targetLocale)) {
    throw new Error(`Unsupported translation locale: ${targetLocale}`);
  }

  const deepLTargetLang = deepLTargetLanguages[targetLocale];
  const result = await translator.translateText(text, null, deepLTargetLang);
  return result.text;
}
