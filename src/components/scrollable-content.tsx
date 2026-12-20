"use client";

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";

export function useHorizontalScroll<T extends HTMLElement>(label: string) {
  const ref = useRef<T>(null);
  const [overflowing, setOverflowing] = useState<boolean | null>(null);

  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const measure = () => setOverflowing(box.scrollWidth > box.clientWidth);
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    // A font or image can resize the intrinsic content without resizing its box.
    if (box.firstElementChild) observer.observe(box.firstElementChild);
    measure();
    return () => observer.disconnect();
  }, []);

  function onKeyDown(event: KeyboardEvent<T>) {
    // WebKit can focus a scroller without scrolling it on arrows.
    if (
      event.target !== event.currentTarget ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    )
      return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      event.currentTarget.scrollLeft += event.key === "ArrowLeft" ? -40 : 40;
    }
  }

  const props = overflowing
    ? { tabIndex: 0, role: "group", "aria-label": label, onKeyDown }
    : {};
  return { ref, props, overflowing };
}

export function ReadmePre({ children }: { children: ReactNode }) {
  const { ref, props } =
    useHorizontalScroll<HTMLPreElement>("README 程式碼，可水平捲動");
  return (
    <pre ref={ref} {...props}>
      {children}
    </pre>
  );
}

export function ScrollableTable({
  children,
  label,
  className,
  keyboardFallback = false,
}: {
  children: ReactNode;
  label: string;
  className: string;
  keyboardFallback?: boolean;
}) {
  const { ref, props, overflowing } =
    useHorizontalScroll<HTMLDivElement>(label);
  // Keep the existing server-rendered keyboard fallback until measured.
  const attributes =
    keyboardFallback && overflowing === null
      ? { tabIndex: 0, role: "region", "aria-label": label }
      : props;
  return (
    <div ref={ref} {...attributes} className={className}>
      {children}
    </div>
  );
}
