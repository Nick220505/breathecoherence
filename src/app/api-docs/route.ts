import { ApiReference } from '@scalar/nextjs-api-reference';

export function GET() {
  if (process.env.NODE_ENV === 'production') {
    return new Response(null, { status: 404 });
  }

  return ApiReference({
    url: '/openapi.json',
    pageTitle: 'BreatheCoherence API',
  })();
}
