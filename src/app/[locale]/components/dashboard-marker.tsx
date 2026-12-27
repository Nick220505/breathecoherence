'use client';

import { usePathname } from '@/i18n/navigation';

/**
 * Tells the layout that the dashboard is on screen. It looks at the address
 * because the pages people leave stay hidden in the document, so an attribute
 * inside the dashboard would still be found from the store.
 */
export function DashboardMarker() {
  const isDashboard = usePathname().split('/')[1] === 'dashboard';

  return isDashboard ? <span hidden data-dashboard /> : null;
}
