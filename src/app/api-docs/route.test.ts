import { afterEach, describe, expect, test, vi } from 'vitest';

import { GET } from './route';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('API documentation page', () => {
  test('does not exist in production', async () => {
    vi.stubEnv('NODE_ENV', 'production');

    expect((await GET()).status).toBe(404);
  });

  test('shows the description of the API during development', async () => {
    vi.stubEnv('NODE_ENV', 'development');

    const response = await GET();
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain('BreatheCoherence API');
    expect(html).toContain('Confirm a card payment');
  });
});
