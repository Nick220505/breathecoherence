import { afterEach, describe, expect, test, vi } from 'vitest';

import { GET } from './route';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('API documentation page', () => {
  test('does not exist in production', () => {
    vi.stubEnv('NODE_ENV', 'production');

    expect(GET().status).toBe(404);
  });

  test('shows the description of the API during development', async () => {
    vi.stubEnv('NODE_ENV', 'development');

    const response = GET();
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain('BreatheCoherence API');
    expect(html).toContain('/openapi.json');
  });
});
