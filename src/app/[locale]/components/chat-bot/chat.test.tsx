import { render, screen, cleanup, waitFor } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import type { UseFormReturn } from 'react-hook-form';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
  vi,
  type Mock,
} from 'vitest';

import type { ChatEvent, RecommendedProduct } from '@/features/chat/types';
import {
  chatRequestSchema,
  type ChatMessageForm,
  type ChatRequest,
} from '@/features/chat/validators';

import { Chat } from './chat';

vi.mock('next-intl', () => ({
  useTranslations: () =>
    Object.assign((key: string) => key, { has: () => true }),
  useLocale: () => 'en',
}));

const mockUseSession = vi.hoisted(() => vi.fn());

vi.mock('@/lib/auth-client', () => ({
  authClient: { useSession: mockUseSession },
}));

vi.mock('./chat-button', () => ({
  ChatButton: ({ onClick }: { onClick: () => void }) => (
    <button data-testid="chat-button" onClick={onClick}>
      Chat
    </button>
  ),
}));

vi.mock('./chat-window', () => ({
  ChatWindow: ({
    form,
    onSubmit,
    messages,
    onNewConversation,
  }: {
    form: UseFormReturn<ChatMessageForm>;
    onSubmit: (values: ChatMessageForm) => Promise<void>;
    messages: { id: string; content: string }[];
    onNewConversation: () => void;
  }) => (
    <>
      <div>
        {messages.map((message) => (
          <p key={message.id}>{message.content}</p>
        ))}
      </div>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        <input placeholder="chat-message" {...form.register('message')} />
        <button type="submit">Send</button>
        <button type="button" onClick={onNewConversation}>
          New conversation
        </button>
      </form>
    </>
  ),
}));

const aspen: RecommendedProduct = {
  id: '1',
  name: 'Aspen',
  priceCents: 1_999,
  stock: 3,
  imageUrl: null,
  category: null,
};

const signInAs = (userId: string | null) => {
  mockUseSession.mockReturnValue({
    data: userId ? { user: { id: userId } } : null,
    isPending: false,
  });
};

const buildStream = (events: ChatEvent[]) =>
  new Response(events.map((event) => `${JSON.stringify(event)}\n`).join(''));

const buildAnswer = (
  response: string,
  recommendedProducts: RecommendedProduct[] = [],
) =>
  buildStream([{ type: 'answer', answer: { response, recommendedProducts } }]);

const ask = async (user: UserEvent, question: string) => {
  const input = screen.getByPlaceholderText('chat-message');
  await user.click(input);
  await user.paste(question);
  await user.click(screen.getByRole('button', { name: 'Send' }));
};

const getSentRequest = (fetchMock: Mock, callIndex: number): ChatRequest =>
  JSON.parse(fetchMock.mock.calls[callIndex][1].body);

beforeEach(() => {
  signInAs(null);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Chat', () => {
  test('does not send a message when the input is empty', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();

    render(<Chat />);
    await user.click(screen.getByRole('button', { name: 'Send' }));

    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('does not send a whitespace-only message', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();

    render(<Chat />);
    await user.type(screen.getByPlaceholderText('chat-message'), '   ');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('sends the message and clears the input', async () => {
    const fetchMock = vi.fn().mockResolvedValue(buildAnswer('Hello!'));
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();

    render(<Chat />);
    const input = screen.getByPlaceholderText('chat-message');
    await user.type(input, 'Hello');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(input).toHaveValue(''));
  });

  test('shows the localized controlled error when the AI provider fails', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        Response.json({ errorCode: 'ChatProcessingError' }, { status: 500 }),
      );
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();

    render(<Chat />);
    await user.type(screen.getByPlaceholderText('chat-message'), 'Hello');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    expect(await screen.findByText('ChatProcessingError')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send' })).toBeEnabled();
  });

  test('puts the message back in the input when it could not be answered', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('Network down'))
      .mockResolvedValueOnce(buildAnswer('Aspen helps.'));
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();

    render(<Chat />);
    await ask(user, 'What helps with fear?');
    expect(await screen.findByText('error')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByPlaceholderText('chat-message')).toHaveValue(
        'What helps with fear?',
      ),
    );
    await user.click(screen.getByRole('button', { name: 'Send' }));

    expect(await screen.findByText('Aspen helps.')).toBeInTheDocument();
    expect(getSentRequest(fetchMock, 1)).toEqual({
      message: 'What helps with fear?',
      chatHistory: [],
    });
    await waitFor(() =>
      expect(screen.getByPlaceholderText('chat-message')).toHaveValue(''),
    );
  });

  test('keeps answering after many questions and long answers', async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation(async () => buildAnswer('a'.repeat(5000)));
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();

    render(<Chat />);
    for (let question = 1; question <= 12; question++) {
      await ask(user, `Question ${question}`);
      await waitFor(() =>
        expect(screen.getAllByText('a'.repeat(5000))).toHaveLength(question),
      );
    }

    expect(fetchMock).toHaveBeenCalledTimes(12);
    const lastRequest = getSentRequest(fetchMock, 11);
    expect(chatRequestSchema.safeParse(lastRequest).success).toBe(true);
    expect(lastRequest.chatHistory).toHaveLength(20);
    expect(lastRequest.chatHistory[0]).toEqual({
      role: 'user',
      content: 'Question 2',
    });
  });

  test('sends the product names when the previous answer had no text', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(buildAnswer('', [aspen]))
      .mockResolvedValueOnce(buildAnswer('It is $19.99.'));
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();

    render(<Chat />);
    await ask(user, 'What helps with fear?');
    await waitFor(() =>
      expect(screen.getByPlaceholderText('chat-message')).toHaveValue(''),
    );
    await ask(user, 'How much is it?');
    await screen.findByText('It is $19.99.');

    expect(getSentRequest(fetchMock, 1).chatHistory).toEqual([
      { role: 'user', content: 'What helps with fear?' },
      { role: 'assistant', content: 'Aspen' },
    ]);
  });

  test('shows the answer while it is written and replaces it with the whole one', async () => {
    const { readable, writable } = new TransformStream<
      Uint8Array<ArrayBuffer>
    >();
    const writer = writable.getWriter();
    const send = (text: string) => writer.write(new TextEncoder().encode(text));
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(readable)));
    const user = userEvent.setup();

    render(<Chat />);
    await ask(user, 'What helps with fear?');
    await send('{"type":"text","text":"Aspen "}\n{"type":"text",');
    expect(await screen.findByText('Aspen')).toBeInTheDocument();
    await send('"text":"helps"}\n');
    expect(await screen.findByText('Aspen helps')).toBeInTheDocument();
    await send(
      '{"type":"answer","answer":{"response":"Aspen helps.","recommendedProducts":[]}}\n',
    );
    await writer.close();

    expect(await screen.findByText('Aspen helps.')).toBeInTheDocument();
    expect(screen.queryByText('Aspen helps')).not.toBeInTheDocument();
  });

  test('removes an answer that stopped halfway and gives the question back', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(buildStream([{ type: 'text', text: 'Aspen hel' }])),
    );
    const user = userEvent.setup();

    render(<Chat />);
    await ask(user, 'What helps with fear?');

    expect(await screen.findByText('ChatProcessingError')).toBeInTheDocument();
    expect(screen.queryByText('Aspen hel')).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByPlaceholderText('chat-message')).toHaveValue(
        'What helps with fear?',
      ),
    );
  });

  test('starts a new conversation and ignores an answer that was on its way', async () => {
    const lateAnswer = Promise.withResolvers<ReturnType<typeof buildAnswer>>();
    const fetchMock = vi
      .fn()
      .mockReturnValueOnce(lateAnswer.promise)
      .mockResolvedValueOnce(buildAnswer('Second answer'));
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();

    render(<Chat />);
    await ask(user, 'First question');
    await user.click(screen.getByRole('button', { name: 'New conversation' }));
    expect(screen.queryByText('First question')).not.toBeInTheDocument();
    expect(screen.getByText('welcome')).toBeInTheDocument();

    lateAnswer.resolve(buildAnswer('First answer'));
    await ask(user, 'Second question');
    expect(await screen.findByText('Second answer')).toBeInTheDocument();
    expect(screen.queryByText('First answer')).not.toBeInTheDocument();
    expect(getSentRequest(fetchMock, 1).chatHistory).toEqual([]);
  });

  test.each([
    { change: 'the customer signs out', nextUserId: null },
    { change: 'another user signs in', nextUserId: 'customer-2' },
  ])('clears the conversation when $change', async ({ nextUserId }) => {
    signInAs('customer-1');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(buildAnswer('Your order was shipped.')),
    );
    const user = userEvent.setup();

    const { rerender } = render(<Chat />);
    await ask(user, 'Where is my order?');
    await screen.findByText('Your order was shipped.');
    signInAs(nextUserId);
    rerender(<Chat />);

    expect(
      screen.queryByText('Your order was shipped.'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Where is my order?')).not.toBeInTheDocument();
    expect(screen.getByText('welcome')).toBeInTheDocument();
  });

  test('keeps the conversation when a visitor signs in', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(buildAnswer('Please sign in.')),
    );
    const user = userEvent.setup();

    const { rerender } = render(<Chat />);
    await ask(user, 'Where is my order?');
    await screen.findByText('Please sign in.');
    signInAs('customer-1');
    rerender(<Chat />);

    expect(screen.getByText('Please sign in.')).toBeInTheDocument();
  });
});
