/**
 * Loaded by Node before the store starts. The requests that the store sends to
 * outside services are answered here, so a test never reaches a real one.
 */
import { HttpNetworkFrame } from 'msw/experimental';
import { setupServer } from 'msw/node';

import { startControlServer } from './control-server.ts';
import { otherHandlers } from './other-services.ts';
import { paypalHandlers } from './paypal.ts';
import { stripeHandlers } from './stripe.ts';

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

setupServer(...stripeHandlers, ...paypalHandlers, ...otherHandlers).listen({
  onUnhandledFrame({ frame, defaults }) {
    if (
      frame instanceof HttpNetworkFrame &&
      LOCAL_HOSTS.includes(new URL(frame.data.request.url).hostname)
    )
      return;

    defaults.error();
  },
});

startControlServer();
