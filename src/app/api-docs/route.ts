import { ApiReference } from '@scalar/nextjs-api-reference';

/** The description of the API lives outside `public`, so nobody can download it. */
export async function GET() {
  if (process.env.NODE_ENV === 'production') {
    return new Response(null, { status: 404 });
  }

  const { default: content } = await import('../../../docs/openapi.json');

  return ApiReference({
    content,
    pageTitle: 'BreatheCoherence API',
  })();
}
