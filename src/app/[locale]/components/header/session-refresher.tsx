'use client';

import { useEffect, useRef } from 'react';

import { usePathname, useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';

export function SessionRefresher() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, refetch } = authClient.useSession();
  const role = session?.user.role;
  const previousRole = useRef(role);

  useEffect(() => {
    void refetch();
  }, [pathname, refetch]);

  useEffect(() => {
    if (previousRole.current && previousRole.current !== role) {
      router.refresh();
    }
    previousRole.current = role;
  }, [role, router]);

  return null;
}
