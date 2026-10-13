'use client';

interface OrdersLayoutProps {
  children: React.ReactNode;
}

export default function OrdersLayout({
  children,
}: Readonly<OrdersLayoutProps>) {
  return <div className="orders-container">{children}</div>;
}
