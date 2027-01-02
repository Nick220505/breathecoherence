import { describe, expect, test, vi } from 'vitest';

import { createEventStream, readEvents } from './events';
import type { ChatEvent } from './types';

const firstEvent: ChatEvent = { type: 'text', text: 'El Álamo\n' };
const lastEvent: ChatEvent = {
  type: 'answer',
  answer: { response: 'El Álamo ayuda.', recommendedProducts: [] },
};

const generateEvents = async function* (events: ChatEvent[], error?: Error) {
  yield* events;
  if (error) throw error;
};

const splitIntoBytes = () =>
  new TransformStream<Uint8Array, Uint8Array<ArrayBuffer>>({
    transform(chunk, controller) {
      for (const byte of chunk) controller.enqueue(new Uint8Array([byte]));
    },
  });

const collect = async (stream: ReadableStream<Uint8Array>) => {
  const events: ChatEvent[] = [];
  for await (const event of readEvents(stream.pipeThrough(splitIntoBytes())))
    events.push(event);
  return events;
};

describe('chat events', () => {
  test('arrive complete even when the network splits them anywhere', async () => {
    const stream = createEventStream(firstEvent, generateEvents([lastEvent]));

    await expect(collect(stream)).resolves.toEqual([firstEvent, lastEvent]);
  });

  test('end without the answer when the assistant fails halfway', async () => {
    const stream = createEventStream(
      firstEvent,
      generateEvents([], new Error('Connection lost')),
    );

    await expect(collect(stream)).resolves.toEqual([firstEvent]);
  });

  test('stop the assistant when the customer leaves', async () => {
    const events = generateEvents([lastEvent]);
    const stop = vi.spyOn(events, 'return');

    await createEventStream(firstEvent, events).cancel();

    await vi.waitFor(() => expect(stop).toHaveBeenCalledOnce());
  });
});
