"use client";

import { useRef } from "react";
import Link from "next/link";
import { showingFireworks, timeParts, YEAR, type Clock } from "./clock";
import { Fireworks } from "./fireworks";
import { lighting } from "./lighting";
import { useClock } from "./use-clock";
import styles from "./midnight.module.css";

const units = ["天", "時", "分", "秒"];
const announcements = {
  INITIALIZING: "",
  COUNTDOWN: "",
  FINAL_COUNTDOWN: "進入最後十秒，2027 即將到來。",
  CELEBRATING: "新年快樂！新的一年，祝大家平安順利。",
  COMPLETED: "2027 新年快樂，跨年倒數已結束。",
};

function Countdown({ seconds }: { seconds: number }) {
  const values = timeParts(seconds);
  return (
    <div
      role="timer"
      className={styles.timer}
      data-long={values[0] >= 100}
      aria-label="距離元旦零時"
    >
      {values.map((value, i) => (
        <span key={units[i]} className={styles.group}>
          <span className={styles.value}>{String(value).padStart(2, "0")}</span>
          <span className={styles.unit}>{units[i]}</span>
        </span>
      ))}
    </div>
  );
}

function Face({ clock }: { clock: Clock }) {
  switch (clock.phase) {
    case "INITIALIZING":
    case "COUNTDOWN":
      return (
        <>
          <h1 className={styles.title}>
            迎向 <span>{YEAR}</span>
          </h1>
          {clock.phase === "INITIALIZING" ? (
            <time className={styles.date} dateTime="2027-01-01T00:00">
              2027.01.01 · 00:00
            </time>
          ) : (
            <Countdown seconds={clock.seconds} />
          )}
          <p className={styles.wish}>每一次結束，都是新的開始。</p>
        </>
      );
    case "FINAL_COUNTDOWN":
      return (
        <>
          <div role="timer" className={styles.final}>
            <span key={clock.seconds}>{clock.seconds}</span>
            <span className="sr-only">秒</span>
          </div>
          <h1 className={styles.wish}>{YEAR}，即將到來。</h1>
        </>
      );
    case "CELEBRATING":
    case "COMPLETED":
      return (
        <>
          <h1 className={styles.greeting}>
            新年快樂 <span className={styles.year}>{YEAR}</span>
          </h1>
          <p className={styles.wish}>新的一年，祝大家平安順利。</p>
        </>
      );
  }
}

export function Midnight() {
  const face = useRef<HTMLDivElement>(null);
  const { clock, toggle } = useClock();
  const { daylight, style } = lighting(clock.minute);
  const celebrating =
    clock.phase === "CELEBRATING" || clock.phase === "COMPLETED";
  const playing = showingFireworks(clock);
  const label = clock.reduced
    ? playing
      ? "隱藏煙火"
      : "顯示靜態煙火"
    : playing
      ? "停止煙火"
      : "重播煙火";

  return (
    <div
      className={styles.stage}
      data-phase={clock.phase}
      data-day={daylight}
      style={style}
    >
      <header className={styles.header}>
        <Link
          className={styles.brand}
          href="/"
          prefetch={false}
          aria-label="YinCheng 首頁"
        >
          YinCheng
        </Link>
        <span className={styles.edition} aria-hidden="true">
          {YEAR}
        </span>
      </header>
      <div className={styles.center}>
        {playing && (
          <Fireworks still={clock.reduced} face={face} daylight={daylight} />
        )}
        <div ref={face} className={styles.face}>
          <Face clock={clock} />
          {celebrating && (
            <button className={styles.replay} type="button" onClick={toggle}>
              {label}
            </button>
          )}
        </div>
      </div>
      <footer className={styles.footer}>
        {clock.zone && (
          <>
            <span>{clock.zone}</span>
            <span aria-hidden="true"> · </span>
          </>
        )}
        裝置當地時間
      </footer>
      <p role="status" className="sr-only">
        {announcements[clock.phase]}
      </p>
    </div>
  );
}
