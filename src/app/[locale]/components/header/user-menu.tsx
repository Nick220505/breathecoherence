'use client';

import { CircleUserRound, LogOut, Package, User } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLinkItem,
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
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="overflow-hidden"
            aria-label={session ? t('open') : t('openGuest')}
          />
        }
      >
        {session ? (
          <Avatar className="size-8">
            <AvatarFallback className="bg-primary text-primary-foreground">
              {session.user.name[0]}
            </AvatarFallback>
          </Avatar>
        ) : (
          <CircleUserRound className="size-5" />
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {session?.user ? (
          <>
            <DropdownMenuLinkItem
              render={
                <Link
                  href={{ pathname: '/account' }}
                  className="flex items-center gap-2"
                />
              }
            >
              <User className="size-4" />
              <span className="font-medium">{t('account')}</span>
            </DropdownMenuLinkItem>
            <DropdownMenuLinkItem
              render={
                <Link
                  href={{ pathname: '/account/orders' }}
                  className="flex items-center gap-2"
                />
              }
            >
              <Package className="size-4" />
              {t('orders')}
            </DropdownMenuLinkItem>
            <DropdownMenuItem
              variant="destructive"
              onClick={() => void handleSignOut()}
            >
              <LogOut className="size-4" />
              {t('signout')}
            </DropdownMenuItem>
          </>
        ) : (
          <>
            <DropdownMenuLinkItem
              render={
                <Link
                  href={{ pathname: '/login' }}
                  className="flex items-center gap-2"
                />
              }
            >
              <User className="size-4" />
              {t('login')}
            </DropdownMenuLinkItem>
            <DropdownMenuLinkItem
              render={
                <Link
                  href={{ pathname: '/register' }}
                  className="flex items-center gap-2"
                />
              }
            >
              <User className="size-4" />
              {t('register')}
            </DropdownMenuLinkItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
