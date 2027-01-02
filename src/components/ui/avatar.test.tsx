import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { Avatar, AvatarFallback, AvatarImage } from './avatar';

const { mockImage } = vi.hoisted(() => ({
  mockImage: { hasLoaded: true },
}));

function UserAvatar() {
  return (
    <Avatar>
      <AvatarImage src="/camila.png" alt="Camila" />
      <AvatarFallback>CR</AvatarFallback>
    </Avatar>
  );
}

beforeEach(() => {
  vi.stubGlobal(
    'Image',
    class {
      onload = () => undefined;
      onerror = () => undefined;

      set src(_src: string) {
        queueMicrotask(() =>
          mockImage.hasLoaded ? this.onload() : this.onerror(),
        );
      }
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Avatar', () => {
  test('shows the photo once it has loaded', async () => {
    mockImage.hasLoaded = true;
    render(<UserAvatar />);

    expect(await screen.findByRole('img', { name: 'Camila' })).toHaveAttribute(
      'src',
      '/camila.png',
    );
    expect(screen.queryByText('CR')).not.toBeInTheDocument();
  });

  test('keeps the initials when the photo cannot be loaded', async () => {
    mockImage.hasLoaded = false;
    render(<UserAvatar />);

    expect(await screen.findByText('CR')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  test('shows the initials when there is no photo', () => {
    render(
      <Avatar>
        <AvatarFallback>CR</AvatarFallback>
      </Avatar>,
    );

    expect(screen.getByText('CR')).toBeInTheDocument();
  });
});
