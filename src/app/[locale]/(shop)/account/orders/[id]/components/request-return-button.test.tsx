import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import es from '@/messages/es.json';

import { RequestReturnButton } from './request-return-button';

const { mockFetch, mockRefresh } = vi.hoisted(() => ({
  mockFetch: vi.fn(),
  mockRefresh: vi.fn(),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn() } }));

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

class ResizeObserverMock {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}
global.ResizeObserver = ResizeObserverMock;

const openDialog = () => {
  render(
    <NextIntlClientProvider locale="es" messages={es}>
      <RequestReturnButton
        orderId="order-1"
        returnableItems={[
          {
            orderItemId: 'item-1',
            productName: 'Olivo',
            essenceNames: null,
            base: 'water',
            availableQuantity: 2,
          },
          {
            orderItemId: 'item-2',
            productName: 'Cubo',
            essenceNames: null,
            base: null,
            availableQuantity: 1,
          },
        ]}
      />
    </NextIntlClientProvider>,
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Solicitar devolución o cambio' }),
  );
};

const setUnits = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByRole('spinbutton', { name: label }), {
    target: { value },
  });

const writeReason = (reason: string) =>
  fireEvent.change(screen.getByRole('textbox', { name: 'Motivo' }), {
    target: { value: reason },
  });

const submit = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Enviar solicitud' }));

describe('RequestReturnButton', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', mockFetch);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  test('requests an exchange of the chosen units', async () => {
    mockFetch.mockResolvedValue(Response.json({}, { status: 201 }));
    openDialog();

    expect(screen.getByRole('radio', { name: 'Devolución' })).toBeChecked();
    fireEvent.click(screen.getByRole('radio', { name: 'Cambio' }));
    setUnits(/Olivo/, '1');
    writeReason('El frasco llegó roto');
    submit();

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith('Solicitud enviada'),
    );
    expect(mockFetch).toHaveBeenCalledWith(
      '/api/orders/order-1/return-requests',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(JSON.parse(mockFetch.mock.calls[0]?.[1].body)).toEqual({
      type: 'EXCHANGE',
      reason: 'El frasco llegó roto',
      items: [{ orderItemId: 'item-1', quantity: 1 }],
    });
    expect(mockRefresh).toHaveBeenCalledOnce();
  });

  test('explains every invalid field in the language of the page', async () => {
    openDialog();
    submit();

    expect(
      await screen.findByText('Escribe un motivo de entre 5 y 1000 caracteres'),
    ).toBeInTheDocument();
    expect(screen.getByText('Elige al menos una unidad')).toBeInTheDocument();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  test('stops asking for units as soon as one is chosen', async () => {
    openDialog();
    submit();
    await screen.findByText('Elige al menos una unidad');
    setUnits(/Olivo/, '1');

    await waitFor(() =>
      expect(
        screen.queryByText('Elige al menos una unidad'),
      ).not.toBeInTheDocument(),
    );
  });

  test('does not accept more units than can be returned', async () => {
    openDialog();
    setUnits(/Olivo/, '3');
    writeReason('El frasco llegó roto');
    submit();

    expect(
      await screen.findByText(
        'Escribe un número entero entre 0 y las unidades disponibles',
      ),
    ).toBeInTheDocument();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  test('explains why the server refused the request', async () => {
    mockFetch.mockResolvedValue(
      Response.json(
        { errorCode: 'ReturnQuantityExceededError' },
        { status: 409 },
      ),
    );
    openDialog();
    setUnits(/Cubo/, '1');
    writeReason('No era lo que esperaba');
    submit();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Pediste más unidades de las que quedan por devolver.',
    );
    expect(toast.success).not.toHaveBeenCalled();
  });
});
