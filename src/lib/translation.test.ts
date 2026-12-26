import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const { translateText, createClient } = vi.hoisted(() => ({
  translateText: vi.fn(),
  createClient: vi.fn(),
}));

vi.mock('deepl-node', () => ({
  DeepLClient: class {
    translateText = translateText;

    constructor(apiKey: string) {
      createClient(apiKey);
    }
  },
}));

const loadTranslate = async () => {
  const { translate } = await import('./translation');
  return translate;
};

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('DEEPL_API_KEY', 'test-key');
  translateText.mockImplementation(async (texts: string[]) =>
    texts.map((text) => ({ text: `${text} translated` })),
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe('translate', () => {
  test.each([
    { locale: 'en', targetLanguage: 'en-US' },
    { locale: 'es', targetLanguage: 'es' },
  ])(
    'translates to $targetLanguage and keeps the order of the texts',
    async ({ locale, targetLanguage }) => {
      const translate = await loadTranslate();

      expect(await translate(['Cube', 'Sphere'], locale)).toEqual([
        'Cube translated',
        'Sphere translated',
      ]);
      expect(createClient).toHaveBeenCalledExactlyOnceWith('test-key');
      expect(translateText).toHaveBeenCalledExactlyOnceWith(
        ['Cube', 'Sphere'],
        null,
        targetLanguage,
      );
    },
  );

  test('asks nothing for a language that the store does not have', async () => {
    const translate = await loadTranslate();

    await expect(translate(['Cube'], 'fr')).rejects.toThrow(
      'Unsupported translation locale: fr',
    );
    expect(translateText).not.toHaveBeenCalled();
  });

  test('says at once that its key is missing', async () => {
    vi.stubEnv('DEEPL_API_KEY', '');

    await expect(loadTranslate()).rejects.toThrow('DEEPL_API_KEY is not set');
  });
});
