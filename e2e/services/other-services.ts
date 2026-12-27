import { createHash } from 'node:crypto';

import { delay } from 'msw';
import { http, HttpResponse } from 'msw/http';

import {
  ASSISTANT_INTERRUPTION,
  ASSISTANT_OUTAGE,
  DRAWING_URL,
  LEAKED_PASSWORD,
  ORDERS_QUESTION,
  PHOTOS_URL,
  SLOW_ANSWER,
  UNREACHABLE_EMAIL_PREFIX,
} from './settings.ts';
import { state } from './state.ts';

const HASH_PREFIX_LENGTH = 5;
const ANSWER_PAUSE = 2_000;

const leakedHash = createHash('sha1')
  .update(LEAKED_PASSWORD)
  .digest('hex')
  .toUpperCase();

const emailHandlers = [
  http.post<
    never,
    { to: string | string[]; subject: string; html?: string; text?: string }
  >('https://api.resend.com/emails', async ({ request }) => {
    const { to, subject, html = '', text = '' } = await request.json();
    const recipient = [to].flat().join(', ');
    if (recipient.startsWith(UNREACHABLE_EMAIL_PREFIX))
      return HttpResponse.json(
        {
          statusCode: 422,
          name: 'validation_error',
          message: 'The address does not exist',
        },
        { status: 422 },
      );

    state.emails.push({ to: recipient, subject, html, text });
    return HttpResponse.json({ id: crypto.randomUUID() });
  }),
];

const translationHandlers = [
  http.post('https://api-free.deepl.com/v2/translate', async ({ request }) => {
    const body = await request.text();
    const texts = body.startsWith('{')
      ? [JSON.parse(body).text].flat()
      : new URLSearchParams(body).getAll('text');
    return HttpResponse.json({
      translations: texts.map((text: string) => ({
        text: `${text} (es)`,
        detected_source_language: 'EN',
        billed_characters: text.length,
      })),
    });
  }),
];

const writeAnswer = (pieces: string[], pause: number) =>
  new ReadableStream<string>({
    async start(controller) {
      for (const [index, text] of pieces.entries()) {
        if (index > 0) await delay(pause);
        const part = {
          candidates: [
            {
              content: { role: 'model', parts: [{ text }] },
              index: 0,
              ...(index > 0 && { finishReason: 'STOP' }),
            },
          ],
          usageMetadata: {
            promptTokenCount: 1,
            candidatesTokenCount: 1,
            totalTokenCount: 2,
          },
        };
        controller.enqueue(`data: ${JSON.stringify(part)}\n\n`);
      }
      controller.close();
    },
  });

const assistantHandlers = [
  http.post<
    { model: string },
    {
      contents: { parts: { text: string }[] }[];
      systemInstruction?: { parts: { text: string }[] };
    }
  >(
    'https://generativelanguage.googleapis.com/v1beta/models/:model',
    async ({ request }) => {
      const { contents, systemInstruction } = await request.json();
      const question = contents.at(-1)?.parts.at(-1)?.text ?? '';
      if (question.includes(ASSISTANT_OUTAGE))
        return HttpResponse.json(
          { error: { code: 400, message: 'Outage', status: 'UNAVAILABLE' } },
          { status: 400 },
        );

      const productId = /product ([\w-]+)/.exec(question)?.[1];
      const knownOrders = systemInstruction?.parts
        .flatMap(({ text }) => text.split('\n'))
        .filter((line) => line.startsWith('- Order #'));
      const answer = {
        response: question.includes(ORDERS_QUESTION)
          ? knownOrders?.join('\n')
          : `You asked: **${question}**`,
        recommendedProductIds: productId ? [productId] : [],
      };
      const text = JSON.stringify(answer);
      const start = text.slice(0, text.length / 3);
      const isInterrupted = question.includes(ASSISTANT_INTERRUPTION);
      const pieces = isInterrupted
        ? [start]
        : [start, text.slice(start.length)];
      const pause = question.includes(SLOW_ANSWER) ? ANSWER_PAUSE : 0;
      return new HttpResponse(
        writeAnswer(pieces, pause).pipeThrough(new TextEncoderStream()),
        { headers: { 'Content-Type': 'text/event-stream' } },
      );
    },
  ),
];

const photoHandlers = [
  http.put('https://vercel.com/api/blob', async ({ request }) => {
    const pathname = new URL(request.url).searchParams.get('pathname') ?? '';
    const url = `${PHOTOS_URL}/${pathname}`;
    const contentType = request.headers.get('x-content-type') ?? 'image/png';
    state.photos.set(url, {
      content: await request.arrayBuffer(),
      contentType,
    });
    return HttpResponse.json({
      url,
      downloadUrl: `${url}?download=1`,
      pathname,
      contentType,
      contentDisposition: 'inline',
      etag: '"test"',
    });
  }),
  http.post<never, { urls: string[] }>(
    'https://vercel.com/api/blob/delete',
    async ({ request }) => {
      const { urls } = await request.json();
      for (const url of urls) state.photos.delete(url);
      return HttpResponse.json(null);
    },
  ),
  http.get(DRAWING_URL, () =>
    HttpResponse.text(
      '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>',
      { headers: { 'Content-Type': 'image/svg+xml' } },
    ),
  ),
  http.get(`${PHOTOS_URL}/*`, ({ request }) => {
    const photo = state.photos.get(request.url);
    return photo
      ? HttpResponse.arrayBuffer(photo.content, {
          headers: { 'Content-Type': photo.contentType },
        })
      : new HttpResponse(null, { status: 404 });
  }),
];

const leakedPasswordHandlers = [
  http.get<{ prefix: string }>(
    'https://api.pwnedpasswords.com/range/:prefix',
    ({ params }) =>
      HttpResponse.text(
        leakedHash.startsWith(params.prefix.toUpperCase())
          ? `${leakedHash.slice(HASH_PREFIX_LENGTH)}:42`
          : `${'0'.repeat(leakedHash.length - HASH_PREFIX_LENGTH)}:1`,
      ),
  ),
];

export const otherHandlers = [
  ...emailHandlers,
  ...translationHandlers,
  ...assistantHandlers,
  ...photoHandlers,
  ...leakedPasswordHandlers,
];
