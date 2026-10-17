import '@testing-library/jest-dom/vitest';
import { describe, expect, test, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

import { RequestReturnButton } from './request-return-button';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('react-hook-form', () => ({
  useForm: () => ({
    formState: { errors: {} },
    clearErrors: vi.fn(),
    reset: vi.fn(),
    handleSubmit: (fn: (data: unknown) => void) => (e: Event) => {
      e?.preventDefault?.();
      fn({});
    },
  }),
  FormProvider: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

vi.mock('@hookform/resolvers/zod', () => ({
  zodResolver: () => () => ({}),
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
  },
}));

class ResizeObserverMock {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}
global.ResizeObserver = ResizeObserverMock;

describe('RequestReturnButton', () => {
  afterEach(() => {
    cleanup();
  });

  test('renders request return button when can request', () => {
    render(
      <RequestReturnButton
        orderId="1"
        orderStatus="PAID"
        requestStatus={null}
      />,
    );
    expect(screen.getByText('request')).toBeInTheDocument();
  });

  test('renders status when request already exists', () => {
    render(
      <RequestReturnButton
        orderId="1"
        orderStatus="PAID"
        requestStatus="REQUESTED"
      />,
    );
    expect(screen.getByText(/statusLabel/)).toBeInTheDocument();
  });

  test('returns null when cannot request', () => {
    const { container } = render(
      <RequestReturnButton
        orderId="1"
        orderStatus="PENDING"
        requestStatus={null}
      />,
    );
    expect(container.firstChild).toBeNull();
  });
});
