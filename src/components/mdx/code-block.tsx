"use client";

import { useEffect, useRef, useState } from "react";
import { CopyButton } from "./copy-button";

export function CodeBlock({ children }: { children: React.ReactNode }) {
  const preRef = useRef<HTMLPreElement>(null);
  const [overflowing, setOverflowing] = useState(false);

  useEffect(() => {
    const pre = preRef.current;
    if (!pre) return;
    const observer = new ResizeObserver(() => {
      setOverflowing(pre.scrollWidth > pre.clientWidth);
    });
    observer.observe(pre);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="group relative">
      <pre
        ref={preRef}
        tabIndex={overflowing ? 0 : undefined}
        onKeyDown={(event) => {
          // WebKit can focus an overflowing pre without scrolling it on arrows.
          if (
            !overflowing ||
            event.altKey ||
            event.ctrlKey ||
            event.metaKey ||
            event.shiftKey
          )
            return;
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            event.currentTarget.scrollLeft +=
              event.key === "ArrowLeft" ? -40 : 40;
          }
        }}
        role={overflowing ? "group" : undefined}
        aria-label={overflowing ? "程式碼，可水平捲動" : undefined}
        className="overflow-x-auto rounded-lg border bg-[#f6f8fa] p-4 dark:bg-[#161b22]"
      >
        {children}
      </pre>
      <CopyButton getText={() => preRef.current?.textContent ?? ""} />
    </div>
  );
}
