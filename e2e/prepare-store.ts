import { mkdirSync } from 'node:fs';

import { categories } from '@/features/categories/schema';
import { products } from '@/features/products/schema';
import { recreateTestDatabase } from '@/test/database/test-database';

import {
  catalog,
  essences,
  seedOfLife,
  soldOutEssence,
} from './support/catalog';
import { createUser, db } from './support/database';
import { staff } from './support/users';

const STOCK_FOR_EVERY_TEST = 5_000;

await recreateTestDatabase();

await db.insert(categories).values(Object.values(catalog));
await db.insert(products).values([
  {
    ...seedOfLife,
    description: 'A resin figure for meditation',
    stock: STOCK_FOR_EVERY_TEST,
    categoryId: catalog.sacredGeometry.id,
  },
  ...[...essences, soldOutEssence].map((essence) => ({
    ...essence,
    description: `Flower essence of ${essence.name}`,
    stock: essence === soldOutEssence ? 0 : STOCK_FOR_EVERY_TEST,
    minStock: 0,
    categoryId: catalog.flowerEssences.id,
  })),
]);
await createUser({ ...staff.admin, role: 'ADMIN' });
await createUser({ ...staff.employee, role: 'EMPLOYEE' });

mkdirSync('e2e/.auth', { recursive: true });
