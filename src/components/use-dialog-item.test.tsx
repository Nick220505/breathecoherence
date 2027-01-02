import { act, renderHook } from '@testing-library/react';
import { describe, expect, test } from 'vitest';

import { useDialogItem } from './use-dialog-item';

describe('useDialogItem', () => {
  test('keeps the item until the dialog has finished closing', () => {
    const { result } = renderHook(() => useDialogItem<string>());
    expect(result.current.item).toBeNull();
    expect(result.current.dialogProps.open).toBe(false);

    act(() => result.current.show('rose'));
    act(() => result.current.dialogProps.onOpenChangeComplete(true));
    expect(result.current.item).toBe('rose');
    expect(result.current.dialogProps.open).toBe(true);

    act(() => result.current.dialogProps.onOpenChange(false));
    expect(result.current.item).toBe('rose');
    expect(result.current.dialogProps.open).toBe(false);

    act(() => result.current.dialogProps.onOpenChangeComplete(false));
    expect(result.current.item).toBeNull();
  });

  test('closes when the page asks for it', () => {
    const { result } = renderHook(() => useDialogItem<string>());

    act(() => result.current.show('rose'));
    act(() => result.current.close());

    expect(result.current.item).toBe('rose');
    expect(result.current.dialogProps.open).toBe(false);
  });
});
