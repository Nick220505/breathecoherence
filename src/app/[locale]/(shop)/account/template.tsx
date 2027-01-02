import { ResetOnLeave } from '@/components/reset-on-leave';

interface AccountTemplateProps {
  children: React.ReactNode;
}

export default function AccountTemplate({
  children,
}: Readonly<AccountTemplateProps>) {
  return <ResetOnLeave>{children}</ResetOnLeave>;
}
