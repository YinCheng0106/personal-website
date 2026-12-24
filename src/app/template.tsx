"use client";

import { ReactNode, useEffect, useRef } from "react";
import { useSelectedLayoutSegment } from "next/navigation";

export default function Template({ children }: { children: ReactNode }) {
  const shell = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // A native jump can land after the router reads the URL but before it
    // replaces the history entry. The browser still identifies the target.
    const target = shell.current?.querySelector(
      "#projects:target, .blog-page article :is(h2, h3, h4):target",
    );
    if (!target?.id || location.hash) return;

    // Let the router attach its history handlers. Do not scroll, move focus,
    // add an entry, or overwrite a more recent navigation.
    const frame = requestAnimationFrame(() => {
      if (!location.hash && target.matches(":target")) {
        history.replaceState(null, "", "#" + encodeURIComponent(target.id));
      }
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  if (useSelectedLayoutSegment() === "time") return <div>{children}</div>;

  return (
    <div ref={shell} className="page-transition">
      {children}
    </div>
  );
}
