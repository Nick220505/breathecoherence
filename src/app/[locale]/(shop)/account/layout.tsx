import { redirect } from 'next/navigation';

import { auth } from '@/auth';

export default async function AccountLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();

  if (!session?.user) {
    return redirect('/login');
  }

  return <div className="container mx-auto px-4 py-8">{children}</div>;
}
