'use client';

import { CircleUserRound, LogOut, Package, User } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { getPathname, Link } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';

export function UserMenu() {
  const t = useTranslations('UserMenu');
  const locale = useLocale();
  const { data: session } = authClient.useSession();

  const handleSignOut = async () => {
    try {
      const { error } = await authClient.signOut();

      if (error) {
        toast.error(t('signoutError'));
        return;
      }

      window.location.assign(getPathname({ href: '/', locale }));
    } catch {
      toast.error(t('signoutError'));
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="overflow-hidden rounded-full motion-safe:hover:scale-110 motion-safe:active:scale-90"
          aria-label={session ? t('open') : t('openGuest')}
        >
          {session ? (
            <Avatar className="h-8 w-8">
              <AvatarFallback className="from-brand-600 to-brand-accent-600 bg-linear-to-br text-white">
                {session.user.name[0]}
              </AvatarFallback>
            </Avatar>
          ) : (
            <CircleUserRound className="size-6" />
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="bg-background/95 w-56 backdrop-blur-lg"
      >
        <AnimatePresence>
          {session?.user ? (
            <>
              <DropdownMenuItem asChild>
                <Link
                  href={{ pathname: '/account' }}
                  className="flex items-center gap-2"
                >
                  <User className="h-4 w-4" />
                  <span className="font-medium">{t('account')}</span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link
                  href={{ pathname: '/account/orders' }}
                  className="flex items-center gap-2"
                >
                  <Package className="h-4 w-4" />
                  {t('orders')}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => void handleSignOut()}
                className="flex items-center gap-2 text-red-500 hover:text-red-600 focus:text-red-600"
              >
                <LogOut className="h-4 w-4" />
                {t('signout')}
              </DropdownMenuItem>
            </>
          ) : (
            <>
              <DropdownMenuItem asChild>
                <Link
                  href={{ pathname: '/login' }}
                  className="flex items-center gap-2"
                >
                  <User className="h-4 w-4" />
                  {t('login')}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link
                  href={{ pathname: '/register' }}
                  className="flex items-center gap-2"
                >
                  <User className="h-4 w-4" />
                  {t('register')}
                </Link>
              </DropdownMenuItem>
            </>
          )}
        </AnimatePresence>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
