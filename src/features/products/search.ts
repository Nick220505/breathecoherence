import type { Product } from './schema';

const normalizeText = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();

export function matchesSearch(
  { name, description }: Pick<Product, 'name' | 'description'>,
  search: string,
): boolean {
  const searchedText = normalizeText(search);

  return [name, description].some((text) =>
    normalizeText(text).includes(searchedText),
  );
}
