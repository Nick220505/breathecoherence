import { RuleTester } from 'eslint';
import { describe, it } from 'vitest';

import { moduleLimits } from './module-limits';

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
  languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
});

const ordersFile = (file: string) => `/bc/src/features/orders/${file}`;

ruleTester.run('module-limits', moduleLimits, {
  valid: [
    {
      name: 'a service with its own repository',
      filename: ordersFile('service.ts'),
      code: `import { orderRepository } from './repository';`,
    },
    {
      name: 'a service with the service of another module',
      filename: ordersFile('service.ts'),
      code: `import { productService } from '@/features/products/service';`,
    },
    {
      name: 'a repository that joins the table of another module',
      filename: ordersFile('repository.ts'),
      code: `import { products } from '@/features/products/schema';`,
    },
    {
      name: 'layers in their direction',
      filename: ordersFile('types.ts'),
      code: `import { a } from './schema'; import { b } from './validators';`,
    },
    {
      name: 'support files of the module',
      filename: ordersFile('schema.ts'),
      code: `import { DEFAULT } from './constants';`,
    },
    {
      name: 'a database test that prepares the data of other modules',
      filename: ordersFile('repository.database.test.ts'),
      code: `import { paymentRepository } from '@/features/payments/repository';`,
    },
    {
      name: 'packages and files that are not of a module',
      filename: '/bc/src/lib/drizzle.ts',
      code: `import postgres from 'postgres'; export * from './repository';`,
    },
  ],
  invalid: [
    {
      name: 'a service with the repository of another module',
      filename: ordersFile('service.ts'),
      code: `import { productRepository } from '@/features/products/repository';`,
      errors: [
        {
          messageId: 'repositoryOfAnotherModule',
          data: { moduleName: 'products' },
        },
      ],
    },
    {
      name: 'the repository of another module with a relative path',
      filename: ordersFile('service.ts'),
      code: `import { productRepository } from '../products/repository';`,
      errors: [{ messageId: 'repositoryOfAnotherModule' }],
    },
    {
      name: 'a file on Windows',
      filename: String.raw`C:\bc\src\features\orders\service.ts`,
      code: `import { productRepository } from '@/features/products/repository.ts';`,
      errors: [{ messageId: 'repositoryOfAnotherModule' }],
    },
    {
      name: 'a page with a repository',
      filename: '/bc/src/app/[locale]/store/page.tsx',
      code: `import { productRepository } from '@/features/products/repository';`,
      errors: [{ messageId: 'repositoryOutsideService' }],
    },
    {
      name: 'another file of the module with its repository',
      filename: ordersFile('mappers.ts'),
      code: `import { orderRepository } from './repository';`,
      errors: [{ messageId: 'repositoryOutsideService' }],
    },
    {
      name: 'a repository that is exported or loaded later',
      filename: '/bc/src/lib/orders.ts',
      code: `export { a } from '@/features/orders/repository'; export * from '@/features/orders/repository'; import('@/features/orders/repository');`,
      errors: [
        { messageId: 'repositoryOutsideService' },
        { messageId: 'repositoryOutsideService' },
        { messageId: 'repositoryOutsideService' },
      ],
    },
    {
      name: 'a layer that imports the one above',
      filename: ordersFile('validators.ts'),
      code: `import { a } from './types';`,
      errors: [
        {
          messageId: 'layerAbove',
          data: { file: 'validators', importedFile: 'types' },
        },
      ],
    },
    {
      name: 'a repository that calls its service',
      filename: ordersFile('repository.ts'),
      code: `import { orderService } from '@/features/orders/service';`,
      errors: [{ messageId: 'layerAbove' }],
    },
  ],
});
