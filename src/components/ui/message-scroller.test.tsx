import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from './message-scroller';

const renderMessages = () =>
  render(
    <MessageScrollerProvider>
      <MessageScroller>
        <MessageScrollerViewport aria-label="Conversation">
          <MessageScrollerContent>
            <MessageScrollerItem messageId="1">Hello</MessageScrollerItem>
            <MessageScrollerItem messageId="2">
              How are you?
            </MessageScrollerItem>
          </MessageScrollerContent>
        </MessageScrollerViewport>
        <MessageScrollerButton>Latest message</MessageScrollerButton>
      </MessageScroller>
    </MessageScrollerProvider>,
  );

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('MessageScroller', () => {
  test('announces new messages and can be scrolled with the keyboard', async () => {
    const user = userEvent.setup();
    renderMessages();

    expect(screen.getByRole('log')).toHaveTextContent('HelloHow are you?');

    await user.tab();
    expect(screen.getByRole('region', { name: 'Conversation' })).toHaveFocus();
  });

  test('keeps the button out of reach when everything is in view', () => {
    renderMessages();

    const button = screen.getByText('Latest message');
    expect(button).toHaveAttribute('inert');
    expect(button).toHaveAttribute('tabindex', '-1');
  });

  test('takes the person to the latest message when it is out of view', async () => {
    const user = userEvent.setup();
    const scrollTo = vi.fn();
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(100);
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(500);
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 300, 500),
    );
    Element.prototype.scrollTo = scrollTo;
    renderMessages();

    const button = screen.getByRole('button', { name: 'Latest message' });
    await waitFor(() => expect(button).not.toHaveAttribute('inert'));
    scrollTo.mockClear();
    await user.click(button);

    expect(scrollTo).toHaveBeenCalledWith({ top: 400, behavior: 'smooth' });
  });
});
