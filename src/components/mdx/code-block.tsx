"use client";

import { useHorizontalScroll } from "@/components/scrollable-content";
import { CopyButton } from "./copy-button";

export function CodeBlock({ children }: { children: React.ReactNode }) {
  const { ref: preRef, props } =
    useHorizontalScroll<HTMLPreElement>("程式碼，可水平捲動");

  return (
    <div className="group relative">
      <pre
        ref={preRef}
        {...props}
        className="overflow-x-auto rounded-lg border bg-[#f6f8fa] p-4 dark:bg-[#161b22]"
      >
        {children}
      </pre>
      <CopyButton getText={() => preRef.current?.textContent ?? ""} />
    </div>
  );
}
