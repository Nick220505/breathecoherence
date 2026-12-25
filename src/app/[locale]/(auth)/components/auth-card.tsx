import Image from 'next/image';

import {
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Link } from '@/i18n/navigation';
import { COMPANY_NAME } from '@/lib/site';

interface AuthCardProps {
  title?: string;
  description?: string;
  children: React.ReactNode;
}

export function AuthCard({
  title,
  description,
  children,
}: Readonly<AuthCardProps>) {
  return (
    <div className="from-background via-background/80 to-background flex min-h-screen items-center justify-center bg-linear-to-b px-4">
      <div className="w-full max-w-[450px]">
        <Link
          href="/"
          className="mb-12 flex items-center justify-center gap-2 text-gray-600 transition-colors hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200"
        >
          <div className="relative h-24 w-72">
            <Image
              src="/images/BC-logo-transp-120.png"
              alt={COMPANY_NAME}
              fill
              sizes="(max-width: 288px) 100vw, 288px"
              className="object-contain transition-all duration-300 hover:scale-105 dark:invert"
              loading="eager"
            />
          </div>
        </Link>

        <div className="border-brand-500/10 overflow-hidden rounded-2xl border bg-white/10 py-6 shadow-xl backdrop-blur-lg dark:bg-gray-950/50">
          {title && (
            <CardHeader className="space-y-2 pb-6">
              <CardTitle className="text-brand-gradient text-center text-3xl font-bold">
                {title}
              </CardTitle>
              <CardDescription className="text-center text-gray-600 dark:text-gray-400">
                {description}
              </CardDescription>
            </CardHeader>
          )}
          <CardContent>{children}</CardContent>
        </div>
      </div>
    </div>
  );
}
