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
- **UI:** shadcn/ui (New York style) + Tailwind CSS v4 + Radix UI
- **Forms:** React Hook Form + Zod validation (see [UI Components](#ui-components))
- **i18n:** next-intl (English + other languages)
- **Product photos:** Vercel Blob
- **Deployment:** Vercel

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
    route.ts         ← API Route Handler: authService.getSession() (unless intentionally public), parse body, call service, return NextResponse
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
- **`repository.ts`** - only when the module queries the database. `users` has one even though it doesn't own the table (Better Auth does); the modules that don't touch the database directly (`checkout`, `dashboard`) have none.
- **`validators.ts`** - only when the module validates input of its own. `checkout` has none because the route that drives it validates with `orders/validators`; `translations` validates nothing.
- **`types.ts`** - only when enriched/derived types exist. `categories` has one because the store needs `LocalizedCategory`, a category that keeps its default-language name next to the translated one.
- **`errors.ts`** - only when the module throws error classes of its own. `translations` and `dashboard` have none.
- **`mappers.ts`** - only when more than one file needs the same conversion between data shapes (see [Mappers](#mappers)). `orders` has one because the `orders` and `checkout` services both turn the checkout form into delivery details.

When a module doesn't own a table, its base entity types live in the owning module's `schema.ts`, and its `types.ts` imports them **type-only** from there (e.g. `users/types.ts` imports `User` from `auth/schema.ts`; `checkout/types.ts` imports `Order` from `orders/schema.ts`).

Beyond the layered set, a module may carry domain-specific support files (e.g. `orders/constants.ts`, `orders/status-transitions.ts`, `chat/prompts.ts`, `checkout/pricing.ts`).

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

The layering chain is: `schema.ts → validators.ts → types.ts → mappers.ts → repository.ts → service.ts → routes / UI`, applied among the files a module actually has (see [Module File Sets](#module-file-sets)).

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

There are two entry points into the service layer. Server Components read data by calling services directly; Client Components read and mutate data by calling API routes. A Server Component MUST NOT `fetch` its own API routes. Authentication flows are the one exception: Client Components call Better Auth through `authClient` (see [Authentication with Better Auth](#authentication-with-better-auth)).

```
Server Component (page.tsx / layout.tsx)
  → authService.getSession() when the page is protected
  → Call service methods directly
    → Service Layer (see below)

Client Component ('use client')
  → fetch /api/module
    → API Route Handler (app/api/module/route.ts)
      → authService.getSession() (Better Auth session), unless the endpoint is intentionally public
      → Check the user's role when the operation is restricted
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

- **Atomicity:** a write that must commit or roll back together with the transaction the repository already owns. `orderRepository.create` decrements `products.stock` for orders paid at a physical location and `orderRepository.executePaymentTransaction` for every other order, and both roll back when stock ran out; `orderRepository.resolveReturnRequest` restores the returned units when a return is approved and `orderRepository.cancelReservation` when a reserved order is cancelled. `orderRepository.resolveReturnRequest` and `orderRepository.cancelUnfulfilledPayment` also create the row in `refunds`, so a return is never approved without its refund. All of them run inside their own `db.transaction()`, and a service call cannot join a transaction, so moving these writes behind `productService` would break atomicity.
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
  - `src/proxy.ts`, `src/i18n/request.ts`, and root config files (`next.config.ts`, `eslint.config.ts`, `drizzle.config.ts`, `prettier.config.ts`, `vitest.config.ts`, `vitest.database.config.ts`, `openapi-gen.config.ts`)
  - Every other file, including every component in a `components/` folder, uses named exports. Route handlers use the named HTTP-method exports (`GET`, `POST`, ...).
- **Imports:** Group imports in this order, with a blank line between groups, and within each group, imports are sorted alphabetically by module path (both enforced by the `import-x/order` ESLint rule; shadcn-generated files under `src/components/ui` are exempt):
  1. Side-effect imports (`import 'server-only';`) and Node.js built-ins (`node:fs`, `node:path`)
  2. Third-party packages, with React and Next.js imports (`react`, `next`, `next/*`) first (`zod`, `drizzle-orm`, `next-intl`, `lucide-react`, ...)
  3. Absolute local imports (`@/...`)
  4. Relative imports (`./...`, `../...`)
- **Server Components:** Default for all pages unless client interactivity needed
- **Client Components:** Mark with `'use client'` directive at top
- **Links and menus:** A link that looks like a button is `<Button asChild><Link /></Button>`, never a button inside a link. The trigger of a menu or dialog is the button itself, so it announces whether it is open. Do not put `whileTap` on an element that wraps a control: Motion makes the wrapper an extra stop for the keyboard.
- **Form errors:** Mark the field with `aria-invalid` and connect its message with `aria-describedby` (`FormControl` and `FormMessage` already do it). An error that does not belong to a field has `role="alert"`.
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
- **Schema location:** `src/features/[module]/schema.ts`
- **Schema pattern:** Use Drizzle's `pgTable`, `serial`, `varchar`, `timestamp`, etc.
- **Database tests:** A repository method that opens a transaction, takes a row lock or depends on a unique constraint MUST have a test in `repository.database.test.ts` that runs it concurrently. Run them with `npm run test:database` on a local database (never Neon: they erase every table). Shared helpers live in `src/test/database/`.
- **Repository pattern:** Pass complete data objects to repository methods, rather than separate parameters
- **Insert conflicts:** For inserts that can violate a unique constraint, use `.onConflictDoNothing({ target: ... }).returning()` and let the repository resolve to `undefined`; the service layer maps that to its domain error (e.g. `ProductNameAlreadyExistsError`). Uniqueness checks before an update use a `findByName`-style lookup and compare ids.
- **Optional query params pattern:** When a repository method accepts a query/filter object whose fields are all optional, put the default `= {}` on the destructured parameter in the **repository** signature — not in the service.
- **Money as integer cents:** Store and pass monetary amounts as integer cents (`priceCents`, `totalCents`, `amountCents`) in the database, services, API payloads and components - never as floating-point dollars. Use `toCents` and `fromCents` for conversion and `formatMoney` / `centsToDecimalString` from `src/lib/money.ts` for display; never use `toFixed` for money.

### API Routes

- **Request type:** ALWAYS use `NextRequest` type for the request parameter (not `Request`)
- **Locale:** Route handlers read the locale with `getRequestLocale(request)` from `@/lib/locale`. `proxy.ts` does not run for `/api`, so `getLocale()` is unreliable there.
- **Authentication:** Call `authService.getSession()` from `@/features/auth/service` first in every handler, unless the endpoint is intentionally public (see [Authentication & Authorization](#authentication--authorization))
- **Authorization:** After authenticating, check `session.user.role` for restricted operations. Return 401 when there is no session and 403 when the role is insufficient.
- **Validation:** Use Zod's `.safeParse()` method for request body validation
- **Zod string formats:** Use Zod 4's top-level string format validators like `z.url()` for URL fields. Do not use deprecated chained format methods like `z.string().url()`.
- **Validation errors:** Use `z.flattenError(error)` to format Zod validation errors (not the deprecated `.flatten()` method)
- **Never rename error:** When destructuring Zod's `safeParse` result, never alias `error` to `parseError`. Use `error` directly.
- **Single service call:** Route handlers should call ONE service method only
- **Destructure in parameter signature:** When a service method receives a typed input object, destructure it directly in the parameter signature rather than with a `const` inside the body.
- **Pass `data` directly:** Do not destructure the validated Zod `data` object before passing it to a service. Pass it as-is and let the service unpack what it needs.
- **Type json() responses with variable annotations, not `as` assertions:** When typing the result of `await response.json()` or `await request.json()`, use a typed variable declaration or typed destructuring instead of a type assertion (`as`). This is one case of the general [no type assertions](#code-style) rule.
- **Error handling:** Catch custom errors and map to appropriate HTTP status codes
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
- **Build integration:** OpenAPI spec is automatically generated during build (`npm run build`) to `public/openapi.json`
- **Documentation UI:** Access the interactive API documentation at `/api-docs` (Scalar UI)
- **Example:** See [Standard API Route Pattern](#standard-api-route-pattern) below. In the codebase, `src/app/api/categories/route.ts` and `src/app/api/categories/[id]/route.ts` follow the documentation pattern.

### Internationalization (i18n)

- **All user-facing strings:** Must be in `src/messages/[locale].json` files
- **Usage:** Import `useTranslations` from `next-intl` in components
- **No prop drilling translations:** Each component must call `useTranslations` directly. Never pass translation objects or strings as props from parent to child.
- **Namespace matches the component name:** The namespace passed to `useTranslations` / `getTranslations` MUST be the exact name of the component that calls it (`OrderStatusTooltip` uses `useTranslations('OrderStatusTooltip')`; a page component such as `AccountPage` uses `getTranslations('AccountPage')`). Never borrow a parent's or sibling's namespace. If two components need the same string, each gets its own key under its own namespace.
- **Emails:** Templates in `src/components/email-templates/` are async functions that take a `locale` prop and translate with `getTranslations({ locale, namespace })`. The explicit locale is required because route handlers send them, outside a localized page. Each template file also exports the async function that builds its translated subject. Better Auth codes use the `x-locale` header that `authClient` adds to every request, order routes use `getRequestLocale(request)`, appointment emails use the language stored in `users.locale` (updated on every sign-in, on every appointment change, and by `LocaleSaver` in the header when a signed-in person opens the site or changes the language), and the Stripe webhook uses the `locale` saved in the payment intent metadata.
- **Locale type:** `src/global.ts` registers the locales from `src/i18n/routing.ts` with next-intl, so `Locale` from `next-intl` is `'en' | 'es'`. Use it for parameters and props that need one of those locales, never a hand-written union.
- **Locale routing:** All pages under `/[locale]/` directory
- **Translation system:** The platform uses DeepL for automatic translation with a fallback system
- **Match placeholder names to variable names:** ICU message placeholders in translation strings should match the variable name used in the component.
- **Statically readable keys:** Pass translation keys as string literals (`t('title')`) or template literals with a fixed prefix (``t(`status.${order.status.toLowerCase()}`)``). The only other allowed form is an API error code checked with `t.has(errorCode)` before `t(errorCode)`, and its key MUST be the name of an error class in `src/features/*/errors.ts`. Better Auth error codes (`error.code` from `authClient`) are translated under an `errors.` prefix: check ``t.has(`errors.${error.code}`)`` before ``t(`errors.${error.code}`)``. Never pass a key through a variable or constant.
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

- **shadcn/ui:** Use components from `@/components/ui`. They are our own code, with our own changes (the `brand` button, translated close labels, `Field` spacing). To add or update one, look at it first with `npx shadcn@latest add <component> --diff` and bring over only what is needed, importing `cn` from `@/lib/utils`. Never run `shadcn apply` or `shadcn add --overwrite`: they replace those changes. Stay on Radix and the `new-york` style.
- **Loading spinners:** Use `<Spinner />` from `@/components/ui/spinner`, never an icon with `animate-spin`. It is silent for screen readers because the text next to it already says what is happening. When there is no visible text, add `role="status"` and a translated `aria-label`. Change its size with `size-*`, not with `h-*` and `w-*`.
- **Native selects:** Use `NativeSelect` from `@/components/ui/native-select`, never a plain `<select>`. For a styled list use `Select`.
- **Icons:** Use `lucide-react` (already installed)
- **Styling:** Tailwind CSS v4 utility classes
- **Brand colors:** `src/app/globals.css` defines them once: `brand-*` (purple today) and `brand-accent-*` (blue today). Use those names, never `purple-*` or `blue-*`. Gradients are `bg-brand-gradient`, `text-brand-gradient` (titles, with their dark mode colors) and `<Button variant="brand">`. To change the brand, edit that block together with `--primary` and `--ring` in the same file, and the `brand` color in `src/components/email-templates/email-layout.tsx`, because emails cannot read the stylesheet.
- **Forms:** React Hook Form + Zod validation. Always use React Hook Form for form state, validation wiring, submission handling, and field values. Do not manage form fields manually with `useState`.
- **Form fields:** New forms use `Controller` with `Field`, `FieldLabel` and `FieldError` from `@/components/ui/field`, inside a `FieldGroup`. `FormField`, `FormItem` and the rest of `@/components/ui/form` are the older way: they still work, so move a form to `Field` only when you are already changing it, and never mix both in one form. `Field` does not connect the message to the control by itself, so always add the ids:

  ```tsx
  <Controller
    control={form.control}
    name="email"
    render={({ field, fieldState }) => (
      <Field data-invalid={fieldState.invalid}>
        <FieldLabel htmlFor="contact-email">{t('email')}</FieldLabel>
        <Input
          {...field}
          id="contact-email"
          type="email"
          aria-invalid={fieldState.invalid}
          aria-describedby={
            fieldState.invalid ? 'contact-email-error' : undefined
          }
        />
        <FieldError id="contact-email-error" errors={[fieldState.error]} />
      </Field>
    )}
  />
  ```

- **Toasts:** Use `sonner` for notifications
- **Dialogs:** Use Radix UI Dialog from shadcn/ui
- **Component organization:** Use `index.tsx` pattern - main component in `index.tsx`, child components in the same folder
- **Component collocation:** Place components close to where they are used, in the `components` folder next to the page where they are used.
- **One component per file:** Each component MUST be in its own file
- **Helper functions:** Functions used by a component should be defined inside that component as arrow functions, not outside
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

- **Protected by default:** Every API route handler must call `authService.getSession()` and validate the session, unless it falls into one of the intentionally public categories below
- **Intentionally public endpoints:** Only these may skip `authService.getSession()`, and each must say it is public in its OpenAPI `@description`:
  - Read-only catalog endpoints (e.g. `GET /api/products`, `GET /api/categories`)
  - Better Auth's handler (`/api/auth/[...all]`), which authenticates and authorizes each of its own endpoints
  - The AI chat endpoint (`/api/chat`)
  - Third-party webhooks (`/api/stripe/webhooks`, `/api/paypal/webhooks`). These MUST verify the provider's signature instead of a session.
  - Scheduled jobs (`/api/cron/*`, listed in `vercel.json`). These MUST verify the `CRON_SECRET` bearer token with `rejectUnauthorizedCron` from `@/lib/cron-auth` instead of a session.
- **Public is not unvalidated:** Public endpoints still validate all input with Zod (webhooks: signature verification first, then payload validation)
- **Role checks:** Mutations that are restricted to staff must check `session.user.role` (`ADMIN` / `EMPLOYEE`) after authentication
- **User isolation:** Database queries should filter by user ID where applicable
- **Authentication:** Better Auth handles authentication, database sessions, email verification, password resets and admin user management

### Data Handling

- **Sensitive data:** Never log passwords, tokens, or PII
- **File uploads:** Validate file types and sizes before processing
- **SQL injection:** Use Drizzle's parameterized queries (never string concatenation)
- **XSS prevention:** React escapes by default, but sanitize user HTML if needed
- **Payment data:** Never store full credit card numbers - use Stripe tokens
- **Response headers:** `next.config.ts` sends the security headers of every page. Other sites cannot show ours inside a frame. The content security policy only has `frame-ancestors`: limiting scripts needs a nonce per request, which prerendered pages cannot have. `/_next/image` keeps the stricter policy from `images.contentSecurityPolicy`.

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
import { z } from 'zod';

import { authService } from '@/features/auth/service';
import type { Product } from '@/features/products/schema';
import { productService } from '@/features/products/service';
import { createProductSchema } from '@/features/products/validators';
import { reportError } from '@/lib/error-alerts';
import type { ErrorResponse } from '@/lib/types';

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
    reportError('Error fetching products:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to fetch products' },
      { status: 500 },
    );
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
    const session = await authService.getSession();

    if (!session?.user) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Authentication required' },
        { status: 401 },
      );
    }

    if (session.user.role !== 'ADMIN') {
      return NextResponse.json<ErrorResponse>(
        { error: 'Insufficient permissions' },
        { status: 403 },
      );
    }

    const body = await request.json();
    const { success, data, error } = createProductSchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    const product = await productService.create(data);

    return NextResponse.json<Product>(product, { status: 201 });
  } catch (error) {
    reportError('Error creating product:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to create product' },
      { status: 500 },
    );
  }
}
```

The dynamic route (`src/app/api/products/[id]/route.ts`) shows `@pathParams`, mapping a custom error to 404, and a 204 response:

```typescript
import { NextRequest, NextResponse } from 'next/server';

import { authService } from '@/features/auth/service';
import { ProductNotFoundError } from '@/features/products/errors';
import type { Product } from '@/features/products/schema';
import { productService } from '@/features/products/service';
import { reportError } from '@/lib/error-alerts';
import type { ErrorResponse } from '@/lib/types';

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
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const product = await productService.getById(id);

    return NextResponse.json<Product>(product);
  } catch (error) {
    if (error instanceof ProductNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message },
        { status: 404 },
      );
    }
    reportError('Error fetching product:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to fetch product' },
      { status: 500 },
    );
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
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await authService.getSession();

    if (!session?.user) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Authentication required' },
        { status: 401 },
      );
    }

    if (session.user.role !== 'ADMIN') {
      return NextResponse.json<ErrorResponse>(
        { error: 'Insufficient permissions' },
        { status: 403 },
      );
    }

    const { id } = await params;
    await productService.delete(id);

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (error instanceof ProductNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message },
        { status: 404 },
      );
    }
    reportError('Error deleting product:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to delete product' },
      { status: 500 },
    );
  }
}
```

---

## Build and Verification Commands

- **Development:** `npm run dev`
- **Build:** `npm run build`
- **Type check:** `npm run type-check`
- **Tests:** `npm test`
- **Database tests:** `npm run test:database` (needs a local PostgreSQL database, see the README)
- **Lint:** `npm run lint`
- **Lint fix:** `npm run lint:fix`
- **Enforced by ESLint:** besides the Next.js presets, `eslint.config.ts` fails the lint on import group order (`import-x/order` from `eslint-plugin-import-x`), localized navigation imports, `getLocale`/`getTranslations` imports from `next-intl/server` under `/api`, repository imports outside services, `throw new` statements inside repositories, default exports outside the allowed files, `toFixed` calls for money (use the helpers in `@/lib/money`), the `func-style` rule (arrow functions except named exports), type assertions, `@ts-*` suppression comments, translation namespaces that don't match the component name, and hardcoded brand colors (custom rules in `eslint-rules/`). Inline `eslint-disable` comments are ignored (`noInlineConfig`) and reported as warnings
- **Format:** `npm run format`
- **Database generate migration:** `npm run db:generate`
- **Database migrate:** `npm run db:migrate`
- **Database studio:** `npm run db:studio`

---

## Authentication with Better Auth

- **Server config:** `src/auth.ts` (the only place that calls `betterAuth`). The base URL is resolved per request from `AUTH_ALLOWED_HOSTS` in `src/features/auth/constants.ts` (no `BETTER_AUTH_URL` env var); add a host there when the app is served from a new domain. It uses the Drizzle adapter (`usePlural: true`), email/password with required email verification, the `emailOTP` plugin (6-digit codes for email verification, password reset and email change), the `admin` plugin with `USER` / `EMPLOYEE` / `ADMIN` roles, database-backed rate limiting, and `nextCookies()` as the last plugin.
- **Client:** `src/lib/auth-client.ts` exports `authClient`. Client Components call it directly for sign-in, sign-up, sign-out, OTP flows, profile updates and admin user management (`authClient.admin.*`), and read the session with `authClient.useSession()`. There is no session provider.
- **Server session:** Server Components and API routes call `authService.getSession()` from `src/features/auth/service.ts`. It is cached per request with React `cache()`. Never call `auth.api.getSession` anywhere else. Do not enable Better Auth's `session.cookieCache`: a role change or a deleted user must take effect on the next request. In the browser, `SessionRefresher` reads the session again on every navigation.
- **Roles and permissions:** `src/features/auth/permissions.ts` defines the access control roles. The `role` column is a typed `additionalFields` entry, so `session.user.role` is a `UserRole`.
- **Tables:** `users`, `sessions`, `accounts` (passwords live in the `credential` account), `verifications` and `rate_limits` live in `src/features/auth/schema.ts`. That file is generated by the Better Auth CLI; after changing plugins or auth fields, regenerate it from a temporary config that mirrors `src/auth.ts` without `server-only` imports (`npx auth@latest generate --config <temporary-config> --output src/features/auth/schema.ts`), re-add the co-located base types, then run `npm run db:generate`.
- **Legacy passwords:** Accounts migrated from NextAuth keep their bcrypt hashes. `password.verify` in `src/auth.ts` checks bcrypt hashes and Better Auth's scrypt hashes. New and changed passwords are always hashed with scrypt.
- **Hooks:** Business rules that guard Better Auth endpoints go in `hooks.before` in `src/auth.ts` and throw `APIError` with the error class name as `code` (e.g. `UserHasOrdersError` on `/admin/remove-user`). The checks themselves live in `userService`.
- **Role changes:** `databaseHooks.user.update.before` passes every role change to `userService.changeRole`, and the library never writes the role itself. `userRepository.changeRole` locks the administrator and the person, applies `getRoleChangeResult` (`src/features/users/role-changes.ts`) and saves the role in one transaction. Customers and therapists with upcoming appointments keep their role. Bookings lock the same rows, so never change a role or book an appointment outside those transactions.
- **Pending registrations:** Anyone can register an email that is not confirmed yet, and the last registration replaces the earlier one. The signed `pending_registration` cookie marks the browser that typed the password of a pending account, on sign-up and on a sign-in that still needs the code. When a correct code arrives from any other browser, `beforeEmailVerification` deletes the password before confirming the account: the person gets a session and creates a new password with "Forgot password". Sign-up sets the cookie for confirmed emails too, so the answer never reveals them. Asking to change to an email that only has a pending registration deletes that registration.
- **Required emails:** Registration messages and verification codes for unconfirmed accounts are sent before the response with `sendRequiredEmail`. When one fails, `hooks.after` answers with `EmailNotSentError`. Password reset codes, email change codes and verification codes for confirmed accounts are sent after the response and never report a failure, because that would reveal which emails have an account.
- **Tests:** `src/auth.database.test.ts` sends real requests to `auth.handler` on a local database. Every change to the hooks in `src/auth.ts` needs a test there.
- **API docs:** Better Auth endpoints are documented by its OpenAPI plugin at `/api/auth/reference`.

---

## AI Chatbot Integration

The platform includes an AI chatbot powered by Google Gemini:

- **Service:** `src/features/chat/service.ts`
- **Prompts:** `src/features/chat/prompts.ts`
- **Types:** `src/features/chat/types.ts`
- **API Route:** `src/app/api/chat/route.ts`
- **Model:** `src/lib/gemini.ts`. Use a stable model, never a preview one: Google shuts previews down within weeks and every answer fails from then on.
- **Usage limits:** every message costs money and the endpoint is public, so `chatService.enforceUsageLimits` counts it in `chat_usage` before calling the model: 30 messages an hour per visitor and 1,000 a day for the whole store (`src/features/chat/constants.ts`). A visitor over the limit does not use up the messages of the store. Visitors without a session are counted by a keyed hash of their address, never by the address. Reaching the daily limit sends an error alert.

The chatbot uses the AI SDK with Google Gemini provider and supports context-aware conversations for product recommendations and customer support.

---

## Notifications

- **Service:** `notificationService.getForUser` in `src/features/notifications/service.ts` joins the notices of a customer, a therapist or the staff from the services that own the data. It only reads: the bell asks for them every 30 seconds, so nothing may be saved there.
- **Reminders:** booking or moving an appointment to the next day creates its reminder at once. `appointmentService.sendDailyReminders` creates the others.
- **Counter:** `isPendingNotification` in `src/features/notifications/pending.ts` is the only definition of what the bell counts.
- **New type of notice:** add its type to the `Notification` union, its rule to `isPendingNotification`, and its component to `NotificationCard`. TypeScript fails in both places until it is added.
- **Refresh:** a change that affects the notices dispatches the `notifications:refresh` event on `window`.

---

## Payment Integration

Stripe and PayPal integration for payment processing:

- **Stripe client:** `src/lib/stripe.ts` (the only place that instantiates Stripe)
- **Checkout service:** `src/features/checkout/service.ts` (cart validation, pending order creation, payment intent creation)
- **Order creation:** every order starts as `PENDING` and stores its payment method, delivery details and notes. Card and PayPal orders leave stock when their payment is confirmed. Orders paid at a physical location reserve their items when they are created, and staff mark them paid or cancel them. `paymentMethod` and the delivery details are `null` for orders created before they were stored.
- **Reservations:** an order paid at a physical location is held until `reservedUntil`, `RESERVATION_DAYS` after it was created and shown to the customer. `orderService.cancelExpiredReservations` runs once a day and cancels the unpaid ones after that day. Orders without `reservedUntil` are from before it existed and only staff cancel them.
- **Order status changes:** `getNextOrderStatuses` in `src/features/orders/status-transitions.ts` is the single definition of the statuses staff can choose. The service and the staff dialog both use it. `RETURNED` is only set by approving the return of the last units of an order.
- **Returns and exchanges:** a request has a type and its chosen units in `return_request_items`. A request without lines is from before they were stored and covers the whole order. Only an approved return restores stock. An order has one open request at a time: `return_requests.order_id` is unique and points to the order only from its latest request, and older requests keep the order in `superseded_order_id`.
- **Payment state:** `src/features/orders/payment-state.ts` tells apart a pending card or PayPal order that was never paid from one whose payment arrived without stock (`paidWithoutStockAt`). Use `OrderStateBadge` wherever the state of an order is shown.
- **Stock of a cart:** `getProductUnits` in `src/features/products/cart-lines.ts` adds up the units of each product across single products, bases and blends. The cart and `productService.validateCartItems` both use it.
- **Returns in staff screens:** `OrderReturnNotes` marks orders with returned units, approved exchanges or an open request, and `orderService.getDetailsById` adds the requests to the order details.
- **Total seen by the customer:** every payment method sends `totalCents`, and `checkoutService` answers `CheckoutTotalChangedError` (409) before creating the order when it is not the current total.
- **Card payments:** the card form is shown from the start with the total of the cart, without a payment intent. The pending order and its payment intent are created when the customer clicks "Pay Now", after Stripe accepts what was typed. A declined card keeps both, so the next attempt first saves the latest details with `PUT /api/orders/[id]/shipping` and then charges the same payment intent, which can only be paid once. A cart that changed gets a new order.
- **Confirmation emails:** use the details stored on the order and fall back to the Stripe metadata or PayPal payer for orders without them. The webhook and the success page both send the card email. `confirmationEmailSentAt` and the idempotency key keep it to one email, and the success page mentions it only when it was sent. When staff mark as paid an order whose payment arrived without stock, `orderService.updateStatus` sends the email that was missing, in the language stored for the customer. `orderService.sendMissingConfirmations` runs twice a day and sends the ones that failed in the last days.
- **Payments:** `payments` stores every confirmed card payment and PayPal capture, before the order is confirmed, because a refund needs the id of the provider. Orders paid at a physical location, and online orders paid before the table existed, have no row and are refunded by hand.
- **Refunds:** `src/features/refunds/service.ts`. Approving a return, or cancelling an order that was paid without stock, creates the refund in the same transaction and then sends it. `getRefundCents` in `src/features/orders/refund-amount.ts` gives back the share of the order total that belongs to the returned units, tax included, and successive returns add up to exactly the total.
- **Refund attempts:** only a definite rejection or a failure reported by the provider turns a refund into `FAILED`. When the answer is unknown it stays `PENDING`, and retrying repeats the same attempt with the same idempotency key, so it can never pay twice. Retrying a `FAILED` refund starts a new attempt. Staff finish refunds from the order details with `PATCH /api/refunds/[id]`, and the notification bell lists them until they do. A refund can be marked as given back by hand only when the provider can no longer send it.
- **Stripe events:** the webhook needs `payment_intent.succeeded`, `payment_intent.payment_failed`, `refund.updated` and `refund.failed`.
- **Payment service:** `src/features/payments/service.ts` (payment details, card confirmation, PayPal capture, webhook verification and event handling)
- **Card confirmation:** the webhook and the success page (`POST /api/payments/[id]/confirm`) both confirm a paid order, whichever arrives first. `GET /api/payments/[id]` only reads.
- **Checkout totals:** `src/features/checkout/pricing.ts` (shared by server and client)
- **Webhook route:** `src/app/api/stripe/webhooks/route.ts`
- **Payment intent route:** `src/app/api/stripe/create-payment-intent/route.ts`
- **PayPal client:** `src/lib/paypal/index.ts` is the only place that calls the PayPal REST API. It is a small `fetch` client with its own `constants`, `errors`, `types` and `validators`. It is an external-API client, so it lives in `lib/`, not `features/`.
- **PayPal checkout:** `checkoutService.createPayPalPayment` creates the pending order and the PayPal order.
- **PayPal capture:** `paymentService.capturePayPalOrder` verifies ownership through `customId`, refuses to capture an order that is no longer pending, captures with an idempotency key, then calls `orderService.confirmOnlinePayment`. `PayPalPaymentButton` offers another attempt only when the server confirms that nothing was captured. After any other failure it hides the buttons, because the customer may already have been charged.
- **PayPal routes:** `/api/paypal/create-order` and `/api/paypal/capture`. Both require a session.
- **PayPal webhook:** `/api/paypal/webhooks` confirms a capture when the browser of the customer never came back, and records the refunds that change after they were sent. `paypal.isWebhookAuthentic` asks PayPal to verify the signature with the body exactly as it arrived, and then the order or refund is read again from PayPal. It needs `PAYMENT.CAPTURE.COMPLETED`, `PAYMENT.CAPTURE.REFUNDED` and `PAYMENT.REFUND.FAILED`.
- **PayPal UI:** `src/components/providers/paypal-provider.tsx` (JavaScript SDK v6, mounted only by the checkout page so other pages never load the PayPal script) and `src/app/[locale]/(shop)/checkout/components/paypal-payment-button.tsx`.
- **PayPal env vars:** `NEXT_PUBLIC_PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_WEBHOOK_ID` and `PAYPAL_ENV`. `live` selects production; unset or any other value uses the sandbox. `src/lib/paypal/environment.ts` resolves it once for both the REST API and the browser SDK, so the client ID must belong to the same environment.

---

## Product Photos

Photos are files in a public Vercel Blob store, and `products.image_url` stores only their URL. Never store or return an encoded image from the database.

- **Blob client:** `src/lib/blob.ts` (the only place in `src` that calls `@vercel/blob`)
- **Product rules:** `src/features/products/image-storage.ts` decodes, names and deletes the file of a photo. Only `productService` calls it.
- **New photos:** the browser shrinks the photo (`read-product-image.ts`) and sends it encoded in `image`. In an update, a missing `image` keeps the saved photo and `null` removes it. The API never accepts a URL.
- **Replaced photos:** every upload gets a new name, so the URL can be cached for a year. The earlier file is deleted after the product is saved, and the new one is deleted when saving fails.
- **Display:** `getProductImage` falls back to the picture of the category. `next/image` serves only the photos of the staging and production stores, whose hosts are listed in `images.remotePatterns` in `next.config.ts`.

## Catalog Cache and Prerendering

`cacheComponents` is on: Next.js prerenders every page and leaves only the parts that need the request for later. The store reads names, texts, photos and prices from a saved catalog.

- **Saved:** `productService.getActive`, `productService.getByCategory` and `categoryService.getAllCached` keep the catalog of each language under the tag in `src/lib/catalog-cache.ts`. Only the store and the header use them. The dashboard, the chat, the cart validation and the checkout always read the database.
- **Never saved:** stock and whether a product is active. `getActive` reads both on every request and adds them to the saved catalog.
- **Every change to a product or a category calls `expireCatalogCache()`** in its service method, after the data is saved, so the next visit shows it. A change made directly in the database appears within a day or with the next deployment.
- **Order of reads:** read the saved catalog before awaiting `params` or `searchParams` (use `Promise.all`), so the copy made while building the page is reused.
- **No session or request data in `'use cache'`**, and no `this`: write the cached function outside the service object.
- **Values that change on their own** (`new Date()`, `Math.random()`, `crypto.randomUUID()`) stop the build when a prerendered component uses them. Use the index as the key of a skeleton, and a cached function such as `getCurrentYear` for a date.
- **Reading the request** (`searchParams`, `params`, session, `usePathname` in the header) goes inside `<Suspense>` or a route with `loading.tsx`. A layout that waits for the session exports `instant = false`.
- **`GET` route handlers** without a `request` read before the `try` start with `await connection()`, so the build does not run them.
- **`partialPrefetching` stays off:** with it, Next.js renders every visited page twice, which doubled the page size and the queries.
- **Pages stay mounted after leaving them:** React hides the last pages instead of removing them, so their state survives. Routes with forms, payments or personal data have a `template.tsx` with `ResetOnLeave`, which clears that state. Signing out loads the home page again to discard them all. Create ids with `useId`, because a hidden page can have the same one.
- **Titles and addresses for search engines:** a public page exports `generateMetadata` with `getPageAlternates` from `src/lib/site-metadata.ts`, and its address goes in `src/app/sitemap.ts`. Private pages set `robots: { index: false }` in their layout. Read `getActiveCached` there, not `getActive`, so the page keeps a single stock query. `next.config.ts` adds Googlebot to `htmlLimitedBots`, because Google ignores the canonical and language links that Next.js streams into the body. Only the production deployment allows search engines (`src/app/robots.ts`).
- **Texts sent to the browser:** `src/i18n/client-messages.ts` lists the namespaces that stay on the server and the ones that only the dashboard receives. `src/messages/client-messages.test.ts` fails and names what to add or remove when a component changes place.
- **Private routes:** `src/proxy.ts` sends visitors without a session cookie to the login page before rendering. The cookie is not verified there, so every private layout, page and route handler still checks the session.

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
