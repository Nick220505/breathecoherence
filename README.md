<p align="center">
  <img src="public/images/BC-logo-transp-120.png" alt="Breathe Coherence Logo" width="120"/>
</p>
<h1 align="center">Breathe Coherence</h1>

<p align="center">
  <a href="https://nextjs.org/">
    <img src="https://img.shields.io/badge/Next.js-16.1.6-black?logo=next.js" alt="Next.js">
  </a>
  <a href="https://react.dev/">
    <img src="https://img.shields.io/badge/React-19.2.4-blue?logo=react" alt="React">
  </a>
  <a href="https://www.typescriptlang.org/">
    <img src="https://img.shields.io/badge/TypeScript-5-blue?logo=typescript" alt="TypeScript">
  </a>
  <a href="https://www.prisma.io/">
    <img src="https://img.shields.io/badge/Prisma-7.4.1-darkblue?logo=prisma" alt="Prisma">
  </a>
  <a href="https://next-intl.dev/">
    <img src="https://img.shields.io/badge/i18n-next--intl--4.8.3-blue.svg" alt="next-intl">
  </a>
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/License-Proprietary-blue.svg" alt="License">
  </a>
</p>

A modern e-commerce platform built with Next.js, featuring a sleek design system and powerful backend integration.

## 📋 Table of Contents

- [📋 Table of Contents](#-table-of-contents)
- [🚀 Key Features](#-key-features)
- [🛠️ Tech Stack](#️-tech-stack)
- [⚙️ Getting Started](#️-getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation \& Setup](#installation--setup)
- [🔧 Environment Variables](#-environment-variables)
- [📁 Project Structure](#-project-structure)
- [🚀 Deployment](#-deployment)
- [📜 Available Scripts](#-available-scripts)
- [🌐 Browser Compatibility](#-browser-compatibility)
- [🔐 Security](#-security)
- [🛠️ Troubleshooting](#️-troubleshooting)
- [📝 License](#-license)
- [👥 Project Team](#-project-team)

## 🚀 Key Features

- 🔄 **Modern Tech Stack**: Built with the latest Next.js and React.
- 🔒 **Secure Authentication**: Robust user authentication with NextAuth.js v5.
- 🌐 **Internationalization**: Seamless internationalization with `next-intl`, with dynamic translations powered by the DeepL API.
- 🤖 **AI-Powered Chat**: Enhanced user interaction with Google's Gemini AI.
- 💳 **Comprehensive Payments**: Seamless checkout with Stripe and PayPal.
- ✨ **Responsive UI**: Beautiful, accessible components built with Radix UI and Shadcn.
- 📝 **Advanced Form Handling**: Type-safe forms with React Hook Form, Zod validation, and next-safe-action server actions.
- 📧 **Transactional Emails**: Reliable email delivery using Resend.

## 🛠️ Tech Stack

- ⚙️ **Framework**: Next.js 16
- 🎨 **UI**: React 19, TailwindCSS 4, Shadcn UI, Radix UI, Framer Motion
- 🔌 **Backend**: Next.js API Routes
- 🗄️ **Database**: PostgreSQL with Prisma ORM 7
- 🔑 **Authentication**: NextAuth.js v5
- 🌍 **Internationalization**: next-intl
- 🔄 **Translation**: DeepL API
- 🧠 **AI**: Google Gemini
- 💰 **Payments**: Stripe, PayPal
- 📨 **Emails**: Resend
- 🎨 **Notifications**: Sonner (toast notifications)

## ⚙️ Getting Started

### Prerequisites

- Node.js (v18 or higher)
- npm or yarn
- A PostgreSQL database (Neon, Supabase, or any PostgreSQL provider)
- API keys for DeepL, Google Gemini, Stripe, PayPal, and Resend

### Installation & Setup

1.  **Clone the repository:** 📥

    ```bash
    git clone https://github.com/Nick220505/breathecoherence.git
    cd breathecoherence
    ```

2.  **Install dependencies:** 📦

    ```bash
    npm install
    ```

3.  **Set up environment variables:** 🔐

    **Option A: Using Vercel CLI (Recommended for team collaboration)**

    If the project is already deployed on Vercel, you can pull the environment variables directly:

    ```bash
    # Login to Vercel
    vercel login

    # Link your local project to the Vercel project
    vercel link

    # Pull environment variables (defaults to development)
    vercel env pull

    # Or specify the environment:
    vercel env pull --environment preview
    vercel env pull --environment production
    ```

    **Option B: Manual setup**
    - Copy the `.env.example` file to a new file named `.env.local`.
    - Fill in the required API keys and database URLs.

4.  **Initialize the database:** 🛢️
    - This command syncs your Prisma schema with your database.

    ```bash
    npx prisma db push
    ```

5.  **Seed the database:** 🌱
    - This command populates the database with initial data.

    ```bash
    npx prisma db seed
    ```

6.  **Run the development server:** 🚀
    ```bash
    npm run dev
    ```

The application will now be available at `http://localhost:3000`.

## 🔧 Environment Variables

This project requires several environment variables to function properly. Create a `.env.local` file with the following variables:

```bash
# Company Information
COMPANY_NAME="Breathe Coherence"

# Database Configuration
DATABASE_URL="postgresql://user:password@ep-xxxxx.region.aws.neon.tech/neondb?sslmode=require&channel_binding=require"

# Authentication
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="your_nextauth_secret"

# Email Configuration
EMAIL_FROM="your_email_from_address"

# API Keys
DEEPL_API_KEY="your_deepl_api_key"
GEMINI_API_KEY="your_gemini_api_key"
NEXT_PUBLIC_GEMINI_API_KEY="your_public_gemini_api_key"

# Payments - Stripe
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY="your_stripe_publishable_key"
STRIPE_SECRET_KEY="your_stripe_secret_key"

# Payments - PayPal
NEXT_PUBLIC_PAYPAL_CLIENT_ID="your_paypal_client_id"
PAYPAL_SECRET="your_paypal_secret"

# Email - Resend
RESEND_API_KEY="your_resend_api_key"
```

## 📁 Project Structure

```
breathecoherence/
├── public/                 # Static assets (images, fonts, product images)
├── src/
│   ├── app/                # Next.js 15 App Router
│   │   ├── [locale]/       # Internationalized routes
│   │   │   ├── (admin)/    # Admin-only routes
│   │   │   │   └── dashboard/  # Admin dashboard
│   │   │   │       ├── categories/  # Category management
│   │   │   │       ├── orders/      # Order management
│   │   │   │       ├── products/    # Product management
│   │   │   │       └── users/       # User management
│   │   │   ├── (auth)/     # Authentication routes
│   │   │   │   ├── login/      # Login page
│   │   │   │   ├── register/   # Registration page
│   │   │   │   └── verify/     # Email verification
│   │   │   ├── (shop)/     # Main shop routes
│   │   │   │   ├── account/    # User account pages
│   │   │   │   │   └── orders/ # Order history & details
│   │   │   │   ├── checkout/   # Checkout process
│   │   │   │   └── store/      # Product catalog & details
│   │   │   └── page.tsx    # Home page
│   │   ├── api/            # API endpoints
│   │   │   ├── auth/       # NextAuth.js endpoints
│   │   │   ├── chat/       # AI chat endpoint
│   │   │   ├── payments/   # Payment processing
│   │   │   └── stripe/     # Stripe webhooks
│   │   └── globals.css     # Global styles
│   ├── components/         # Shared React components
│   │   ├── ui/             # Shadcn UI components
│   │   └── email-templates/ # Email templates (React Email)
│   ├── features/           # Feature-sliced business logic
│   │   ├── auth/           # Authentication (actions, schemas, service)
│   │   ├── category/       # Category management (actions, repository, service, schemas)
│   │   ├── chat/           # Chat types
│   │   ├── dashboard/      # Dashboard analytics (actions, service, types)
│   │   ├── order/          # Order processing & management
│   │   ├── product/        # Product catalog & management
│   │   ├── translation/    # Translation service & repository
│   │   └── user/           # User management
│   ├── lib/                # Core libraries & utilities
│   │   ├── email.ts        # Resend email client
│   │   ├── errors.ts       # Global error constants
│   │   ├── gemini.ts       # Google Gemini AI client
│   │   ├── prisma.ts       # Prisma client instance
│   │   ├── safe-action.ts  # next-safe-action configuration
│   │   ├── translation.ts  # DeepL translation client
│   │   └── utils.ts        # General utility functions
│   ├── i18n/               # Internationalization configuration
│   ├── messages/           # Translation files (en.json, es.json)
│   ├── prisma/             # Database schema, migrations, and seed
│   └── providers/          # React context providers (cart, theme, PayPal)
├── .env.example            # Example environment variables
├── next.config.ts          # Next.js configuration
├── package.json            # Project dependencies and scripts
└── tsconfig.json           # TypeScript configuration
```

## 🚀 Deployment

- **Vercel (Recommended)**:

  ```bash
  vercel
  ```

  For production deployment:

  ```bash
  vercel --prod
  ```

- **Self-hosted**:
  ```bash
  npm run build
  npm run start
  ```

## 📜 Available Scripts

- 🔥 `npm run dev` - Starts the development server with hot-reloading.
- 📦 `npm run build` - Creates an optimized production build.
- 🚀 `npm run start` - Starts the production server.
- 🔍 `npm run lint` - Lints the codebase for errors and style issues.
- 🔧 `npm run lint:fix` - Lints and automatically fixes issues.
- ✨ `npm run format` - Formats all files using Prettier.
- 🌱 `npm run db:seed` - Seeds the database with initial data.
- 🔄 `npm run db:reset` - Resets the database.
- 🔄 `npm run db:reset:seed` - Resets and seeds the database.

## 🌐 Browser Compatibility

- 💻 **Chrome** - Latest version (fully supported)
- 🦊 **Firefox** - Latest version (fully supported)
- 🧭 **Edge** - Latest version (fully supported)
- 🧪 **Safari** - Version 14+ (fully supported)
- 📱 **Mobile browsers** - Modern iOS and Android browsers

## 🔐 Security

- 🛡️ **Authentication**: Secure, session-based authentication using NextAuth.js v5.
- 🔒 **Data Protection**: Environment variables used for all sensitive keys and secrets.
- 💳 **Secure Payments**: PCI-compliant payment processing with Stripe and PayPal.
- 🔐 **Database**: SSL-enabled connections to the Neon PostgreSQL database.
- 🛠️ **API**: Protection against common vulnerabilities.

## 🛠️ Troubleshooting

- ❓ **Database Connection Issues**:

  ```
  Error: P1001: Can't reach database server
  ```

  ✅ **Solution**: Check your database URL in `.env.local` file and ensure your IP is allowed in the database firewall settings (if using a cloud database).

- ❓ **API Keys Not Working**:

  ```
  Error: Authentication failed. Please check your API key
  ```

  ✅ **Solution**: Verify that all API keys in your `.env.local` file are correctly formatted and valid.

- ❓ **Build Errors**:

  ```
  Error: Cannot find module '@/components/...'
  ```

  ✅ **Solution**: Run `npm install` to ensure all dependencies are installed, and check for typos in import paths.

- ❓ **Payment Processing Issues**:
  ```
  Error: Your card was declined
  ```
  ✅ **Solution**: In development, use Stripe's test cards (e.g., 4242 4242 4242 4242) with any future expiry date and CVC.

## 📝 License

This project is proprietary software developed for Breathe Coherence. All rights reserved.

## 👥 Project Team

- Juan Nicolas Pardo Torres - Lead Developer
