import type { Metadata } from 'next';
import { Menu } from 'lucide-react';
import { getLocale, getMessages, getTranslations } from 'next-intl/server';

import { AdditionalMessagesProvider } from '@/components/providers/additional-messages-provider';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { hasPermission } from '@/features/auth/permissions';
import { authService } from '@/features/auth/service';
import { getDashboardMessages } from '@/i18n/client-messages';
import { redirect } from '@/i18n/navigation';

import { MobileSidebar } from './components/mobile-sidebar';
import { Sidebar } from './components/sidebar';

export const instant = false;

export const metadata: Metadata = { robots: { index: false } };

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export default async function DashboardLayout({
  children,
}: Readonly<DashboardLayoutProps>) {
  const session = await authService.getSession();
  const locale = await getLocale();

  if (!session?.user) {
    return redirect({ href: '/login', locale });
  }

  if (session.isTwoStepSetupPending) {
    return redirect({ href: '/account', locale });
  }

  if (!hasPermission(session.user.role, { dashboard: ['view'] })) {
    return redirect({ href: '/', locale });
  }

  const t = await getTranslations('DashboardLayout');
  const messages = await getMessages();

  return (
    <AdditionalMessagesProvider messages={getDashboardMessages(messages)}>
      <div className="min-h-screen w-full">
        <Sidebar />
        <div className="flex flex-col md:ml-[220px] lg:ml-[280px]">
          <div className="fixed top-20 left-4 z-40 md:hidden">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline" size="icon">
                  <Menu className="h-5 w-5" />
                  <span className="sr-only">{t('openNavigation')}</span>
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="flex flex-col p-0">
                <SheetTitle className="sr-only">
                  {t('navigationTitle')}
                </SheetTitle>
                <SheetDescription className="sr-only">
                  {t('navigationDescription')}
                </SheetDescription>
                <MobileSidebar />
              </SheetContent>
            </Sheet>
          </div>
          <main className="flex flex-1 flex-col gap-4 p-4 pt-16 pb-20 md:pt-4 lg:gap-6 lg:p-6 lg:pb-20">
            {children}
          </main>
        </div>
      </div>
    </AdditionalMessagesProvider>
  );
}
