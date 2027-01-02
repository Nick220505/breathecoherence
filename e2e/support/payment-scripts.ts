export const DECLINED_CARD = '4000000000000002';
export const ACCEPTED_CARD = '4242424242424242';
/** Stripe answers that this payment was already made. */
export const ALREADY_PAID_CARD = '4000000000000077';

/**
 * Runs in the browser in place of Stripe.js. It draws one card field and
 * offers only the methods that the checkout uses.
 */
export function fakeStripeScript(): void {
  const field = document.createElement('label');
  field.textContent = 'Card number';
  const input = document.createElement('input');
  field.append(input);

  const paymentElement = {
    mount: (parent: HTMLElement) => parent.append(field),
    unmount: () => field.remove(),
    destroy: () => field.remove(),
    update: () => undefined,
    on: () => paymentElement,
    off: () => paymentElement,
  };
  const elements = {
    create: () => paymentElement,
    getElement: () => paymentElement,
    update: () => undefined,
    submit: async () =>
      input.value
        ? {}
        : { error: { message: 'Your card number is incomplete.' } },
  };

  interface Confirmation {
    clientSecret: string;
    confirmParams: { return_url: string };
  }
  const stripe = {
    elements: () => elements,
    createToken: () => undefined,
    createPaymentMethod: () => undefined,
    confirmCardPayment: () => undefined,
    registerAppInfo: () => undefined,
    confirmPayment: async ({ clientSecret, confirmParams }: Confirmation) => {
      if (input.value === '4000000000000002')
        return { error: { message: 'Your card was declined.' } };

      const [paymentIntentId] = clientSecret.split('_secret_');
      await fetch(`/fake-stripe-payment/${paymentIntentId}`);
      if (input.value === '4000000000000077')
        return {
          error: {
            message: 'This payment was already made.',
            payment_intent: { id: paymentIntentId, status: 'succeeded' },
          },
        };

      const url = new URL(confirmParams.return_url);
      url.searchParams.set('payment_intent', paymentIntentId);
      url.searchParams.set('payment_intent_client_secret', clientSecret);
      url.searchParams.set('redirect_status', 'succeeded');
      window.location.assign(url);
      return {};
    },
  };
  Object.assign(window, { Stripe: () => stripe });
}

/** Runs in the browser in place of the PayPal script. */
export function fakePayPalScript(): void {
  class PaymentButton extends HTMLElement {
    connectedCallback() {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent =
        this.localName === 'paypal-button' ? 'PayPal' : 'Debit or credit card';
      this.append(button);
    }
  }
  customElements.define('paypal-button', PaymentButton);
  customElements.define(
    'paypal-basic-card-button',
    class extends PaymentButton {},
  );

  interface SessionOptions {
    onApprove: (approval: { orderId: string }) => Promise<void>;
  }
  const createSession = ({ onApprove }: SessionOptions) => ({
    start: async (_: unknown, order: Promise<{ orderId: string }>) => {
      const { orderId } = await order;
      await fetch(`/fake-paypal-approval/${orderId}`);
      await onApprove({ orderId });
    },
    cancel: () => undefined,
    destroy: () => undefined,
    hasReturned: () => false,
  });
  Object.assign(window, {
    paypal: {
      version: '6.0.0',
      createInstance: async () => ({
        findEligibleMethods: async () => ({ isEligible: () => false }),
        createPayPalOneTimePaymentSession: createSession,
        createPayPalGuestOneTimePaymentSession: createSession,
      }),
    },
  });
}
