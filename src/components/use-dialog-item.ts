import { useState } from 'react';

/**
 * The item that a dialog shows. It stays until the dialog has finished closing:
 * removing the dialog before that cuts its closing animation.
 */
export function useDialogItem<Item>() {
  const [item, setItem] = useState<Item | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  return {
    item,
    show: (newItem: Item) => {
      setItem(newItem);
      setIsOpen(true);
    },
    close: () => setIsOpen(false),
    dialogProps: {
      open: isOpen,
      onOpenChange: setIsOpen,
      onOpenChangeComplete: (open: boolean) => {
        if (!open) setItem(null);
      },
    },
  };
}
