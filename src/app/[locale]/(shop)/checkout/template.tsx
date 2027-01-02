import { ResetOnLeave } from '@/components/reset-on-leave';

interface CheckoutTemplateProps {
  children: React.ReactNode;
}

export default function CheckoutTemplate({
  children,
}: Readonly<CheckoutTemplateProps>) {
  return <ResetOnLeave>{children}</ResetOnLeave>;
}
