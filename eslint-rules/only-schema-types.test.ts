import { RuleTester } from 'eslint';
import nextTs from 'eslint-config-next/typescript';
import { describe, it } from 'vitest';

import { onlySchemaTypes } from './only-schema-types';

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
  languageOptions: nextTs.find(({ languageOptions }) => languageOptions?.parser)
    ?.languageOptions,
});

ruleTester.run('only-schema-types', onlySchemaTypes, {
  valid: [
    {
      name: 'an import of types',
      code: `import type { Order } from '@/features/orders/schema';`,
    },
    {
      name: 'an import where every name is a type',
      code: `import { type Order, type OrderStatus } from './schema';`,
    },
    {
      name: 'values of other files',
      code: `import { ORDER_STATUSES } from './constants'; import { z } from 'zod';`,
    },
  ],
  invalid: [
    {
      name: 'a table',
      code: `import { orders } from '@/features/orders/schema';`,
      errors: [{ messageId: 'schemaValue' }],
    },
    {
      name: 'a value among types',
      code: `import { orderStatusEnum, type OrderStatus } from './schema';`,
      errors: [{ messageId: 'schemaValue' }],
    },
    {
      name: 'a schema that is only loaded',
      code: `import './schema';`,
      errors: [{ messageId: 'schemaValue' }],
    },
  ],
});
