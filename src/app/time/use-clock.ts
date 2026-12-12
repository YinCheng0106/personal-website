import { useEffect, useState } from "react";
import { initialClock, localTarget, nextTick, updateClock } from "./clock";

const preference = "(prefers-reduced-motion: reduce)";

// Re-resolve the zone and target together, even when the UTC offset hasn't changed.
function readClock(reduced: boolean, visible: boolean) {
  const date = new Date();
  return {
    now: date.getTime(),
    target: localTarget(),
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    minute: date.getHours() * 60 + date.getMinutes(),
    reduced,
    visible,
  };
}

export function useClock() {
  const [clock, setClock] = useState(initialClock);
  const deadline = typeof clock.playback === "number" ? clock.playback : null;

  useEffect(() => {
    const media = window.matchMedia(preference);
    let timer: number | undefined;
    function sync() {
      window.clearTimeout(timer);
      const reading = readClock(media.matches, !document.hidden);
      setClock((previous) => updateClock(previous, reading));
      if (reading.visible) {
        timer = window.setTimeout(sync, nextTick(reading.now, deadline));
      }
    }
    function suspend() {
      window.clearTimeout(timer);
      setClock((previous) => ({ ...previous, visible: false }));
    }
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("pageshow", sync);
    window.addEventListener("pagehide", suspend);
    window.addEventListener("focus", sync);
    media.addEventListener("change", sync);
    sync();
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pageshow", sync);
      window.removeEventListener("pagehide", suspend);
      window.removeEventListener("focus", sync);
      media.removeEventListener("change", sync);
    };
  }, [deadline]);

  function toggle() {
    const reading = readClock(
      window.matchMedia(preference).matches,
      !document.hidden,
    );
    setClock((previous) => updateClock(previous, reading, true));
  }
  return { clock, toggle };
}
