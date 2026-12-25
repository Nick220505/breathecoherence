import { ShoppingCart } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { orderService } from '@/features/orders/service';

export async function OrdersCard() {
  const t = await getTranslations('OrdersCard');
  const orderCount = await orderService.getCount();

  return (
    <div className="bg-card flex items-center justify-center gap-6 rounded-lg border p-6 shadow-sm transition-all hover:shadow-md max-[475px]:flex-col max-[475px]:gap-3">
      <div className="bg-warning flex h-12 w-12 items-center justify-center rounded-full">
        <ShoppingCart className="text-warning-foreground h-6 w-6" />
      </div>
      <div className="text-center">
        <div className="text-3xl font-bold">{orderCount}</div>
        <div className="text-muted-foreground text-sm font-medium">
          {t('ordersLabel')}
        </div>
      </div>
    </div>
  );
}
