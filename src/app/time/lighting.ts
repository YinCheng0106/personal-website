import type { CSSProperties } from "react";

// Warmth peaks at dawn and dusk. Switch ink with the surface, never fade
// through low-contrast grey while moving between light and dark palettes.
export function lighting(minute: number) {
  const hour = minute / 60;
  const daylight = hour >= 6 && hour < 18;
  const dawn = Math.max(0, 1 - Math.abs(hour - 6) / 2);
  const dusk = Math.max(0, 1 - Math.abs(hour - 18) / 3);
  const twilight = Math.max(
    0,
    1 - Math.min(Math.abs(hour - 6), Math.abs(hour - 18)) * 1.5,
  );
  return {
    daylight,
    style: {
      "--warmth": Math.max(dawn, dusk) * (1 - twilight),
      "--twilight": `${twilight * 100}%`,
      "--contrast": `${Math.min(1, twilight * 1.6) * 100}%`,
      "--source": hour < 12 ? "18%" : "82%",
    } as CSSProperties,
  };
}
