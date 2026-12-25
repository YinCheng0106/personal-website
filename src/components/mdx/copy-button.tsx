"use client";

import { useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { useHydrated } from "@/components/use-hydrated";

export function CopyButton({ getText }: { getText: () => string }) {
  const [copied, setCopied] = useState(false);

  const attempt = useRef(0);
  const hydrated = useHydrated();
  const Icon = copied ? Check : Copy;

  const handleCopy = async () => {
    const current = ++attempt.current;
    setCopied(false);
    try {
      await navigator.clipboard.writeText(getText());
    } catch {
      // Permission denied or Clipboard API unavailable. Leave retry enabled.
      return;
    }
    if (attempt.current !== current) return;
    setCopied(true);
    setTimeout(() => {
      if (attempt.current === current) setCopied(false);
    }, 2000);
  };

  if (!hydrated) return null;

  return (
    <button
      onClick={handleCopy}
      className="bg-background/80 hover:bg-accent absolute top-2 right-2 flex size-8 items-center justify-center rounded-md border opacity-0 backdrop-blur transition-all group-hover:opacity-100"
      aria-label="複製程式碼"
    >
      <Icon
        aria-hidden="true"
        size={16}
        className={`transition-all duration-200 ${copied ? "scale-110 text-green-500" : ""}`}
      />
    </button>
  );
}
