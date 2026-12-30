"use client";

import { useEffect, useRef } from "react";
import { taipeiDay, terrainPaths, terrainSeed } from "@/lib/quiet-terrain";
import styles from "./quietTerrain.module.css";

type Terrain = { day: string; paths: ReturnType<typeof terrainPaths> };

// Share only the latest drawing across client navigations. Never cache the clock.
let latest: Terrain | undefined;

function adaptInk(svg: SVGSVGElement) {
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let dark = root.classList.contains("dark");
  let animation: Animation | undefined;
  let keyboardItem: Element | null = null;

  // Radix activates a menu item with a zero-detail click on Enter or Space.
  function onClick(event: MouseEvent) {
    keyboardItem =
      event.detail === 0 && event.target instanceof Element
        ? event.target.closest('[role="menuitem"]')
        : null;
  }
  const cancel = () => animation?.cancel();
  // Observe the resolved class, including system changes. next-themes suppresses
  // CSS transitions during a switch, so animate just the stroke after it applies.
  const observer = new MutationObserver(() => {
    const next = root.classList.contains("dark");
    if (dark === next) return;
    dark = next;
    cancel();
    const instant = keyboardItem?.isConnected || reduce.matches;
    keyboardItem = null;
    if (instant || !svg.getClientRects().length) return;
    animation = svg.animate(
      [{ stroke: "var(--muted-foreground)" }, { stroke: "var(--foreground)" }],
      { duration: 185, easing: "cubic-bezier(.22,.68,.24,1)" },
    );
  });
  observer.observe(root, { attributes: true, attributeFilter: ["class"] });
  document.addEventListener("click", onClick, true);
  reduce.addEventListener("change", cancel);
  return () => {
    observer.disconnect();
    document.removeEventListener("click", onClick, true);
    reduce.removeEventListener("change", cancel);
    cancel();
  };
}

export function drawTerrain(entered: Date) {
  const day = taipeiDay(entered);
  if (latest?.day !== day) {
    latest = { day, paths: terrainPaths(terrainSeed(day)) };
  }
  return <TerrainDrawing terrain={latest} />;
}

function TerrainDrawing({ terrain }: { terrain: Terrain }) {
  const svg = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (svg.current) return adaptInk(svg.current);
  }, []);

  return (
    <div
      className={styles.terrain}
      data-terrain={terrain.day}
      aria-hidden="true"
      inert
    >
      <svg
        ref={svg}
        viewBox="0 0 600 720"
        fill="none"
        strokeLinejoin="round"
        strokeLinecap="round"
        focusable="false"
      >
        {terrain.paths.map(({ d, opacity }, level) => (
          <path
            key={level}
            d={d}
            opacity={opacity}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
    </div>
  );
}
