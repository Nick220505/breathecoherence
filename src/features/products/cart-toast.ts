import { toast } from 'sonner';

import { openCartPanel } from './cart-panel';

interface CartToast {
  message: string;
  viewCartLabel: string;
}

export function showCartToast({ message, viewCartLabel }: CartToast) {
  toast.success(message, {
    action: { label: viewCartLabel, onClick: openCartPanel },
  });
}
