import { NextResponse } from 'next/server';
import { z } from 'zod';

import { reportError } from './error-alerts';
import type { ErrorResponse } from './types';

type ErrorClass = abstract new (...args: never[]) => Error;

interface RouteFailure {
  /** What the log and the alert say about an error that nobody expected. */
  title: string;
  /** What the client reads about that error. */
  message: string;
  /** The errors that the route expects, by the status that answers them. */
  statuses?: Record<number, ErrorClass[]>;
}

/** A request that cannot go on: it has no session, no permission or no valid data. */
export class RequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'RequestError';
  }
}

export function toErrorResponse(
  error: unknown,
  { title, message, statuses = {} }: RouteFailure,
): NextResponse<ErrorResponse> {
  if (error instanceof RequestError)
    return NextResponse.json<ErrorResponse>(
      { error: error.message, details: error.details },
      { status: error.status },
    );

  if (error instanceof Error)
    for (const [status, errorClasses] of Object.entries(statuses))
      if (errorClasses.some((errorClass) => error instanceof errorClass))
        return NextResponse.json<ErrorResponse>(
          { error: error.message, errorCode: error.name },
          { status: Number(status) },
        );

  reportError(title, error);
  return NextResponse.json<ErrorResponse>({ error: message }, { status: 500 });
}

export function parseInput<Schema extends z.ZodType>(
  input: unknown,
  schema: Schema,
  message = 'Validation failed',
): z.output<Schema> {
  const { success, data, error } = schema.safeParse(input);
  if (!success) throw new RequestError(message, 400, z.flattenError(error));
  return data;
}

export async function readBody<Schema extends z.ZodType>(
  request: Request,
  schema: Schema,
  message?: string,
): Promise<z.output<Schema>> {
  const body = await readJson(request);
  return parseInput(body, schema, message);
}

const readJson = async (request: Request): Promise<unknown> => {
  try {
    const body: unknown = await request.json();
    return body;
  } catch (error) {
    if (error instanceof SyntaxError)
      throw new RequestError('The request body is not valid JSON', 400);
    throw error;
  }
};
