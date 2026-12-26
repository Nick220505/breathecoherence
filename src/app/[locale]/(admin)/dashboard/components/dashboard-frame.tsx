import { getLocale, getMessages } from 'next-intl/server';

import { AdditionalMessagesProvider } from '@/components/providers/additional-messages-provider';
import { hasPermission } from '@/features/auth/permissions';
import { authService } from '@/features/auth/service';
import { getDashboardMessages } from '@/i18n/client-messages';
import { redirect } from '@/i18n/navigation';

import { Sidebar } from './sidebar';

interface DashboardFrameProps {
  children: React.ReactNode;
}

export async function DashboardFrame({
  children,
}: Readonly<DashboardFrameProps>) {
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

  const messages = await getMessages();

  return (
    <AdditionalMessagesProvider messages={getDashboardMessages(messages)}>
      <div data-dashboard className="flex max-md:flex-col">
        <Sidebar />
        <div className="mx-auto w-full max-w-7xl min-w-0 flex-1 px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
          {children}
        </div>
      </div>
    </AdditionalMessagesProvider>
  );
}
