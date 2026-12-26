import { getLiveProduct } from '../live-product';
import { ProductPurchase } from './product-purchase';

interface LivePurchaseProps {
  productId: string;
}

export async function LivePurchase({ productId }: Readonly<LivePurchaseProps>) {
  const product = await getLiveProduct(productId);

  return <ProductPurchase product={product} />;
}
