import { ResetOnLeave } from '@/components/reset-on-leave';

interface AppointmentsTemplateProps {
  children: React.ReactNode;
}

export default function AppointmentsTemplate({
  children,
}: Readonly<AppointmentsTemplateProps>) {
  return <ResetOnLeave>{children}</ResetOnLeave>;
}
