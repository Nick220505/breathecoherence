import type { ChatEvent } from './types';

const LINE_BREAK = '\n';

const serializeEvent = (event: ChatEvent): string =>
  `${JSON.stringify(event)}${LINE_BREAK}`;

/**
 * Sends one event per line. A failure closes the stream without the answer,
 * because the status of the response was already sent.
 */
export function createEventStream(
  firstEvent: ChatEvent,
  nextEvents: AsyncGenerator<ChatEvent, void>,
): ReadableStream<Uint8Array> {
  const lines = new ReadableStream<string>({
    start(controller) {
      controller.enqueue(serializeEvent(firstEvent));
    },
    async pull(controller) {
      try {
        const { value, done } = await nextEvents.next();
        if (done) controller.close();
        else controller.enqueue(serializeEvent(value));
      } catch {
        controller.close();
      }
    },
    async cancel() {
      await nextEvents.return();
    },
  });
  return lines.pipeThrough(new TextEncoderStream());
}

export async function* readEvents(
  body: ReadableStream<Uint8Array<ArrayBuffer>>,
): AsyncGenerator<ChatEvent, void> {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader();
  let unfinishedLine = '';

  for (
    let chunk = await reader.read();
    !chunk.done;
    chunk = await reader.read()
  ) {
    const lines = `${unfinishedLine}${chunk.value}`.split(LINE_BREAK);
    unfinishedLine = lines.pop() ?? '';
    for (const line of lines) {
      const event: ChatEvent = JSON.parse(line);
      yield event;
    }
  }
}
