"use client";

import { LazyMotion, domAnimation } from "motion/react";
import type { ReactNode } from "react";

// Load gestures and animations synchronously, without drag or layout features.
export function MotionFeatures({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={domAnimation} strict>
      {children}
    </LazyMotion>
  );
}
