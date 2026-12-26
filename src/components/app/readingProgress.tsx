"use client";

import * as motion from "motion/react-m";
import { useScroll, useSpring } from "motion/react";

export function ReadingProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 30,
    restDelta: 0.001,
  });

  return (
    <motion.div
      style={{ scaleX }}
      className="bg-primary fixed inset-x-0 top-0 z-50 h-0.5 origin-left"
      aria-hidden
    />
  );
}
