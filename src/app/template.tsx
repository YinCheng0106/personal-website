"use client";

import { ReactNode } from "react";
import { useSelectedLayoutSegment } from "next/navigation";

export default function Template({ children }: { children: ReactNode }) {
  // Keep the clock shell visible before hydration, including without JS.
  if (useSelectedLayoutSegment() === "time") return <div>{children}</div>;

  return <div className="page-transition">{children}</div>;
}
