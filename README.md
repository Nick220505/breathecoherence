<p align="center">
  <img src="public/images/BC-logo-transp-120.png" alt="Breathe Coherence Logo" width="120"/>
</p>
<h1 align="center">Breathe Coherence</h1>

<p align="center">
  <a href="https://nextjs.org/">
    <img src="https://img.shields.io/badge/Next.js-16.5.3-black?logo=next.js" alt="Next.js">
  </a>
  <a href="https://react.dev/">
    <img src="https://img.shields.io/badge/React-19.3.1-blue?logo=react" alt="React">
  </a>
  <a href="https://www.typescriptlang.org/">
    <img src="https://img.shields.io/badge/TypeScript-7-blue?logo=typescript" alt="TypeScript">
  </a>
  <a href="https://orm.drizzle.team/">
    <img src="https://img.shields.io/badge/Drizzle-0.45.4-c5f74f" alt="Drizzle ORM">
  </a>
  <a href="https://next-intl.dev/">
    <img src="https://img.shields.io/badge/next--intl-4.17.5-blue" alt="next-intl">
  </a>
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/License-Proprietary-blue.svg" alt="License">
  </a>
</p>

Breathe Coherence is an internationalized e-commerce application built with the Next.js App Router. The project includes a storefront, custom blend flows, checkout with Stripe and PayPal, credential-based authentication, transactional email, an admin dashboard, and an AI-assisted chat experience.

## Overview

### Current Features

- Localized storefront with English and Spanish routes powered by `next-intl`
- Product catalog, category filtering, product detail pages, and custom blend flow
- Cart and checkout flow with Stripe and PayPal
- Email and password authentication with Better Auth: email verification codes, password reset, email change, database sessions and role-based admin user management
- Customer order history pages and checkout success flow
- Admin dashboard for products, categories, orders, users, and analytics
- AI chat endpoint backed by Gemini
- Transactional emails using Resend
- Feature-based backend organization with Zod validation and Drizzle repositories

### Tech Stack

- Framework: Next.js 16 App Router
- UI: React 19, Tailwind CSS 4, Base UI, custom UI components, Sonner
- Language: TypeScript
- Database: PostgreSQL with Drizzle ORM and Drizzle Kit migrations
- Authentication: Better Auth (Drizzle adapter, email OTP and admin plugins)
- Internationalization: `next-intl`
- AI: Google Gemini via `@ai-sdk/google`
- Payments: Stripe and PayPal
- Email: Resend
- Validation and forms: Zod, React Hook Form

## Getting Started

### Prerequisites

- Node.js 26, the version that Vercel and CI use (`engines` in `package.json`)
- npm
- A PostgreSQL database
- Accounts or API keys for Stripe, PayPal, Resend, DeepL, and Gemini as needed

### Installation

```bash
git clone https://github.com/Nick220505/breathecoherence.git
cd breathecoherence
npm install
```

npm protects the installation from packages that somebody took over. It needs
npm 11.16 or newer: an older one ignores part of it.

- `.npmrc` leaves out the versions published in the last 3 days. To install an
  urgent security fix sooner, add `--min-release-age=0` to the command.
- No dependency runs a script while it is installed. A new one that has a script
  stops the installation until `allowScripts` in `package.json` says whether it
  may run it: `npm install-scripts approve <package>` or `npm install-scripts deny <package>`.

### Environment Variables

Create a `.env.local` file with the variables used by the current codebase:

```bash
DATABASE_URL="postgresql://user:password@host:port/database?sslmode=verify-full"
# Optional: the owner of the tables, only for migrations
MIGRATION_DATABASE_URL=""

BETTER_AUTH_SECRET="generate_with_openssl_rand_base64_32"

EMAIL_FROM="noreply@example.com"
RESEND_API_KEY="your_resend_api_key"
CRON_SECRET="generate_with_openssl_rand_base64_32"
ALERT_EMAIL="who_receives_error_alerts@example.com"

DEEPL_API_KEY="your_deepl_api_key"
GEMINI_API_KEY="your_gemini_api_key"

NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY="your_stripe_publishable_key"
STRIPE_SECRET_KEY="your_stripe_secret_key"
STRIPE_WEBHOOK_SECRET="your_stripe_webhook_secret"

NEXT_PUBLIC_PAYPAL_CLIENT_ID="your_paypal_client_id"
PAYPAL_CLIENT_SECRET="your_paypal_client_secret"
PAYPAL_WEBHOOK_ID="your_paypal_webhook_id"
PAYPAL_ENV="sandbox"

# Optional: "on" asks Vercel BotID whether a person sent the request
NEXT_PUBLIC_BOT_CHECK=""

BLOB_READ_WRITE_TOKEN="your_vercel_blob_read_write_token"
```

Notes:

- Stripe Tax calculates the sales tax of the orders shipped within Florida. In the Stripe dashboard, add the address of the business and a registration for Florida under Tax, once for the test account and once for the live one. Without them, those orders cannot be paid.
- `STRIPE_WEBHOOK_SECRET` is required for the `/api/stripe/webhooks` endpoint. The endpoint needs the events `payment_intent.succeeded`, `payment_intent.payment_failed`, `refund.created`, `refund.updated`, `refund.failed` and `charge.dispute.created`.
- `CRON_SECRET` protects the jobs listed in `vercel.json`. Vercel sends it as a bearer token, and without it none of them runs:
  - Each job writes in the `scheduled_jobs` table when it finished. When one is late, `ALERT_EMAIL` gets a message: every job looks for the others when it starts, and so does the dashboard when somebody opens it, which also covers the case where no job runs. This works only in production, where Vercel runs the jobs.
  - `/api/cron/appointment-reminders` emails customers about their appointments. It runs in the morning and in the afternoon, so the second run covers what was booked during the day and what could not be sent before.
  - `/api/cron/order-confirmations` sends the order confirmations that failed, twice a day, for orders of the last 7 days.
  - `/api/cron/abandoned-orders` asks Stripe and PayPal, once a day, about the orders that were not paid in 24 hours. It confirms the ones that were paid and cancels the others, together with their card payment in Stripe. It also finishes the orders whose payment was saved but not applied. It handles up to 100 unpaid orders each time.
  - `/api/cron/expired-reservations` cancels, once a day, the orders to be paid at the physical location that nobody collected in 7 days, and puts their items back in stock. Orders created before this rule have no deadline and are never cancelled by it.
  - `/api/cron/expired-sessions` deletes, once a day, the sessions that ended, because Better Auth keeps the ones that nobody opens again with their IP address and browser.
- `ALERT_EMAIL` receives an email when something fails on the server, such as a payment that could not be confirmed. The same error is sent at most once a day, and nothing is sent without this variable. `VERCEL_ENV`, which Vercel sets, tells the environments apart.
- When the server starts, `src/lib/environment.ts` checks that every variable is set. A missing one is logged and sent to `ALERT_EMAIL`, but the app keeps working without that feature.
- `PAYPAL_WEBHOOK_ID` is required for the `/api/paypal/webhooks` endpoint. In the PayPal developer dashboard, open the app of each environment, add a webhook with the URL of that endpoint and the events `PAYMENT.CAPTURE.COMPLETED`, `PAYMENT.CAPTURE.REFUNDED`, `PAYMENT.REFUND.FAILED` and `CUSTOMER.DISPUTE.CREATED`, and copy the ID it gets.
- `NEXT_PUBLIC_BOT_CHECK=on` checks with Vercel BotID (the free level) that a person, and not a program, creates an account, asks to reset a password or starts a card or PayPal payment. It only works on Vercel, needs a new deployment to change, and is off without it. Turn on OpenID Connect in the security settings of the Vercel project, then try it in Preview first and buy something there: a browser that blocks the script of the check sends no proof, so it cannot pay while the check is on. An outage of the check lets everyone through.
- `PAYPAL_ENV=live` selects the production PayPal API; leaving it unset or setting any other value uses the PayPal sandbox.
- The Vercel build runs `npm run check:payment-keys` first. It stops a production deployment unless Stripe and PayPal use live keys, and a staging one when they do, before the database changes. The log names the variables and never their values.
- Product photos are stored in a public Vercel Blob store. On Vercel, connecting the store to the project adds `BLOB_STORE_ID` and no token is needed. Anywhere else, set `BLOB_READ_WRITE_TOKEN`. There is one store per environment, because replacing a photo deletes the earlier file: `breathecoherence-staging` (Preview) and `breathecoherence-production` (Production). `next.config.ts` lists the host of each store, so a new store needs its host there too. Without a store the app works, but a new photo cannot be saved.
- `BETTER_AUTH_SECRET` signs and encrypts sessions. Generate it with `openssl rand -base64 32` and use a different value per environment.
- The auth base URL is not an environment variable. Better Auth derives it from the request host, which must match the hosts of its environment in `AUTH_ALLOWED_HOSTS` (`src/features/auth/constants.ts`). `VERCEL_ENV` chooses the environment: `production`, `preview` (staging) or, when it is empty, a computer in development.
- `GEMINI_API_KEY` is a server-only secret (no `NEXT_PUBLIC_` prefix). It must never be exposed to the client bundle; `src/lib/gemini.ts` is guarded with `import 'server-only'`.

### Database Workflow

Database access in this project is handled through Drizzle:

- Client setup: `src/lib/drizzle.ts`
- Schemas: `src/features/**/schema.ts`
- Migration output: `src/drizzle/migrations`
- Drizzle config: `drizzle.config.ts`

The certificate of a remote database is always checked, whatever `sslmode` says
(`src/lib/database-url.ts`).

`docs/database-roles.sql` creates a role for the app that can read and write rows
but cannot change tables or edit the activity log. To use it, once per
environment:

1. Run the script with the role that owns the tables and your own password.
2. Set `MIGRATION_DATABASE_URL` to the current value of `DATABASE_URL`.
3. Change the user and the password of `DATABASE_URL` to the new role.

The same script stops a query of the app after 30 seconds, a wait for a locked
row after 10 and a forgotten transaction after 60. Run it again when it changes:
it keeps the password, and the app gets the new limits as it opens new
connections.

Migrations use `MIGRATION_DATABASE_URL`, and `DATABASE_URL` when it is empty.

Vercel applies the migrations before it builds the site, so each one must work
with the version that is still running. The rule is in `AGENTS.md`, and a test
checks it.
Vercel also shows that variable to the running app, so the role protects from a
harmful query, not from someone who can read the environment variables.

Run the existing database commands from `package.json`:

```bash
npm run db:generate
npm run db:migrate
npm run db:studio
```

Typical local setup:

```bash
npm run db:migrate
npm run dev
```

The app will be available at `http://localhost:3000`.

### First Administrator

Every account created from the registration page is a customer, so a new database has no administrator. Register and confirm your account at `/register`, then give it the role with one SQL statement:

```sql
UPDATE users SET role = 'ADMIN' WHERE email = 'you@example.com';
```

The change applies on the next request. From then on, that person manages the roles of everyone else in Dashboard > Users.

### Testing

The suite runs under Vitest. Its projects are listed in `vitest.config.ts`.

These tests mock their repository, service, or external-client dependency and
need no database, so the suite runs anywhere without extra setup.

```bash
npm test                    # run the suite
npm run test:coverage       # run once and check that 80% is covered
```

The transactions and row locks of the repositories are tested against a real
PostgreSQL database (`src/features/**/*.database.test.ts`):

```bash
docker run -d --name breathecoherence-test -p 127.0.0.1:5432:5432 -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=breathecoherence_test postgres:18
npm run test:database
```

These tests erase the database before every run. They only accept a local
database whose name ends in `_test`. Set `TEST_DATABASE_URL` to use another port
or password.

Every flow of the store, the account and the dashboard is tested in a real
browser (`e2e/`). The command erases the same database, adds products and staff,
builds the app and starts it on port 3100:

```bash
npx playwright install chromium
npm run test:browser
npm run test:browser:coverage  # also check that 80% is covered
```

The simulated services use the next port, 3101. A run always starts its own
store and stops when its port is taken, so it never tests the code of another
folder. To run two at once, give the second one its own port and database:

```bash
E2E_PORT=3200 TEST_DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5432/second_test" npm run test:browser
```

The report is saved in `coverage/browser-tests/index.html`. No test reaches an
outside service: Stripe, PayPal, Resend, DeepL, Gemini and Vercel Blob are
simulated in `e2e/services/`, so no real keys are needed.

### Continuous Integration

`.github/workflows/ci.yml` runs on every pull request and on every push to
`development` and `main`: lint, format, types, the test suite, the database tests,
the production build and the browser tests. It also fails when a schema change
has no migration, or when the test suite or the browser tests cover less than
80%. It only uses placeholder keys.

`.github/workflows/security.yml` runs at the same moments and every Monday. It
analyzes the code with CodeQL, fails a pull request that adds a dependency with a
known high or critical vulnerability, and checks the installed dependencies and
their signatures.

## Project Structure

```text
breathecoherence/
├── public/                      # Static assets
├── src/
│   ├── app/                     # App Router pages, route groups, and API routes
│   ├── auth.ts                  # Better Auth server configuration
│   ├── components/              # Shared UI and email components
│   │   └── providers/           # Theme, translation, and PayPal providers
│   ├── drizzle/
│   │   └── migrations/          # Generated Drizzle migrations
│   ├── features/                # Feature-based schemas, repositories, services, validators
│   ├── i18n/                    # Locale routing and request config
│   ├── lib/                     # Core integrations (Drizzle, email, Gemini, translations)
│   ├── messages/                # Translation files
│   └── proxy.ts                 # Locale routing, login redirect and requests from other sites
├── drizzle.config.ts            # Drizzle Kit configuration
├── package.json
└── README.md
```

## Available Scripts

- `npm run dev` - Start the development server
- `npm run build` - Check the types and build the production app
- `npm run start` - Start the production server
- `npm run type-check` - Run TypeScript without emitting files
- `npm run lint` - Run ESLint
- `npm run lint:fix` - Run ESLint with auto-fixes
- `npm run format` - Format the repository with Prettier
- `npm run test` - Run Vitest tests
- `npm run test:coverage` - Run Vitest tests once and check their coverage
- `npm run test:database` - Run the repository tests against a local PostgreSQL database
- `npm run test:browser` - Run the browser tests
- `npm run test:browser:coverage` - Run the browser tests and check their coverage
- `npm run auth:generate` - Generate the Better Auth tables from `src/auth.ts` (see `src/features/auth/AGENTS.md`)
- `npm run db:generate` - Generate Drizzle migrations from schema changes
- `npm run db:migrate` - Apply pending Drizzle migrations
- `npm run db:studio` - Open Drizzle Studio

## Deployment

### Vercel

```bash
vercel
vercel --prod
```

### Self-hosted

```bash
npm run build
npm run start
```

## Operational Notes

- Locale routing is defined in `src/i18n/routing.ts` and currently supports `en` and `es`.
- Stripe webhook handling lives under `src/app/api/stripe/webhooks`.
- Authentication is configured in `src/auth.ts` with Better Auth and database sessions. The browser client lives in `src/lib/auth-client.ts`, and Better Auth endpoints are documented at `/api/auth/reference`.
- Admin pages live under `src/app/[locale]/(admin)/dashboard`.
- Storefront pages live under `src/app/[locale]/(shop)`.

## License

This project is proprietary software developed for Breathe Coherence. All rights reserved.
