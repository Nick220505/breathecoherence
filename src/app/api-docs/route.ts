import { ApiReference } from '@scalar/nextjs-api-reference';

export const GET =
  process.env.NODE_ENV === 'production'
    ? () => new Response(null, { status: 404 })
    : ApiReference({
        url: '/openapi.json',
        pageTitle: 'BreatheCoherence API',
      });
