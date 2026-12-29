import { useRef, useState } from 'react';

import type { ErrorResponse } from '@/lib/types';

const isPasswordNeeded = (errorCode?: string) =>
  errorCode === 'PasswordConfirmationRequiredError';

interface FailedAnswer {
  error: { code?: string; message?: string } | null;
}

/**
 * Sends a change that may need the password again. When the server asks for it,
 * the dialog opens, and the same change is sent once more after a correct one.
 */
export function usePasswordConfirmation() {
  const [isOpen, setIsOpen] = useState(false);
  const answerRef = useRef<(isConfirmed: boolean) => void>(null);

  const askPassword = () =>
    new Promise<boolean>((resolve) => {
      answerRef.current = resolve;
      setIsOpen(true);
    });

  const closeDialog = (isConfirmed: boolean) => {
    setIsOpen(false);
    answerRef.current?.(isConfirmed);
    answerRef.current = null;
  };

  const sendConfirmed = async <Answer extends FailedAnswer>(
    send: () => Promise<Answer>,
  ): Promise<Answer> => {
    const firstAnswer = await send();
    if (!isPasswordNeeded(firstAnswer.error?.code)) return firstAnswer;
    if (!(await askPassword())) return firstAnswer;

    const secondAnswer = await send();
    return secondAnswer;
  };

  const fetchConfirmed = async (
    url: string,
    init: RequestInit,
  ): Promise<Response> => {
    const firstResponse = await fetch(url, init);
    if (firstResponse.status !== 403) return firstResponse;

    const { errorCode }: ErrorResponse = await firstResponse.clone().json();
    if (!isPasswordNeeded(errorCode)) return firstResponse;
    if (!(await askPassword())) return firstResponse;

    const secondResponse = await fetch(url, init);
    return secondResponse;
  };

  return {
    sendConfirmed,
    fetchConfirmed,
    passwordDialog: {
      open: isOpen,
      onConfirmed: () => closeDialog(true),
      onCancel: () => closeDialog(false),
    },
  };
}
