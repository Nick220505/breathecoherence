'use client';

import { Fragment, useLayoutEffect, useState } from 'react';

interface ResetOnLeaveProps {
  children: React.ReactNode;
}

export function ResetOnLeave({ children }: Readonly<ResetOnLeaveProps>) {
  const [visit, setVisit] = useState(0);

  useLayoutEffect(() => () => setVisit((currentVisit) => currentVisit + 1), []);

  return <Fragment key={visit}>{children}</Fragment>;
}
