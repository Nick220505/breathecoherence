/** What the store sells before the tests start. No test changes it. */
export const catalog = {
  sacredGeometry: {
    id: 'sacred-geometry',
    name: 'Sacred Geometry',
    slug: 'sacred-geometry',
    description: 'Resin figures for meditation',
  },
  flowerEssences: {
    id: 'flower-essences',
    name: 'Flower Essence',
    slug: 'flower-essence',
    description: 'Natural preparations of flowers',
  },
};

export const seedOfLife = {
  id: 'seed-of-life',
  name: 'Seed of Life',
  priceCents: 2_200,
};

export const essences = [
  'Agrimony',
  'Aspen',
  'Beech',
  'Centaury',
  'Cerato',
  'Chicory',
  'Clematis',
].map((name) => ({ id: name.toLowerCase(), name, priceCents: 1_500 }));

export const soldOutEssence = {
  id: 'walnut',
  name: 'Walnut',
  priceCents: 1_500,
};
