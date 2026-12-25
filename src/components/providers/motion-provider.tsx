'use client';

import { LazyMotion, MotionConfig } from 'motion/react';

interface MotionProviderProps {
  children: React.ReactNode;
}

const loadFeatures = async () => {
  const { motionFeatures } = await import('./motion-features');
  return motionFeatures;
};

export function MotionProvider({ children }: Readonly<MotionProviderProps>) {
  return (
    <LazyMotion features={loadFeatures} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}
