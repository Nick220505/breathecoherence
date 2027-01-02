import { ResetOnLeave } from '@/components/reset-on-leave';

interface AuthTemplateProps {
  children: React.ReactNode;
}

export default function AuthTemplate({
  children,
}: Readonly<AuthTemplateProps>) {
  return <ResetOnLeave>{children}</ResetOnLeave>;
}
