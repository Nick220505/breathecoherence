import './globals.css';

import type { Metadata } from 'next';
import { Inter } from 'next/font/google';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Page not found | Breathe Coherence',
  description: 'The page you are looking for does not exist or has been moved.',
};

export default function GlobalNotFound() {
  return (
    <html lang="en">
      <body className={inter.className}>
        <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
          <p className="text-muted-foreground text-sm font-medium">404</p>
          <h1 className="text-3xl font-bold">Page not found</h1>
          <p className="text-muted-foreground max-w-md text-sm">
            The page you are looking for does not exist or has been moved.
          </p>
        </main>
      </body>
    </html>
  );
}
