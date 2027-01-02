# BreatheCoherence - Agent Instructions

> **Project:** BreatheCoherence - E-commerce Platform with AI Chatbot

---

## Stack

- **Framework:** Next.js 16 (App Router), React 19, TypeScript 7.x (strict mode)
- **Database:** PostgreSQL with Drizzle ORM 0.45+
- **Auth:** Better Auth (email/password, email OTP, admin plugin, database sessions)
- **Payments:** Stripe + PayPal
- **Email:** Resend
- **AI:** Google Gemini (via AI SDK)
- **Translations:** DeepL + next-intl
- **UI:** shadcn/ui on Base UI (`@base-ui/react`), with the New York look + Tailwind CSS v4
- **Forms:** React Hook Form + Zod validation (see [UI Components](#ui-components))
- **i18n:** next-intl (English + other languages)
- **Product photos:** Vercel Blob
- **Deployment:** Vercel

---

## Module Rules (MANDATORY)

Some modules have their own `AGENTS.md` with rules that are not repeated here. Read the file before changing anything in its row, even when the change is in another folder:

| File                              | Read it before changing                                                                   |
| --------------------------------- | ----------------------------------------------------------------------------------------- |
| `src/features/auth/AGENTS.md`     | Sign-in, sign-up, verification codes, sessions, roles, `src/auth.ts`, the `users` feature |
| `src/features/payments/AGENTS.md` | Checkout, orders, returns, refunds, Stripe, PayPal and their webhooks                     |
| `src/features/products/AGENTS.md` | Products, categories, product photos, the store pages and their saved catalog             |

A rule that only matters to one of these areas goes in its file. Each of these files has a `CLAUDE.md` next to it that contains only `@AGENTS.md`.

---

## Architecture Pattern (MANDATORY for all modules)

Every feature follows this layered architecture. Every module has a `service.ts`; the other files are created only when the module's domain requires them - never as empty placeholders (see [Module File Sets](#module-file-sets)):

```
src/
  features/[module]/
    schema.ts        ← Drizzle table definitions (pgTable) + base entity types ($inferSelect / $inferInsert) co-located after each table - only when the module owns tables
    validators.ts    ← Zod validation schemas (runtime values) + their inferred types (z.infer / z.input) - only when the module validates input of its own
    repository.ts    ← DB queries using Drizzle (import 'server-only') - only when the module queries the database
    service.ts       ← Business logic, orchestrates repository (import 'server-only') - always present
    types.ts         ← Enriched/derived types only (Pick/Omit/Partial, response shapes, interfaces, unions); imports base types type-only from ./schema - only when derived types exist
    errors.ts        ← Custom error classes for this module - only when the module throws errors of its own
    mappers.ts       ← Pure functions that convert one data shape into another - only when more than one file needs the same conversion

  app/api/[module]/
    route.ts         ← API Route Handler: requireUser() or requirePermission() (unless intentionally public), readBody(), call service, return NextResponse
    [id]/
      route.ts       ← Dynamic route (GET/PUT/DELETE by ID)

  app/[locale]/[module]/
    page.tsx         ← Server Component: calls SERVICE directly — never repository
    [id]/
      page.tsx       ← Detail view
    components/      ← Module-specific components
```

### Module File Sets

A module includes only the files its domain requires, and a file with nothing to hold is omitted rather than created empty. `service.ts` is the only file every module has:

- **`schema.ts`** - only when the module owns database tables. The `users` feature has none because Better Auth's `auth/schema.ts` owns the `users` table; `checkout` and `dashboard` own no tables at all.
- **`repository.ts`** - only when the module queries the database. `users` has one even though it doesn't own the table (Better Auth does); the modules that don't touch the database directly (`checkout`, `dashboard`, `taxes`) have none.
- **`validators.ts`** - only when the module validates input of its own. `checkout` has none because the route that drives it validates with `orders/validators`; `translations` validates nothing.
- **`types.ts`** - only when enriched/derived types exist. `categories` has one because the store needs `LocalizedCategory`, a category that keeps its default-language name next to the translated one.
- **`errors.ts`** - only when the module throws error classes of its own. `translations` and `dashboard` have none.
- **`mappers.ts`** - only when more than one file needs the same conversion between data shapes (see [Mappers](#mappers)). `orders` has one because the `orders` and `checkout` services both turn the checkout form into delivery details.

When a module doesn't own a table, its base entity types live in the owning module's `schema.ts`, and its `types.ts` imports them **type-only** from there (e.g. `users/types.ts` imports `User` from `auth/schema.ts`; `checkout/types.ts` imports `Order` from `orders/schema.ts`).

Beyond the layered set, a module may carry domain-specific support files (e.g. `orders/constants.ts`, `orders/status-transitions.ts`, `chat/prompts.ts`, `checkout/pricing.ts`).

Modules never depend on each other in a circle. A module that builds on another one calls its service, and never the other way around: `returns` uses `orders`, so `orders` never calls `returnService`. Code that several modules need and that belongs to none of them lives in `src/lib`: dates in Florida in `calendar.ts`, amounts in `money.ts` and the states of an address in `us-states.ts`. A repository may still join or update the tables of another module by importing its `schema.ts`. A write that belongs to the transaction of another module, such as moving stock or creating a refund, is a function that receives the transaction and lives in a `*-queries.ts` file of the module that owns the table: `products/stock-queries.ts` and `refunds/refund-queries.ts`.

### Schema, Validators & Types (MANDATORY file split)

Each module separates its **base entity types**, its **validation contract**, and its **domain model** across three files. This is the standardized convention for every feature module that has these files (see [Module File Sets](#module-file-sets)).

- **`schema.ts`** — Drizzle `pgTable` definitions AND the module's **base entity types**, co-located immediately after the table they derive from. A base entity type is derived directly from a table via the `$inferSelect` / `$inferInsert` shorthand with no further transformation. The base SELECT type is always declared; the base INSERT type is declared **only where it is actually consumed** (no "just-in-case" exports). `schema.ts` is the lowest layer and MUST NOT import anything (value or type) from its own module's `validators.ts` or `types.ts`. Base types derive from a table already declared in the file, so they add **no new imports**:

  ```typescript
  // src/features/products/schema.ts
  import {
    integer,
    pgTable,
    text,
    timestamp,
    varchar,
  } from 'drizzle-orm/pg-core';

  export const products = pgTable('products', {
    id: varchar('id', { length: 255 })
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    name: varchar('name', { length: 255 }).notNull(),
    description: text('description').notNull(),
    stock: integer('stock').notNull(),
    imageUrl: text('image_url'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  });

  export type Product = typeof products.$inferSelect;
  export type ProductInsert = typeof products.$inferInsert;
  ```

- **`validators.ts`** — the module's **contract file**. It holds all runtime Zod schema values (exported and private helper schemas, plus any validation-only support values a schema needs at runtime) AND the TypeScript types inferred directly from those schemas via `z.infer` / `z.input`. Each inferred type is declared **immediately after the schema it derives from**:

  ```typescript
  // src/features/products/validators.ts
  import { z } from 'zod';

  export const createProductSchema = z.object({
    name: z.string().min(1).max(255),
    description: z.string().min(1),
    stock: z.coerce.number().int().min(0),
    imageUrl: z.url().nullable(),
  });
  export type CreateProduct = z.infer<typeof createProductSchema>;

  export const updateProductSchema = createProductSchema.partial();
  export type UpdateProduct = z.infer<typeof updateProductSchema>;
  ```

- **`types.ts`** — enriched, composed & derived types only: DB-derived shapes (`Pick` / `Omit` / `Partial` over a base type), composed response shapes, plain interfaces, and string-union types. It contains **no Zod schemas, no `z.infer` / `z.input` aliases, and no base entity types** (`typeof table.$inferSelect` / `$inferInsert`). Base entity types live in `schema.ts`; `types.ts` imports them **type-only** from `./schema` (or from the owning module's `schema.ts` - see [Module File Sets](#module-file-sets)):

  ```typescript
  // src/features/products/types.ts
  import type { Product } from './schema';

  export type ProductSummary = Pick<Product, 'id' | 'name' | 'imageUrl'>;
  ```

**Dependency direction (one-way):** the chain flows `schema.ts → validators.ts → types.ts`. A lower layer MUST NEVER import from a higher one: `schema.ts` imports from neither `validators.ts` nor `types.ts`; `validators.ts` MUST NEVER import anything (value or type) from its own module's `types.ts`. Dependencies flow the other way only, expressed as **type-only** imports.

The layering chain is: `schema.ts → validators.ts → types.ts → mappers.ts → repository.ts → service.ts → routes / UI`, applied among the files a module actually has (see [Module File Sets](#module-file-sets)). ESLint reports a layer that imports one after it.

### Mappers

Functions that convert one data shape into another (e.g. a validated form into the columns of a table) and are needed by more than one file live in the module's `mappers.ts`. Never create a file named after the data it converts (e.g. `delivery-details.ts`).

- **Location:** the module that owns the target type. Services of other modules may import the mapper from there.
- **Naming:** `to[Target]`, after the type it returns, with an explicit return type (`toDeliveryDetails(...): DeliveryDetails`).
- **Pure:** no database access, no service or repository calls, no logging and no thrown errors. A mapper may rename, pick and normalize fields (trim text, turn blank text into `null`). Business rules stay in the service or in their own support file (e.g. `orders/status-transitions.ts`).
- **Imports:** only types, from `schema.ts`, `validators.ts` and `types.ts`.
- **Single use:** a conversion used by one file stays in that file as a private function (e.g. `buildPayerShippingAddress` in `payments/service.ts`).

```typescript
// src/features/orders/mappers.ts
import type { DeliveryDetails, ShippingAddress } from './types';

export function toShippingAddress({
  shippingAddress,
  shippingCity,
  shippingState,
  shippingZipCode,
}: Pick<
  DeliveryDetails,
  'shippingAddress' | 'shippingCity' | 'shippingState' | 'shippingZipCode'
>): ShippingAddress {
  return {
    address: shippingAddress,
    city: shippingCity,
    state: shippingState,
    zipCode: shippingZipCode,
  };
}
```

### Request Flow (all modules follow this pattern)

There are two entry points into the service layer. Server Components read data by calling services directly; Client Components read and mutate data by calling API routes. A Server Component MUST NOT `fetch` its own API routes. Authentication flows are the one exception: Client Components call Better Auth through `authClient` (see `src/features/auth/AGENTS.md`).

```
Server Component (page.tsx / layout.tsx)
  → authService.getSession() when the page is protected
  → Call service methods directly
    → Service Layer (see below)

Client Component ('use client')
  → fetch /api/module
    → API Route Handler (app/api/module/route.ts)
      → requireUser() or requirePermission() (Better Auth session), unless the endpoint is intentionally public
      → Check the user's permission when the operation is restricted
      → Validate request body with Zod safeParse
      → Call ONE service method with complete data
        → Service Layer (features/module/service.ts)
          → Orchestrates business logic
          → Calls repository methods  ← ONLY layer allowed to import repository
          → Calls other services if needed
            → Repository Layer (features/module/repository.ts)
              → Drizzle ORM queries
                → PostgreSQL
```

**Key Principle:** Route handlers are thin - they handle auth, validation, and call ONE service method. All business logic lives in the service layer.

**Strict Layer Isolation (MANDATORY):** Repositories MUST only be imported and called from service files (`features/*/service.ts`). Pages (`app/[locale]/*/page.tsx`), API route handlers (`app/api/*/route.ts`), and React components MUST NEVER import from `features/*/repository.ts`. If a page or route needs data that doesn't have a matching service method yet, add the method to the service first.

```typescript
// ❌ BAD: importing repository in a page or route handler
import { productRepository } from '@/features/products/repository';
const products = await productRepository.findAll();

// ✅ GOOD: add a service method and call that instead
import { productService } from '@/features/products/service';
const products = await productService.getAll(locale);
```

**Cross-module data:** When a service (e.g. `orderService`) needs data from another module (e.g. users), it should call the **other module's service**, not import the repository directly.

```typescript
// ❌ BAD: cross-module repository access from a service
import { userRepository } from '@/features/users/repository';

// ✅ GOOD: cross-module service-to-service call
import { userService } from '@/features/users/service';
```

**Cross-module table access:** A repository reads and writes only the tables its own module owns. Three exceptions are sanctioned:

- **Atomicity:** a write that must commit or roll back together with the transaction the repository already owns. `orderRepository.create` decrements `products.stock` for orders paid at a physical location and `orderRepository.executePaymentTransaction` for every other order, and both roll back when stock ran out; `returnRepository.resolve` restores the returned units when a return is approved and `orderRepository.cancelReservation` when a reserved order is cancelled. `returnRepository.resolve` and `orderRepository.cancelUnfulfilledPayment` also create the row in `refunds`, so a return is never approved without its refund. All of them run inside their own `db.transaction()`, and a service call cannot join a transaction, so moving these writes behind `productService` would break atomicity.
- **Limits per customer:** `orderRepository.create` and `appointmentRepository.createBooking` lock the row of the customer before they count its open orders or upcoming appointments. Without the lock, requests sent at once would all pass the limit.
- **Existence guards:** a single index-backed `$count` against another module's table that answers a boolean and returns no entity data. `userRepository.hasOrders`, `userRepository.hasUpcomingAppointments`, the locked count in `userRepository.changeRole`, `userRepository.hasAppointments`, `userRepository.hasReviewedReturns`, `productRepository.hasOrders` and `categoryRepository.hasProducts` guard deletions this way. Routing them through the owning service would add indirection without changing the query, and moving the `categories` guard into `productService` would also create a service dependency cycle (`products` already calls `categories`), as would calling `appointmentService` from `userService` (`appointments` already calls `users`).
- **Read-model joins:** read-only joined columns for display inside a single listing or detail query. `orderRepository` joins `users` for customer name/email and `products` for order item details, `productRepository` joins `categories`, and `refundRepository` joins `payments` to know where the money came from. Through services these would need a second query plus an app-side merge, or an N+1 fetch.

The `users` feature needs no exception of its own: it owns no schema and queries Better Auth's `users` table (`auth/schema.ts`) by design. Any other cross-module table access goes through the owning module's service, as above.

---

## Conventions

### Language & Documentation (MANDATORY)

- **English Only:** All documentation, comments, variable names, commit messages, and text within the platform (unless specifically dealing with i18n localization keys) MUST be in English. Do not write or maintain documentation in other languages.

### File Naming

- **All files:** kebab-case (`user-profile.tsx`, `product-card.tsx`, `format-date.ts`, `parse-stripe.ts`)
- **Pages:** kebab-case (`products/page.tsx`)
- **API routes:** kebab-case (`/api/products/route.ts`)
- **Dynamic route segments:** Always use `[id]` for dynamic parameters (e.g., `/api/products/[id]/route.ts`, not `[productId]`). The only catch-all route is Better Auth's `/api/auth/[...all]/route.ts`
- **Types:** PascalCase for interfaces/types only (`Product`, `Order`)
- **No `Client` suffixes in component/file names:** Do not append `Client` to React component names or filenames just because they are client components. Mark the file with `'use client'` and use the domain name instead (e.g., `chat-bot.tsx` with `ChatBot`, not `chat-bot-client.tsx` with `ChatBotClient`)

### Method Naming

- **Collection Retrieval:** Use `getAll` for methods that return a full list/collection in the **service layer** (e.g., `userService.getAll()`, `productService.getAll()`). Because service methods live inside a named service object (e.g. `userService`), the entity is already implied by the namespace — repeating it in the method name (`userService.getUsers()`) is redundant. Use a more specific name only when the query is filtered or scoped (e.g. `getByCategory`, `getOrdersInDateRange`). Do not use `list[Entity]` or `get[Entity]s`. In the **repository layer**, continue to use `findAll` or `findMany` as the standard pattern. The `find*` prefix is the convention for the data-access layer; `get*` is the convention for the service layer.
- **Method Ordering:** In both services and repositories, methods must be ordered sequentially following the standard CRUD lifecycle from safest to most destructive:
  1. **Read (Collections)**: `findAll`, `getAll`, `search...`
  2. **Read (Single)**: `findById`, `getById`
  3. **Create**: `create`, `create[Entity]`
  4. **Update**: `update`, `update[Entity]`
  5. **Delete**: `delete`, `deactivate[Entity]`, `softDelete`

### Code Style

- **Type and Value Imports:** When importing both values and types from the same module, combine them into a single import statement using inline `type` modifiers instead of writing two separate import lines. Likewise, when importing multiple types from the same module, combine them into a single `import type { TypeA, TypeB } from '...'` statement.

  ```typescript
  // ❌ BAD: Separate imports for a schema value and its inferred type from the same file
  import { createProductSchema } from '@/features/products/validators';
  import type { CreateProductInput } from '@/features/products/validators';

  // ✅ GOOD: Combined import using inline type
  import {
    createProductSchema,
    type CreateProductInput,
  } from '@/features/products/validators';
  ```

- **Exports:** Use named exports, NOT default exports. The only exceptions are files where Next.js or a tool requires a default export:
  - Next.js special files: `page.tsx`, `layout.tsx`, `template.tsx`, `default.tsx`, `loading.tsx`, `error.tsx`, `global-error.tsx`, `not-found.tsx`, `global-not-found.tsx`, and metadata files such as `sitemap.ts`, `robots.ts`, `opengraph-image.tsx`
  - `src/proxy.ts`, `src/i18n/request.ts`, and root config files (`next.config.ts`, `eslint.config.ts`, `drizzle.config.ts`, `prettier.config.ts`, `vitest.config.ts`, `vitest.database.config.ts`, `playwright.config.ts`, `openapi-gen.config.ts`)
  - Every other file, including every component in a `components/` folder, uses named exports. Route handlers use the named HTTP-method exports (`GET`, `POST`, ...).
- **Imports:** Group imports in this order, with a blank line between groups, and within each group, imports are sorted alphabetically by module path (both enforced by the `import-x/order` ESLint rule; shadcn-generated files under `src/components/ui` are exempt):
  1. Side-effect imports (`import 'server-only';`) and Node.js built-ins (`node:fs`, `node:path`)
  2. Third-party packages, with React and Next.js imports (`react`, `next`, `next/*`) first (`zod`, `drizzle-orm`, `next-intl`, `lucide-react`, ...)
  3. Absolute local imports (`@/...`)
  4. Relative imports (`./...`, `../...`)
- **Server Components:** Default for all pages unless client interactivity needed
- **Client Components:** Mark with `'use client'` directive at top
- **React Compiler:** `reactCompiler` is on, so React already remembers values and functions between renders in the browser. Write plain functions and values, without `useMemo`, `useCallback` or `memo`. The files that shadcn generates in `src/components/ui` keep theirs. The compiler skips a component that has `finally` or `throw` inside a `try`: it still works, only without that help. The component tests run without the compiler, so check forms and lists in the browser with a production build. A child that receives `form` as a prop or from `useFormContext` reads `errors`, `isValid` or `isSubmitting` with `useFormState({ control })`, never from `form.formState`, because the compiler keeps the first value it read.
- **Links and menus:** A link that looks like a button is `<Link className={cn(buttonVariants({ variant, size }))}>` (`cn` removes the classes that `size` replaces), never a `Button` that renders a link, because Base UI announces it as a button, and never a button inside a link. A link inside a menu is `<DropdownMenuLinkItem render={<Link />}>`. A trigger or a close button takes its look with `render={<Button />}`; there is no `asChild`. Base UI adds hidden elements next to an open trigger, so the container of a trigger leaves its space with `gap-*`, never with `space-x-*` or `space-y-*`. The trigger of a menu or dialog is the button itself, so it announces whether it is open.
- **Form errors:** Mark the field with `aria-invalid` and connect its message with `aria-describedby` (`TextField` already does it). An error that does not belong to a field has `role="alert"`. An error of the server that is about one field, like a name that is already in use, goes on that field with `form.setError`, and every other one goes on `root`.
- **Server-only code:** Add `import 'server-only'` at top of repository.ts and service.ts. It MUST be the side-effect import form `import 'server-only';`, never the bare string statement `'server-only';`. The bare string is just an inert expression statement — it does NOT load the `server-only` package and provides ZERO protection.

  ```typescript
  // ❌ BAD: inert string statement — does nothing, no protection
  'server-only';

  import { db } from '@/lib/drizzle';

  // ✅ GOOD: side-effect import — fails the build if imported client-side
  import 'server-only';

  import { db } from '@/lib/drizzle';
  ```

- **React Component Props:** ALL React components MUST use named interfaces for props (not inline types). This ensures consistency, better IDE documentation, easier refactoring, and future-proofing for adding props.

  ```typescript
  // ❌ BAD: inline props
  export function ChatBot({
    disabled,
    onSend,
  }: {
    disabled: boolean;
    onSend: (text: string) => void;
  }) {
    // ...
  }

  // ✅ GOOD: named interface for props
  interface ChatBotProps {
    disabled: boolean;
    onSend: (text: string) => void;
  }

  export function ChatBot({ disabled, onSend }: ChatBotProps) {
    // ...
  }
  ```

- **Props of pages and dynamic routes:** Use the types that Next.js writes from the folders, `PageProps<'/[locale]/store/product/[id]'>` and `RouteContext<'/api/products/[id]'>`. They need no import, and route groups like `(shop)` are left out of the address. A value of `searchParams` can be repeated in the address, so it can be a list: check that it is a text before using it, and never decode it again. `npm run type-check` writes these types first.
- **Async/await:** Always use async/await, never raw promises
- **Assign variables before returning:** In API routes and service methods, assign `await` results to variables before returning them. This improves debugging, readability, error handling, and maintainability.
- **No IIFE for async initialization:** Never use immediately-invoked function expressions `(async () => { ... })()` to wrap async calls inside pages or components. Declare a `let` variable and use a plain `try/catch` block instead.
- **Error handling:** Use try/catch in API routes, throw custom errors from services
- **Custom Error Messages:** Define the complete error message inside the custom error class constructor. In route handlers, return `{ error: error.message }` instead of hardcoding error strings in the catch block.
- **Single-line Exception Throws:** Use single-line statements without curly braces when throwing exceptions after simple condition checks (e.g., `if (!resource) throw new ResourceNotFoundError();`)
- **No underscore prefix on used variables:** Never prefix a variable or parameter with an underscore (`_`) if it is actually referenced in the code. Only use `_` prefix for truly unused destructured bindings or parameters.
- **Never throw in repository:** Repository methods must NEVER create or throw errors of their own. If a query might return nothing, return `undefined` or `null`. Errors from the database driver propagate untouched to the caller - never catch, wrap or swallow them. The only sanctioned try/catch blocks are the ones inside `orderRepository.executePaymentTransaction` and `orderRepository.create`, which convert the driver's `TransactionRollbackError` into a return value (`'insufficient-stock'` and `undefined`) and rethrow every other error with a bare `throw error`. Custom error classes are thrown by the service layer only.
- **Always top-level imports:** Never use dynamic `await import()` inside methods, hooks, or components. All imports must be at the top of the file as static ES module imports.
- **Never namespace-import React:** Never use `import * as React from 'react'`. Always destructure specific hooks and APIs directly.
- **React utility types:** When extending or referencing React utility types, use the `React.` namespace type directly instead of importing the utility type from `react`.
- **Redirects in Server Components:** Always use `return redirect(...)` (not `redirect(...)` followed by a separate `return`).
- **No comments:** Write self-documenting code with descriptive variable and function names instead of comments. The only exception is the mandatory OpenAPI JSDoc block above each API route handler (see [API Documentation](#api-documentation-mandatory)). Those blocks contain the annotation tags and nothing else.
- **No empty catch blocks:** Never use empty catch blocks (`catch {}`). Either handle the error appropriately or remove the try/catch.
- **Never suppress with ESLint ignore comments:** Never use `eslint-disable` or `eslint-disable-next-line` comments to silence errors or warnings. Always fix the root cause properly.
- **No type assertions or TypeScript suppressions:** Never use `as` type assertions (including `as unknown as`) or the `@ts-expect-error`, `@ts-ignore`, and `@ts-nocheck` comments. They tell the compiler to trust the code instead of checking it, so a later change can break at runtime without a type error. Let TypeScript prove the type instead: narrow with `===` comparisons, `in`, `typeof` or `instanceof` checks, validate unknown data with Zod, and annotate variables (`const order: Order = ...`). The only exceptions are `as const`, partial mocks in test files (`as never`), and files generated by the shadcn/ui CLI.

  ```typescript
  // ❌ BAD: the assertion hides whether params match the pathname
  const currentRoute = { pathname, params } as Parameters<
    typeof router.replace
  >[0];
  router.replace(currentRoute, { locale });

  // ✅ GOOD: narrowing lets TypeScript check each call
  if (pathname === '/store/product/[id]') {
    if (id) router.replace({ pathname, params: { id } }, { locale });
    return;
  }
  router.replace(pathname, { locale });
  ```

- **Always use Next.js Image component:** Never use raw `<img>` elements. Always import and use `Image` from `next/image`.
- **Variable naming for fetch responses:** Use descriptive names like `response` instead of abbreviations like `res`. Avoid generic names like `json`, `result`, or `item`.
- **Variable naming for parsed JSON:** Never use `data`, `json`, or generic terms when typing or declaring the result of `await response.json()`. Use a descriptive, domain-specific variable name.
- **No UI-specific duplicate types:** Never create custom frontend types mapped to API responses (e.g., `type ProductRow`, `type UserOption`) in components. Always import and use the exact shared type from the backend's `types.ts` file.
- **No UI suffixes in backend types:** Never name backend types (in `types.ts`) with UI-specific suffixes like `ListItem`, `Row`, or `Option`. Use the domain entity name directly.
- **Type sharing:** Share types between frontend and backend. Define response types in `types.ts` and use them in both API routes (`NextResponse.json<Type>()`) and frontend fetch calls for full type safety.
- **No inline API response types:** When typing `await response.json()` on the client, always import and use the exact shared type from the backend rather than defining inline anonymous object types.
- **No catch fallbacks for JSON parsing:** Never append `.catch(() => ({}))` or `.catch(() => [])` to `await response.json()`. Let JSON parsing errors throw naturally and bubble up to the outer `try/catch` block.
- **Function syntax:** Use arrow functions for functions defined inside components. Use function declarations for exported functions in separate files.
- **Unused parameters:** If a function parameter is unused and it is the only parameter, it must be removed entirely rather than being prefixed with an underscore.

### Database

- **Timestamps:** Every table MUST have `created_at` and `updated_at`. The only exception is Better Auth's `rate_limits` table, whose shape Better Auth owns
- **Migrations:** Run `npm run db:generate` after schema changes to create migration files. **NEVER run `npm run db:migrate` without user confirmation.**
- **A migration never breaks the version that is running:** Vercel changes the database first and builds the site after (`vercel.json`), so the old version works with the new tables until the build ends, or for longer when the build fails. A rollback in Vercel does not undo a migration either. Make a breaking change in two releases:
  1. Add the new column or table, nullable or with a default, and deploy the code that uses it. Copy the old data in the same migration when it is needed.
  2. In a later release, when no deployed version uses the old one, remove it or make the new one required.

  `src/test/database/migration-safety.test.ts` fails when a new migration removes, renames, requires or limits something in a table that already existed. When the deployed version no longer uses it, write the reason above the statement: `-- safe: nothing reads this column since the release of January 1`.

- **Role of the app:** the app may connect with a role that cannot change tables or edit `activity_logs` (`docs/database-roles.sql`), so only a migration changes a table, and a new table that nobody may edit needs its `REVOKE` there. That role stops a query after 30 seconds, a wait for a locked row after 10 and an open transaction that does nothing after 60, so never call an outside service inside a transaction. Every connection takes its address from `getVerifiedDatabaseUrl` in `src/lib/database-url.ts`, which checks the certificate of a remote database.
- **Schema location:** `src/features/[module]/schema.ts`
- **Schema pattern:** Use Drizzle's `pgTable`, `serial`, `varchar`, `timestamp`, etc.
- **Database tests:** A repository method that opens a transaction, takes a row lock or depends on a unique constraint MUST have a test in `repository.database.test.ts` that runs it concurrently. Run them with `npm run test:database` on a local database (never Neon: they erase every table). Shared helpers live in `src/test/database/`.
- **Browser tests:** `e2e/` follows every flow of the store, the account and the dashboard in a real browser. Run them with `npm run test:browser`, which prepares a local database, builds the app and starts it.
  - **New or changed flow:** add or update its test in the folder of its area. Keep combinations of data and small rules in Vitest.
  - **Import `test` and `expect` from `e2e/fixtures.ts`**, never from `@playwright/test`. It signs people in, creates products and stops every request that leaves the computer.
  - **Own data:** all tests run at the same time on one database. Each one creates the customers, products and orders it changes, and never expects an exact total or the first row of a table.
  - **Outside services** (Stripe, PayPal, Resend, DeepL, Gemini, Vercel Blob) are simulated in `e2e/services/`. A test asks for a failure with its data, like the emails in `settings.ts`, never with a shared switch.
  - **Find elements by role, label or text**, as a customer does, and never wait for a fixed time. The first action on a page goes inside `expect(...).toPass()`, because it may come before the page responds.
- **Coverage:** Vitest (`npm run test:coverage`) and the browser tests (`npm run test:browser:coverage`) must each cover 80% of statements, branches, functions and lines. CI fails below that. Never lower the minimum or exclude a file to pass.
- **Repository pattern:** Pass complete data objects to repository methods, rather than separate parameters
- **Insert conflicts:** For inserts that can violate a unique constraint, use `.onConflictDoNothing({ target: ... }).returning()` and let the repository resolve to `undefined`; the service layer maps that to its domain error (e.g. `ProductNameAlreadyExistsError`). Uniqueness checks before an update use a `findByName`-style lookup and compare ids.
- **Optional query params pattern:** When a repository method accepts a query/filter object whose fields are all optional, put the default `= {}` on the destructured parameter in the **repository** signature — not in the service.
- **Money as integer cents:** Store and pass monetary amounts as integer cents (`priceCents`, `totalCents`, `amountCents`) in the database, services, API payloads and components - never as floating-point dollars. Use `toCents` and `fromCents` for conversion and `formatMoney` / `centsToDecimalString` from `src/lib/money.ts` for display; never use `toFixed` for money.

### API Routes

- **Request type:** ALWAYS use `NextRequest` type for the request parameter (not `Request`)
- **Locale:** Route handlers read the locale with `getRequestLocale(request)` from `@/lib/locale`. `proxy.ts` does not choose a locale for `/api`, so `getLocale()` is unreliable there.
- **Authentication:** Call `requireUser()` or `requirePermission(...)` from `@/features/auth/request-user` first in every handler, unless the endpoint is intentionally public (see [Authentication & Authorization](#authentication--authorization))
- **Authorization:** After authenticating, check restricted operations with `hasPermission(session.user.role, { order: ['update-status'] })` from `@/features/auth/permissions`. Return 401 when there is no session and 403 when the permission is missing.
- **Validation:** Use Zod's `.safeParse()` method for request body validation
- **Zod string formats:** Use Zod 4's top-level string format validators like `z.url()` for URL fields. Do not use deprecated chained format methods like `z.string().url()`.
- **Validation:** Read the body with `readBody(request, schema)` and query parameters with `parseInput(input, schema)`, both from `@/lib/route-errors`. They answer 400 to a body that is not JSON and to data that is not valid, so never call `request.json()` in a route
- **Never rename error:** When destructuring Zod's `safeParse` result, never alias `error` to `parseError`. Use `error` directly.
- **Single service call:** Route handlers should call ONE service method only
- **Destructure in parameter signature:** When a service method receives a typed input object, destructure it directly in the parameter signature rather than with a `const` inside the body.
- **Pass `data` directly:** Do not destructure the validated Zod `data` object before passing it to a service. Pass it as-is and let the service unpack what it needs.
- **Type json() responses with variable annotations, not `as` assertions:** When typing the result of `await response.json()` or `await request.json()`, use a typed variable declaration or typed destructuring instead of a type assertion (`as`). This is one case of the general [no type assertions](#code-style) rule.
- **Error handling:** End every handler with `return toErrorResponse(error, { title, message, statuses })`. `statuses` lists the custom errors that the route expects under their HTTP status. Any other error is reported with `title` and answers 500 with `message`
- **Unexpected errors:** Report them with `reportError(title, error)` from `@/lib/error-alerts`, never with `console.error`. It logs the error and emails `ALERT_EMAIL` after the response, at most once a day per title. The email leaves out addresses and everything after the first line of the message, because a failed query lists its values there. Put no personal data in the title. Errors that nobody caught arrive through `onRequestError` in `src/instrumentation.ts`.
- **Success responses:** Return `NextResponse.json<Type>(data)` with 200 (default, omit status) or 201 (for creation).
- **Collection responses:** For collections that are NOT paginated, return arrays directly from the API (e.g., `NextResponse.json<Type[]>(items)`) instead of wrapping them in `{ data }`.
- **No content responses:** Use `new NextResponse(null, { status: 204 })` for operations that don't return data (like DELETE or void operations)
- **Error responses:** Return `NextResponse.json<ErrorResponse>({ error })` with appropriate status. Use the existing `ErrorResponse` type from `src/lib/types.ts`:

  ```typescript
  // src/lib/types.ts
  export interface ErrorResponse {
    error: string;
    details?: unknown;
    errorCode?: string;
  }
  ```

### Environment Variables

Every variable read in `src` is documented in `README.md` and listed with its purpose in `src/lib/environment.ts`, which `src/instrumentation.ts` checks when the server starts. `docs/readme-env.test.ts` fails when one is missing from either place.

### API Documentation (MANDATORY)

- **All API routes MUST have OpenAPI documentation:** Every API route handler (GET, POST, PUT, PATCH, DELETE) must include JSDoc annotations with `@openapi` tag for automatic OpenAPI specification generation.
- **JSDoc annotation pattern:** Use the following JSDoc pattern for all API route handlers:

  ```typescript
  /**
   * [Action] [Resource]
   * @description [Human-readable description]
   * @body [SchemaName] (for POST/PUT/PATCH)
   * @pathParams [paramName] (for dynamic routes)
   * @query [TypeName] (for query parameters read with parseInput)
   * @response [Status:ResponseType] (e.g., 201:Product or just Product)
   * @responseDescription [Optional description]
   * @openapi
   */
  ```

- **Type references:** `@body` and `@response` take exported **type names**, not Zod schema variable names. For request bodies, use the type inferred next to the schema in `validators.ts` (e.g. `@body CreateProduct`, not `@body createProductSchema`). For responses, use the base type from `schema.ts` or the derived type from `types.ts` (e.g. `@response Product`, `@response ProductSummary[]`).
- **No inline types:** Never use inline `z.infer<typeof schema>` in JSDoc annotations. Use the exported type names.
- **Dynamic routes:** Use the `@pathParams` tag (not `@param`) for routes with `[id]` or other dynamic segments
- **Status codes:** Prefix the response type with its status code when it is not 200 (`@response 201:Product` for creation, `@response 204` for no content)
- **Public endpoints:** State that the endpoint is public in its `@description`
- **Handwritten schemas:** `next-openapi-gen` cannot read the columns of a Drizzle table. It also leaves out a type that another type uses in `Pick` or `Omit` before a route returns it, and it describes `Category` with the fields of `categorySchema` because of the name. Write such a type in `docs/openapi-schemas.json`, which replaces the generated one. `docs/openapi.test.ts` fails when it differs from its table or when `public/openapi.json` has a reference without a definition.
- **Build integration:** OpenAPI spec is automatically generated during build (`npm run build`) to `docs/openapi.json`. It stays outside `public` so production does not serve it, and `/api-docs` shows it during development only
- **Documentation UI:** Access the interactive API documentation at `/api-docs` (Scalar UI)
- **Example:** See [Standard API Route Pattern](#standard-api-route-pattern) below. In the codebase, `src/app/api/categories/route.ts` and `src/app/api/categories/[id]/route.ts` follow the documentation pattern.

### Internationalization (i18n)

- **All user-facing strings:** Must be in `src/messages/[locale].json` files
- **Usage:** Import `useTranslations` from `next-intl` in components
- **No prop drilling translations:** Each component must call `useTranslations` directly. Never pass translation objects or strings as props from parent to child.
- **Namespace matches the component name:** The namespace passed to `useTranslations` / `getTranslations` MUST be the exact name of the component that calls it (`OrderStatusTooltip` uses `useTranslations('OrderStatusTooltip')`; a page component such as `AccountPage` uses `getTranslations('AccountPage')`). Never borrow a parent's or sibling's namespace. If two components need the same string, each gets its own key under its own namespace.
- **Emails:** Templates in `src/components/email-templates/` are async functions that take a `locale` prop and translate with `getTranslations({ locale, namespace })`. The explicit locale is required because route handlers send them, outside a localized page. Each template file also exports the async function that builds its translated subject. Better Auth codes use the `x-locale` header that `authClient` adds to every request, order routes use `getRequestLocale(request)`, appointment emails use the language stored in `users.locale` (updated on every sign-in, on every appointment change, and by `LocaleSaver` in the header when a signed-in person uses the site in another language), and the Stripe webhook uses the `locale` saved in the payment intent metadata.
- **Locale type:** `src/global.ts` registers the locales from `src/i18n/routing.ts` with next-intl, so `Locale` from `next-intl` is `'en' | 'es'`. Use it for parameters and props that need one of those locales, never a hand-written union.
- **Locale routing:** All pages under `/[locale]/` directory
- **Translation system:** The platform uses DeepL for automatic translation with a fallback system
- **Match placeholder names to variable names:** ICU message placeholders in translation strings should match the variable name used in the component.
- **Statically readable keys:** Pass translation keys as string literals (`t('title')`) or template literals with a fixed prefix (``t(`status.${order.status.toLowerCase()}`)``). The only other allowed form is an API error code checked with `t.has(errorCode)` before `t(errorCode)`, and its key MUST be the name of an error class in `src/features/*/errors.ts`. Better Auth error codes (`error.code` from `authClient`) are translated under an `errors.` prefix: check ``t.has(`errors.${error.code}`)`` before ``t(`errors.${error.code}`)``. Never pass a key through a variable or constant.
- **Precompiled messages:** `precompile` in `next.config.ts` compiles the messages during the build, so the browser does not download the code that reads them. It is still experimental in next-intl and `t.raw` does not work with it.
- **Messages test:** `src/messages/messages.test.ts` (run by `npm test`) fails when `en.json` and `es.json` don't have the same keys, a translation is empty, a key uses different placeholders across locales, code uses a key that doesn't exist, or a key in `en.json` isn't used anywhere. Delete unused keys from both locales instead of leaving them behind.

### Navigation & Routing

This app uses next-intl's internationalized routing with localized pathnames. The routing configuration lives in `src/i18n/routing.ts` and all navigation primitives MUST be imported from `@/i18n/navigation`:

- **Link**: Use `Link` from `@/i18n/navigation` (never `next/link`)
- **redirect**: Use `redirect` from `@/i18n/navigation` (never `next/navigation`)
- **useRouter**: Use `useRouter` from `@/i18n/navigation` (never `next/navigation`)
- **usePathname**: Use `usePathname` from `@/i18n/navigation` (never `next/navigation`)

These hooks automatically handle locale-specific pathnames (e.g., `/login` → `/iniciar-sesion` in Spanish).

The `no-restricted-imports` ESLint rule in `eslint.config.ts` enforces this for `next/link` and for `redirect`, `useRouter`, and `usePathname` from `next/navigation`.

The following hooks from `next/navigation` are still used correctly as they have no i18n equivalent:

- `useSearchParams`
- `useParams`
- `notFound`

All route pathnames must be registered in `src/i18n/routing.ts` under the `pathnames` map before using them with the typed `Link` component.

### UI Components

- **shadcn/ui:** Use components from `@/components/ui`. They are our own code, with our own changes (pill buttons, the `icon-sm` size, translated close labels, `Field` spacing). To add or update one, look at it first with `npx shadcn@latest add <component> --diff` and bring over only what is needed, importing `cn` from `@/lib/utils`. Never run `shadcn apply` or `shadcn add --overwrite`: they replace those changes. The components use Base UI with the classes of the old `new-york` style, so bring over the behavior of a new version and keep our classes. Do not add Radix.
- **Icons next to text:** Leave the space to the container, never to the icon: no `mr-2` on it. `Button` already sets the size and the space of its icons, so inside one write just `<Plus />`. Anywhere else, put `gap-2` on the container and `size-4` on the icon.
- **Loading spinners:** Use `<Spinner />` from `@/components/ui/spinner`, never an icon with `animate-spin`. It is silent for screen readers because the text next to it already says what is happening. When there is no visible text, add `role="status"` and a translated `aria-label`. Change its size with `size-*`, not with `h-*` and `w-*`. Do not give it a margin (`mr-2`): `Button` already leaves a gap between its children, and any other container uses `gap-2`.
- **Loading texts:** the spinner already shows that something is in progress, so the text next to it does not end in three dots: `Saving`, not `Saving...`. A button or a message that says it is working always shows a `Spinner`. Choose the content of the button with a single check, `{isPending ? (<><Spinner />{t('saving')}</>) : t('save')}`, never one check for the spinner and another for the text. Three dots are only for text that is cut and for the hint of an empty field, like the one of the chat.
- **Animations:** they are plain CSS, with the utilities of `src/app/globals.css`. The project has no animation library, do not add one: CSS shows the content before the scripts load. Every animation does nothing for people who prefer reduced motion (`motion-safe:`).
  - Content that is visible when a page opens: `enter-rise`, `enter-zoom`, with `animation-delay-*` to go one after another.
  - Content further down a page does not animate: it is ready when the visitor arrives.
  - Something that leaves the page, like the chat window or a product removed from the cart: give it `leave-zoom` or `leave-collapse` and call `await playLeaveAnimation(ref.current)` from `@/lib/leave-animation` before the change of state that removes it.
  - Something that Base UI closes, like a dialog or a menu: `data-closed:animate-out` always goes with `data-closed:fill-mode-forwards`. Without it, the part that finishes first is shown again until the other parts finish, which is seen as a flash. Give the background the same duration as the panel.
- **Focus after a form reset:** when the code calls `form.setFocus()` after `form.reset()`, pass `{ keepFieldsRef: true }` to the reset. A reset forgets the inputs, and with React Compiler they may not register again until something else redraws them, so the focus is lost.
- **Code that few visitors use:** something that every page includes but only some people open, like the chat, loads its code with `import()` on the first click, as in `src/app/[locale]/components/chat-bot/index.tsx`. Start the download when the pointer or the keyboard focus reaches the button, show a `Spinner` in the button while it loads, and show a message if the download fails.
- **Empty states:** When a page, a section or a panel has nothing to show, use `Empty` from `@/components/ui/empty`, with an icon in `EmptyMedia` and the next step in `EmptyContent` when there is one. Put the heading tag inside `EmptyTitle` when it is the title of the page or the section. An empty table or chart keeps its one-line message.
- **Native selects:** Use `NativeSelect` from `@/components/ui/native-select`, never a plain `<select>`. For a styled list use `Select`.
- **Icons:** Use `lucide-react` (already installed)
- **Styling:** Tailwind CSS v4 utility classes
- **Page layout:** A page starts with `PageHeader` (title, description and the main action) from `src/components` inside `page-container`, the utility with the width and the side space of every storefront page. A page below another one shows `Breadcrumbs` instead of a "back" button. Error and not-found pages use `StatusPage`.
- **Dashboard layout:** `DashboardMarker`, in the root layout, adds `data-dashboard` when the address is one of the dashboard, which hides the footer and the chat there. Never let the layout look for something inside a page (`has-*`, `querySelector`): the pages that people leave stay hidden in the document, so it is still found from the next page. A page is a `PageHeader` followed by cards, a single figure is a `StatCard`, and a page with one table uses `TablePageLoading` from `src/components` while it loads. The buttons of a table row are `variant="ghost" size="icon-sm"`, so the main action of the page stands out.
- **Fonts:** `src/lib/fonts.ts` loads them. Headings and big figures use `font-heading`, which `h1` to `h4` already have, and everything else `font-sans`. Figures in a column or that change in place are `tabular-nums`.
- **Brand colors:** `src/app/globals.css` defines them once: `brand-*` (violet-blue today), `brand-accent-*` (leaf green today) and `pollen` (the gold of small details on a dark brand surface). Use those names, never `purple-*` or `blue-*`. The design has no gradients: a strong section is a flat `bg-brand-900` or `bg-brand-accent-900` surface. A text or an icon of the brand color on the background is `text-brand`, which is lighter in dark mode; `primary` is for filled buttons and badges. To change the brand, edit that block together with `--brand`, `--primary` and `--ring` in the same file, and the `brand` color in `src/components/email-templates/email-layout.tsx`, because emails cannot read the stylesheet.
- **Other colors:** use the names of `src/app/globals.css`, never `gray-*`, `red-*`, `green-*`, `amber-*`, `yellow-*` or `orange-*`, which are hard to read in one of the two modes. Secondary text is `text-muted-foreground`, an error is `text-destructive`, and a box or a cell is `bg-success text-success-foreground` or `bg-warning text-warning-foreground`. Those two `-foreground` colors also work alone, for a text or an icon without a box. ESLint reports the others, except in the emails.
- **Forms:** React Hook Form + Zod validation. Always use React Hook Form for form state, validation wiring, submission handling, and field values. Do not manage form fields manually with `useState`.
- **Form fields:** A field with one line of text, a number or a date is `TextField` from `src/components`, which already connects the label, the help text and the message. A password is a `TextField` with `type="password"`, and always says in `autoComplete` whether it is the `current-password` or a `new-password`. Every other field uses `Controller` with `Field`, `FieldLabel` and `FieldError` from `@/components/ui/field`. When a rule compares two fields, the one without the message names the other in `deps` (`rules={{ deps }}` in a `Controller`), so correcting either of them updates the message. Do not add shadcn's older `form` component (`FormField`, `FormItem`) again. `Field` does not connect the message to the control by itself, so always add the ids:

  ```tsx
  <Controller
    control={form.control}
    name="reason"
    render={({ field, fieldState }) => (
      <Field data-invalid={fieldState.invalid}>
        <FieldLabel htmlFor="return-reason">{t('reason')}</FieldLabel>
        <Textarea
          {...field}
          id="return-reason"
          aria-invalid={fieldState.invalid}
          aria-describedby={
            fieldState.invalid ? 'return-reason-error' : undefined
          }
        />
        <FieldError id="return-reason-error" errors={[fieldState.error]} />
      </Field>
    )}
  />
  ```

- **Shared form pieces:** `FormError` shows the error of the whole form (`form.formState.errors.root?.message`), `TextField` is a field with its label and message, and `CodeInput` asks for the 6-digit code. They are in `src/components`. The sign-in pages use `AuthCard` from `src/app/[locale]/(auth)/components` for the title, the frame and the picture beside the form. It has no hint inside an empty field: the label already says what goes there.
- **Toasts:** Use `sonner` for notifications
- **Dialogs:** Use `Dialog` from `@/components/ui/dialog`. A question that cannot be undone uses `AlertDialog`, which a click outside does not close. A dialog about one item of a list gets it from `useDialogItem` in `src/components`, which keeps the item until the dialog has finished closing. Never remove an open dialog from the page (`{item && <Dialog open />}` with `item` set to `null` on close): that cuts its closing animation. Give a dialog with a form the `id` of the item as `key`
- **Selects:** Give `Select` an `items` list of `{ value, label }` and build its options from the same list. Without it, the closed select shows the value and not its label. An empty `value` is `null`, never `''`: with an empty text, Base UI sends `null` to the form when the options change. A closed list stays hidden in the page, so a browser test that opens another list first waits until the `listbox` is hidden.
- **Charts:** Recharts inside `ChartContainer`, with `ChartTooltipContent` and `ChartLegendContent` from `@/components/ui/chart`. Use `var(--primary)` for one series and the `--chart-*` colors for several
- **Component organization:** Use `index.tsx` pattern - main component in `index.tsx`, child components in the same folder. A page whose `components` folder holds a single main component does not need another folder inside it.
- **Hooks of a component:** When loading data or sending requests makes a component hard to follow, move that part to a `use-*.ts` file next to it. A hook cannot call `useTranslations`: it returns the data and the error code, and the component chooses the text. `useCheckoutPayment` and `useOrderReceipt` show the pattern.
- **Create and edit dialogs:** When both have the same fields, write one dialog that edits when it receives the entity and creates otherwise (`ProductFormDialog`, `CategoryFormDialog`). When their fields differ, keep two dialogs and share the common fields (`UserFormFields`).
- **Closing after a change:** after a change that ends in `router.refresh()`, close the dialog in the same `startTransition`, after the `await`, so the old data never shows. Reset the form there too, and keep the submit button disabled until the transition ends.
- **Delete dialogs:** use `ConfirmDeleteDialog` from `src/components`. It asks for the confirmation and waits; the dialog of each entity sends the request and shows the result.
- **Error pages:** `src/app/[locale]/error.tsx` covers the whole site and `dashboard/error.tsx` every dashboard page. Add another `error.tsx` only when a page needs a different way out, like the one of a product, which goes back to the store. The button calls `retry`, which asks the server again; `reset` only draws the same failure again.
- **Component collocation:** Place components close to where they are used, in the `components` folder next to the page where they are used.
- **Repeated requests:** a component that asks the server on an interval uses `refreshWhileVisible` from `src/lib/refresh-while-visible.ts`, so hidden tabs stop asking.
- **Long tables:** the orders and users pages load one page of rows with `getPage` and show `TablePagination`. A new list that grows with the store does the same.
- **One component per file:** Each component MUST be in its own file
- **Helper functions:** A function that needs the props, state or texts of its component is an arrow function inside it. A pure function that more than one file needs is exported once and imported, never copied: from `src/features/[module]` when it belongs to a module, or from `src/lib` when it is general. Before writing one, look for it there: `formatHour` and the calendar functions are in `src/features/appointments/dates.ts`, `formatCalendarDate`, `formatMonth`, `formatShortDay`, `formatWeekday` and `formatDate` in `src/lib/format-date.ts`, and the money functions in `src/lib/money.ts`.
- **No inline type imports:** Never use `import('module').Type` as an inline type reference. Always import the type statically at the top of the file using `import type { ... } from 'module'`
- **Export named types from `validators.ts`:** Never write `z.infer<typeof schema>` inline inside a component. Instead, rely on the named inferred type co-located with the schema in `features/[module]/validators.ts` and import it in the form component.

  ```typescript
  // ❌ BAD: inline z.infer type in the component
  const form = useForm<z.infer<typeof createProductSchema>>({ ... });

  // ✅ GOOD: declare the named type beside its schema in validators.ts and import it
  // features/products/validators.ts
  export const createProductSchema = z.object({ ... });
  export type CreateProduct = z.infer<typeof createProductSchema>;

  // components/product-form-dialog.tsx
  import {
    createProductSchema,
    type CreateProduct,
  } from '@/features/products/validators';
  const form = useForm<CreateProduct>({ ... });
  ```

---

## Security Rules

### Authentication & Authorization

- **Protected by default:** Every API route handler must call `requireUser()` or `requirePermission(...)`, unless it falls into one of the intentionally public categories below
- **Intentionally public endpoints:** Only these may skip `requireUser()`, and each must say it is public in its OpenAPI `@description`:
  - Read-only catalog endpoints (e.g. `GET /api/products`, `GET /api/categories`)
  - Better Auth's handler (`/api/auth/[...all]`), which authenticates and authorizes each of its own endpoints
  - The AI chat endpoint (`/api/chat`)
  - Script policy reports (`/api/script-policy-reports`), sent by browsers. It only writes a log line.
  - Third-party webhooks (`/api/stripe/webhooks`, `/api/paypal/webhooks`). These MUST verify the provider's signature instead of a session.
  - Scheduled jobs (`/api/cron/*`, listed in `vercel.json`). These MUST verify the `CRON_SECRET` bearer token with `rejectUnauthorizedCron` from `@/lib/cron-auth` instead of a session, and do their work inside `jobService.run(name, job)`, which records the run and reports the jobs that are late. Add a new one to `JOB_MAX_HOURS` in `src/features/jobs/constants.ts`; a test compares that list with `vercel.json`.
- **Public is not unvalidated:** Public endpoints still validate all input with Zod (webhooks: signature verification first, then payload validation)
- **Permission checks:** Never decide what a person may do by comparing the name of the role. Ask `hasPermission(role, permissions)`, on the server and in the browser, about the exact action (`product: ['delete']`). What each role may do is written once, in `src/features/auth/permissions.ts`. Call `hasPermission` where the answer is used: save it in a variable only when the same answer is needed more than once. Comparing the role is right only when it says who the person is, such as showing the customer's side of a notice. A permission does not replace the check of the owner: an order also has to belong to the customer who asks for it.
- **New restricted action:** add it to `accessControl`, give it to the roles that need it, and add it to `permissions.test.ts`. Add the endpoint to `src/app/api/access.test.ts`, or the page to `dashboard/access.test.tsx`: they try every role.
- **User isolation:** Database queries should filter by user ID where applicable
- **Authentication:** Better Auth handles authentication, database sessions, email verification, password resets and admin user management

### Data Handling

- **Sensitive data:** Never log passwords, tokens, or PII
- **File uploads:** Validate file types and sizes before processing
- **SQL injection:** Use Drizzle's parameterized queries (never string concatenation)
- **XSS prevention:** React escapes by default, but sanitize user HTML if needed
- **Payment data:** Never store full credit card numbers - use Stripe tokens
- **Response headers:** `next.config.ts` sends the security headers of every page. Other sites cannot show ours inside a frame. `Cross-Origin-Opener-Policy` allows the window that PayPal opens. The API references (`/api-docs` and `/api/auth/reference`), which production does not serve, have no script policy. `/_next/image` keeps the stricter policy from `images.contentSecurityPolicy`.
- **Script policy:** `src/lib/script-policy.ts` lists the sites that pages may load scripts, images and frames from. It is sent as `Content-Security-Policy`, so the browser blocks everything else and reports it to `/api/script-policy-reports`, which writes a `Script policy:` line in the log. When you add an external service, add its host there or it will not work. `src/instrumentation-client.ts` turns off the `eval` that Zod tries in the browser, which the policy does not allow. Inline scripts are allowed because prerendered pages cannot have a nonce per request.

---

## Common Patterns

Every example in this section follows the conventions above. If an example and a rule ever disagree, the rule wins. Fix the example.

### Creating a New Module

Create only the files the module needs (see [Module File Sets](#module-file-sets)), in layering order: `schema.ts → validators.ts → types.ts → mappers.ts → errors.ts → repository.ts → service.ts → route.ts`. The examples for `schema.ts`, `validators.ts`, and `types.ts` are in [Schema, Validators & Types](#schema-validators--types-mandatory-file-split). The remaining files look like this:

1. **Errors** (`src/features/[module]/errors.ts`): the complete message lives in the constructor, and `name` is set explicitly:

```typescript
export class ProductNotFoundError extends Error {
  constructor() {
    super('Product not found');
    this.name = 'ProductNotFoundError';
  }
}
```

2. **Repository** (`src/features/[module]/repository.ts`): Drizzle queries only. It never throws, returns `undefined` when nothing matches, and takes the base INSERT type from `schema.ts`:

```typescript
import 'server-only';

import { desc, eq } from 'drizzle-orm';

import { db } from '@/lib/drizzle';

import { products, type Product, type ProductInsert } from './schema';

export const productRepository = {
  findAll(): Promise<Product[]> {
    return db.select().from(products).orderBy(desc(products.createdAt));
  },

  async findById(id: string): Promise<Product | undefined> {
    const [product] = await db
      .select()
      .from(products)
      .where(eq(products.id, id));
    return product;
  },

  async create(data: ProductInsert): Promise<Product> {
    const [product] = await db.insert(products).values(data).returning();
    return product;
  },

  async delete(id: string): Promise<void> {
    await db.delete(products).where(eq(products.id, id));
  },
};
```

3. **Service** (`src/features/[module]/service.ts`): business logic. It assigns awaited results before returning them, and throws custom errors in single-line form:

```typescript
import 'server-only';

import { ProductNotFoundError } from './errors';
import { productRepository } from './repository';
import type { Product } from './schema';
import type { CreateProduct } from './validators';

export const productService = {
  async getAll(): Promise<Product[]> {
    const products = await productRepository.findAll();
    return products;
  },

  async getById(id: string): Promise<Product> {
    const product = await productRepository.findById(id);
    if (!product) throw new ProductNotFoundError();
    return product;
  },

  async create(data: CreateProduct): Promise<Product> {
    const product = await productRepository.create(data);
    return product;
  },

  async delete(id: string): Promise<void> {
    await this.getById(id);
    await productRepository.delete(id);
  },
};
```

4. **API routes** (`src/app/api/[module]/route.ts` and `src/app/api/[module]/[id]/route.ts`): see [Standard API Route Pattern](#standard-api-route-pattern).

### Standard API Route Pattern

The collection route (`src/app/api/products/route.ts`) shows a public read and an admin-only creation:

```typescript
import { NextRequest, NextResponse } from 'next/server';

import { requirePermission } from '@/features/auth/request-user';
import type { Product } from '@/features/products/schema';
import { productService } from '@/features/products/service';
import { createProductSchema } from '@/features/products/validators';
import { readBody, toErrorResponse } from '@/lib/route-errors';

/**
 * Get all products
 * @description Retrieve all products. Public endpoint.
 * @response Product[]
 * @responseDescription Array of products
 * @openapi
 */
export async function GET() {
  try {
    const products = await productService.getAll();

    return NextResponse.json<Product[]>(products);
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error fetching products:',
      message: 'Failed to fetch products',
    });
  }
}

/**
 * Create a product
 * @description Create a new product (admin only)
 * @body CreateProduct
 * @response 201:Product
 * @responseDescription Created product
 * @openapi
 */
export async function POST(request: NextRequest) {
  try {
    await requirePermission({ product: ['create'] });

    const data = await readBody(request, createProductSchema);
    const product = await productService.create(data);

    return NextResponse.json<Product>(product, { status: 201 });
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error creating product:',
      message: 'Failed to create product',
    });
  }
}
```

The dynamic route (`src/app/api/products/[id]/route.ts`) shows `@pathParams`, mapping a custom error to 404, and a 204 response:

```typescript
import { NextRequest, NextResponse } from 'next/server';

import { requirePermission } from '@/features/auth/request-user';
import { ProductNotFoundError } from '@/features/products/errors';
import type { Product } from '@/features/products/schema';
import { productService } from '@/features/products/service';
import { toErrorResponse } from '@/lib/route-errors';

/**
 * Get product by ID
 * @description Retrieve a single product. Public endpoint.
 * @pathParams id
 * @response Product
 * @responseDescription Product details
 * @openapi
 */
export async function GET(
  _request: NextRequest,
  { params }: RouteContext<'/api/products/[id]'>,
) {
  try {
    const { id } = await params;
    const product = await productService.getById(id);

    return NextResponse.json<Product>(product);
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error fetching product:',
      message: 'Failed to fetch product',
      statuses: { 404: [ProductNotFoundError] },
    });
  }
}

/**
 * Delete product
 * @description Delete a product (admin only)
 * @pathParams id
 * @response 204
 * @responseDescription Product deleted
 * @openapi
 */
export async function DELETE(
  _request: NextRequest,
  { params }: RouteContext<'/api/products/[id]'>,
) {
  try {
    await requirePermission({ product: ['delete'] });

    const { id } = await params;
    await productService.delete(id);

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error deleting product:',
      message: 'Failed to delete product',
      statuses: { 404: [ProductNotFoundError] },
    });
  }
}
```

---

## Build and Verification Commands

- **Development:** `npm run dev`
- **Build:** `npm run build`
- **Type check:** `npm run type-check`. It writes the types of the routes and checks everything with TypeScript 7. `next build` does not check types (`ignoreBuildErrors`), because it would use the slower TypeScript 6: `npm run build` and the `buildCommand` of `vercel.json` run this command first, and stop when it fails. Never build for production without it.
- **Tests:** `npm test`
- **Database tests:** `npm run test:database` (needs a local PostgreSQL database, see the README)
- **Lint:** `npm run lint`
- **Lint fix:** `npm run lint:fix`
- **Enforced by ESLint:** besides the Next.js presets, `eslint.config.ts` fails the lint on import group order (`import-x/order` from `eslint-plugin-import-x`), localized navigation imports, `getLocale`/`getTranslations` imports from `next-intl/server` under `/api`, repository imports outside the service of their own module and layers that import the one above (`eslint-rules/module-limits.ts`), `throw new` statements inside repositories, default exports outside the allowed files, `toFixed` calls for money (use the helpers in `@/lib/money`), the `func-style` rule (arrow functions except named exports), type assertions, `@ts-*` suppression comments, translation namespaces that don't match the component name, hardcoded brand colors, and values imported from a `schema.ts` outside the database layer (`repository.ts` and the `*-queries.ts` files that several repositories share) (custom rules in `eslint-rules/`). Inline `eslint-disable` comments are ignored (`noInlineConfig`) and reported as warnings
- **Format:** `npm run format`
- **Database generate migration:** `npm run db:generate`
- **Database migrate:** `npm run db:migrate`
- **Database studio:** `npm run db:studio`

---

## Request Limits

`requestLimitService.enforce(action, requester)` from `src/features/request-limits/service.ts` counts the requests of an account in `request_counts` and throws `TooManyRequestsError`, which a route answers with 429. The limits are in `src/features/request-limits/constants.ts`: calculations of the sales tax, orders of any payment method, appointments that are booked, moved or cancelled, passwords tried for an email and codes sent to it. Call it at the start of a service method that a signed in customer can repeat and that costs money or sends an email, with a new action when none fits, and give the form a text for the error. The assistant has its own limits, because visitors without an account use it too.

`botCheckService.rejectBots()` from `src/features/bot-check/service.ts` asks Vercel BotID whether a person sent the request and throws `BotDetectedError`, which a route answers with 403. It does nothing unless `NEXT_PUBLIC_BOT_CHECK` is `on`, and an outage of the check lets everyone through. The browser has to send its proof, so a new checked address also goes in `src/features/bot-check/constants.ts`: without it, every customer looks like a bot.

---

## AI Chatbot Integration

The platform includes an AI chatbot powered by Google Gemini:

- **Service:** `src/features/chat/service.ts`
- **Prompts:** `src/features/chat/prompts.ts`
- **Types:** `src/features/chat/types.ts`
- **API Route:** `src/app/api/chat/route.ts`
- **Model:** `src/lib/gemini.ts`. Use a stable model, never a preview one: Google shuts previews down within weeks and every answer fails from then on.
- **Usage limits:** every message costs money and the endpoint is public, so `chatService.enforceUsageLimits` counts it in `chat_usage` before calling the model: 30 messages an hour and 100 a day per visitor, and 1,000 a day for the whole store (`src/features/chat/constants.ts`). A visitor over the limit does not use up the messages of the store. Visitors without a session are counted by a keyed hash of their address, never by the address, and the IPv6 addresses of one /64 network count as one visitor. Reaching the daily limit sends an error alert.
- **Streaming:** `chatService.processChat` is a generator, and `src/features/chat/events.ts` sends its events one per line and reads them in the browser. The route waits for the first event, so the limits and an outage still answer with their own status. An answer that fails halfway closes without the `answer` event: the chat then removes the unfinished text and gives the question back. The unfinished message is `inert`, so a screen reader reads the whole answer once and not its pieces.

The chatbot uses the AI SDK with Google Gemini provider and supports context-aware conversations for product recommendations and customer support.

---

## Activity Log

`activity_logs` keeps who on the team changed an order status, a return, a refund, a price, the stock or a role, and who deleted, suspended or reactivated an account. Administrators read it in `/dashboard/activity`.

- When staff can change something about money, stock or access, the service receives the `staffId` and calls `activityService.record()` right after the change is saved. Add the action to `activityActionEnum`, its texts to `ActivityTable` in both languages, and a migration.
- `record()` never fails the change. If the entry cannot be saved, it sends an error alert.
- Record only what a person did. Changes made by webhooks and scheduled jobs are not activity of the staff.
- Never save personal data of customers, passwords or payment details in an entry. A deleted customer is recorded without the name.

## Notifications

- **Service:** `notificationService.getForUser` in `src/features/notifications/service.ts` joins the notices of a customer, a therapist or the staff from the services that own the data. It only reads: the bell asks for them every 30 seconds while the tab is visible, so nothing may be saved there.
- **Booking limits:** a customer has at most `MAX_UPCOMING_APPOINTMENTS` upcoming appointments, and `isBookableHour` in `src/features/appointments/dates.ts` is the only definition of the hours that can be offered and booked, up to `MAX_BOOKING_DAYS_AHEAD` days ahead.
- **Reminders:** booking or moving an appointment to the next day creates its reminder at once. `appointmentService.sendDailyReminders` creates the others.
- **Counter:** `isPendingNotification` in `src/features/notifications/pending.ts` is the only definition of what the bell counts.
- **New type of notice:** add its type to the `Notification` union, its rule to `isPendingNotification`, and its component to `NotificationCard`. TypeScript fails in both places until it is added.
- **Refresh:** a change that affects the notices dispatches the `notifications:refresh` event on `window`.

---

## Prerendering

`cacheComponents` is on: Next.js prerenders every page and leaves only the parts that need the request for later. The saved catalog of the store has its own rules in `src/features/products/AGENTS.md`.

- **Values that change on their own** (`new Date()`, `Math.random()`, `crypto.randomUUID()`) stop the build when a prerendered component uses them. Use the index as the key of a skeleton, and a cached function such as `getCurrentYear` for a date.
- **Reading the request** (`searchParams`, `params`, session, `usePathname` in the header) goes inside `<Suspense>` or a route with `loading.tsx`. A layout checks the session in a component inside `<Suspense>`, so the page answers right away.
- **`GET` route handlers** without a `request` read before the `try` start with `await connection()`, so the build does not run them.
- **`partialPrefetching` stays off:** with it, Next.js renders every visited page twice, which doubled the page size and the queries.
- **Pages stay mounted after leaving them:** React hides the last pages instead of removing them, so their state survives. Routes with forms, payments or personal data have a `template.tsx` with `ResetOnLeave`, which clears that state. Signing out loads the home page again to discard them all. Create ids with `useId`, because a hidden page can have the same one.
- **Titles and addresses for search engines:** a public page exports `generateMetadata` with `getPageAlternates` from `src/lib/site-metadata.ts`, and its address goes in `src/app/sitemap.ts`. Private pages set `robots: { index: false }` in their layout. Read `getActiveCached` there first, not `getActive`, so the page keeps a single stock query. `next.config.ts` adds Googlebot to `htmlLimitedBots`, because Google ignores the canonical and language links that Next.js streams into the body. Only the production deployment allows search engines (`src/app/robots.ts`).
- **Image of a shared link:** `src/app/[locale]/opengraph-image.tsx` draws one for each language during the build, and every page uses it. A page with its own photo, like the one of a product, passes it to `getOpenGraph`. Without a photo, `getOpenGraph` leaves `images` out, so the page keeps the drawn one. Styles there are written inline, because `ImageResponse` cannot read the stylesheet.
- **Texts sent to the browser:** `src/i18n/client-messages.ts` lists the namespaces that stay on the server and the ones that only the dashboard receives. `src/i18n/client-messages.test.ts` fails and names what to add or remove when a component changes place.
- **Private routes:** `src/proxy.ts` sends visitors without a session cookie to the login page before rendering. The cookie is not verified there, so every private layout, page and route handler still checks the session.
- **Requests from other sites:** `src/proxy.ts` answers 403 to a change (`POST`, `PUT`, `PATCH` or `DELETE`) on `/api` when `Sec-Fetch-Site` says that a page of another site sent it. It is one more layer over the `SameSite` cookies. Webhooks and scheduled jobs do not send that header and pass. A `GET` must never change anything, because it is not checked.

---

## Translation System

The platform uses DeepL for automatic translation with a database-backed translation system:

- **Service:** `src/features/translations/service.ts`
- **Repository:** `src/features/translations/repository.ts`
- **Schema:** `src/features/translations/schema.ts`
- **Types:** `src/features/translations/types.ts`

Translations are cached in the database and fetched automatically based on user locale preferences. Category names arrive translated and an administrator can change them, so code that depends on a specific category compares `category.slug` with `src/features/categories/constants.ts`, never a name.

On create and update, `translateFields` runs before anything is written, so a failed translation leaves nothing half saved. Updates translate only the fields returned by `getChangedFields`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
