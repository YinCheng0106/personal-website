"use client";

import { useEffect, useState, type ReactNode } from "react";

export function QuietTerrain() {
  const [drawing, setDrawing] = useState<ReactNode>(null);

  useEffect(() => {
    // Capture the entry date before loading. Prefetching a link to the
    // homepage must not download the drawing or put a date in static HTML.
    const entered = new Date();
    let active = true;
    import("./terrainDrawing").then(
      ({ drawTerrain }) => {
        if (active) setDrawing(drawTerrain(entered));
      },
      () => {
        // A failed decorative chunk must leave the original homepage usable.
      },
    );
    return () => {
      active = false;
    };
  }, []);

  return drawing;
}
