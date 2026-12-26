import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { DashboardMarker } from './dashboard-marker';

const usePathname = vi.hoisted(() => vi.fn<() => string>());

vi.mock('@/i18n/navigation', () => ({ usePathname }));

afterEach(() => {
  cleanup();
});

describe('DashboardMarker', () => {
  test.each(['/dashboard', '/dashboard/orders'])(
    'marks a page of the dashboard: %s',
    (pathname) => {
      usePathname.mockReturnValue(pathname);
      const { container } = render(<DashboardMarker />);

      expect(container.querySelector('[data-dashboard]')).not.toBeNull();
    },
  );

  test.each(['/', '/store', '/store/product/[id]', '/account/orders'])(
    'leaves the other pages with their footer and chat: %s',
    (pathname) => {
      usePathname.mockReturnValue(pathname);
      const { container } = render(<DashboardMarker />);

      expect(container).toBeEmptyDOMElement();
    },
  );
});
