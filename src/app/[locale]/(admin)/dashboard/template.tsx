import { ResetOnLeave } from '@/components/reset-on-leave';

interface DashboardTemplateProps {
  children: React.ReactNode;
}

export default function DashboardTemplate({
  children,
}: Readonly<DashboardTemplateProps>) {
  return <ResetOnLeave>{children}</ResetOnLeave>;
}
