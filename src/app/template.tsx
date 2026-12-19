"use client";

import { ReactNode } from "react";
import { useSelectedLayoutSegment } from "next/navigation";
import { motion } from "motion/react";

export default function Template({ children }: { children: ReactNode }) {
  // Keep the clock shell visible before hydration, including without JS.
  if (useSelectedLayoutSegment() === "time") return <div>{children}</div>;

  return (
    <motion.div
      className="page-transition"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5, ease: "easeInOut" }}
    >
      {children}
    </motion.div>
  );
}
