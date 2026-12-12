export const YEAR = 2027;
export const SHOW_MS = 459_000;

export function localTarget() {
  return new Date(YEAR, 0, 1).getTime();
}

export function countdown(now: number, target: number) {
  const seconds = Math.max(0, Math.ceil((target - now) / 1000));
  if (seconds > 10) return { phase: "COUNTDOWN", seconds } as const;
  if (seconds > 0) return { phase: "FINAL_COUNTDOWN", seconds } as const;
  if (now < target + SHOW_MS) return { phase: "CELEBRATING", seconds } as const;
  return { phase: "COMPLETED", seconds } as const;
}

export function timeParts(seconds: number) {
  return [
    Math.floor(seconds / 86400),
    Math.floor(seconds / 3600) % 24,
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ];
}

export type Clock = {
  phase: "INITIALIZING" | ReturnType<typeof countdown>["phase"];
  seconds: number;
  minute: number;
  zone: string;
  visible: boolean;
  reduced: boolean;
  playback: "auto" | "off" | "static" | number;
};

export const initialClock: Clock = {
  phase: "INITIALIZING",
  seconds: 0,
  minute: 0,
  zone: "",
  visible: false,
  reduced: true,
  playback: "auto",
};

type Reading = Pick<Clock, "zone" | "minute" | "visible" | "reduced"> & {
  now: number;
  target: number;
};

export function showingFireworks(clock: Clock) {
  if (!clock.visible) return false;
  if (clock.reduced) return clock.playback === "static";
  return (
    typeof clock.playback === "number" ||
    (clock.phase === "CELEBRATING" && clock.playback === "auto")
  );
}

// A numeric playback value is an absolute manual deadline, independent of midnight.
export function updateClock(
  previous: Clock,
  reading: Reading,
  toggle = false,
): Clock {
  const { now, target, ...display } = reading;
  const time = countdown(now, target);
  let playback = previous.playback;
  if (time.seconds > 0) {
    playback = "auto";
  } else if (toggle) {
    if (showingFireworks(previous)) playback = "off";
    else playback = display.reduced ? "static" : now + SHOW_MS;
  } else if (
    (playback === "static" && !display.reduced) ||
    (typeof playback === "number" &&
      (display.reduced || now >= playback || now < playback - SHOW_MS))
  ) {
    playback = "off";
  }

  const next = { ...time, ...display, playback };
  return (Object.keys(next) as (keyof Clock)[]).every(
    (key) => previous[key] === next[key],
  )
    ? previous
    : next;
}

export function nextTick(now: number, deadline: number | null) {
  const second = 1000 - (now % 1000);
  return deadline !== null && deadline > now
    ? Math.min(second, deadline - now)
    : second;
}
