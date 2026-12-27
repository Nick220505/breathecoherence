import { readFileSync } from 'node:fs';
import path from 'node:path';

import { getTableColumns, type Column, type Table } from 'drizzle-orm';
import { describe, expect, test } from 'vitest';

import { categories } from '../src/features/categories/schema';
import { products } from '../src/features/products/schema';
import handwrittenSpec from './openapi-schemas.json';

const specPath = path.resolve(import.meta.dirname, './openapi.json');
const referencePattern = /"\$ref":\s*"#\/([^"]+)"/g;

const columnSchemas: Record<string, object> = {
  string: { type: 'string' },
  number: { type: 'integer' },
  boolean: { type: 'boolean' },
  date: { type: 'string', format: 'date-time' },
};

const getColumnSchema = ({ dataType, notNull }: Column) => ({
  ...columnSchemas[dataType],
  ...(notNull ? {} : { nullable: true }),
});

const getTableSchema = (table: Table) => {
  const columns = Object.entries(getTableColumns(table));

  return {
    type: 'object',
    properties: Object.fromEntries(
      columns.map(([name, column]) => [name, getColumnSchema(column)]),
    ),
    required: columns.map(([name]) => name),
  };
};

const withoutColumn = (
  { properties, required, ...schema }: ReturnType<typeof getTableSchema>,
  column: string,
) => ({
  ...schema,
  properties: Object.fromEntries(
    Object.entries(properties).filter(([name]) => name !== column),
  ),
  required: required.filter((name) => name !== column),
});

const hasDefinition = (spec: unknown, reference: string) => {
  let node = spec;

  for (const key of reference.split('/')) {
    if (typeof node !== 'object' || node === null || !(key in node))
      return false;
    node = Reflect.get(node, key);
  }

  return true;
};

describe('OpenAPI specification', () => {
  test('every reference points to a definition', () => {
    const source = readFileSync(specPath, 'utf8');
    const spec: unknown = JSON.parse(source);
    const references = new Set(
      [...source.matchAll(referencePattern)].map(([, reference]) => reference),
    );

    expect(references.size).toBeGreaterThan(0);
    expect(
      [...references].filter((reference) => !hasDefinition(spec, reference)),
    ).toEqual([]);
  });

  test('the handwritten schemas have the columns of their tables', () => {
    expect(handwrittenSpec.components.schemas).toEqual({
      Category: getTableSchema(categories),
      Product: getTableSchema(products),
      PublicProduct: withoutColumn(getTableSchema(products), 'minStock'),
    });
  });
});
