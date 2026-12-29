import { beforeEach, describe, expect, test, vi } from 'vitest';
import { z } from 'zod';

import { reportError } from './error-alerts';
import {
  parseInput,
  readBody,
  RequestError,
  toErrorResponse,
} from './route-errors';

vi.mock('./error-alerts', () => ({ reportError: vi.fn() }));

class MissingError extends Error {
  constructor() {
    super('Not here');
    this.name = 'MissingError';
  }
}
class BusyError extends Error {}

const failure = {
  title: 'Error reading the thing:',
  message: 'Failed to read the thing',
  statuses: { 404: [MissingError], 409: [BusyError] },
};
const schema = z.object({ name: z.string() });
const buildRequest = (body: string) =>
  new Request('http://localhost/api/things', { method: 'POST', body });

beforeEach(() => {
  vi.clearAllMocks();
});

describe('toErrorResponse', () => {
  test('answers an expected error with its status and code', async () => {
    const response = toErrorResponse(new MissingError(), failure);

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: 'Not here',
      errorCode: 'MissingError',
    });
    expect(reportError).not.toHaveBeenCalled();
  });

  test('answers a bad request with its details', async () => {
    const response = toErrorResponse(
      new RequestError('Validation failed', 400, { fieldErrors: {} }),
      failure,
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: 'Validation failed',
      details: { fieldErrors: {} },
    });
    expect(reportError).not.toHaveBeenCalled();
  });

  test.each([new Error('password=secret'), 'a text'])(
    'reports an unexpected error and hides it from the client',
    async (error) => {
      const response = toErrorResponse(error, failure);

      expect(response.status).toBe(500);
      await expect(response.json()).resolves.toEqual({
        error: 'Failed to read the thing',
      });
      expect(reportError).toHaveBeenCalledExactlyOnceWith(
        'Error reading the thing:',
        error,
      );
    },
  );
});

describe('readBody', () => {
  test('returns the valid data', async () => {
    await expect(
      readBody(buildRequest('{"name":"Rose","extra":1}'), schema),
    ).resolves.toEqual({ name: 'Rose' });
  });

  test.each(['{"name":', '', 'name=Rose'])(
    'rejects the body "%s", which is not JSON',
    async (body) => {
      await expect(readBody(buildRequest(body), schema)).rejects.toMatchObject({
        status: 400,
        message: 'The request body is not valid JSON',
      });
    },
  );

  test('rejects data that is not valid and says where', async () => {
    await expect(readBody(buildRequest('{}'), schema)).rejects.toMatchObject({
      status: 400,
      message: 'Validation failed',
      details: { fieldErrors: { name: [expect.any(String)] } },
    });
  });

  test('does not blame the client for a body that could not be read', async () => {
    const request = buildRequest('{}');
    await request.text();

    await expect(readBody(request, schema)).rejects.toBeInstanceOf(TypeError);
  });
});

test('parseInput can say what was not valid', () => {
  expect(() => parseInput(null, schema, 'Invalid week')).toThrow(
    'Invalid week',
  );
});
