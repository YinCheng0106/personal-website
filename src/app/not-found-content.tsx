"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { notoSerifTC } from "@/app/fonts";
import * as motion from "motion/react-m";
import { MotionFeatures } from "@/components/app/motion-features";
import { Icon } from "@iconify-icon/react";
import NumberFlow from "@number-flow/react";
import { Button } from "@/components/ui/button";

type Mode = "speed" | "average";

export default function NotFound() {
  return (
    <MotionFeatures>
      <Scoreboard />
    </MotionFeatures>
  );
}

function Scoreboard() {
  const [mode, setMode] = useState<Mode | null>(null);
  const [displayText, setDisplayText] = useState("");

  const modeData = {
    speed: {
      fullText: "速球經過請注意安全",
      unit: "KPH",
      value: 404,
    },
    average: {
      fullText: "四割人！聯盟頂尖打者",
      unit: "AVG",
      value: 0.404,
    },
  };

  const current = mode ? modeData[mode] : modeData.speed;

  useEffect(() => {
    // Keep a readable 404 until the animated score is ready.
    const frame = requestAnimationFrame(() => {
      setMode(Math.random() > 0.5 ? "speed" : "average");
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "auto";
    };
  }, []);

  useEffect(() => {
    if (!mode) return;
    let i = 0;
    const timer = setInterval(() => {
      if (i <= current.fullText.length) {
        setDisplayText(current.fullText.substring(0, i));
        i++;
      } else {
        clearInterval(timer);
      }
    }, 100);
    return () => clearInterval(timer);
  }, [mode, current.fullText]);

  return (
    <main className="not-found bg-background fixed inset-0 flex flex-col items-center justify-center gap-6 select-none">
      <div className="flex items-baseline gap-3">
        <h2
          className={`${notoSerifTC.className} text-[min(6rem,28vw)] leading-normal font-bold text-red-600 sm:text-9xl dark:text-red-500`}
        >
          {mode ? (
            <NumberFlow
              value={current.value}
              format={
                mode === "average"
                  ? { minimumFractionDigits: 3, maximumFractionDigits: 3 }
                  : {}
              }
            />
          ) : (
            "404"
          )}
        </h2>
        <motion.span
          key={mode + "unit"}
          initial={mode ? { opacity: 0, x: -20 } : false}
          animate={{ opacity: 1, x: 0 }}
          className={`${notoSerifTC.className} text-muted-foreground text-2xl sm:text-3xl`}
        >
          {current.unit}
        </motion.span>
      </div>
      <p
        className={`${notoSerifTC.className} text-muted-foreground text-center text-base font-bold sm:text-lg`}
      >
        {mode ? displayText : "找不到頁面"}
        <motion.span
          animate={{ opacity: [1, 0] }}
          transition={{ duration: 0.5, repeat: Infinity }}
          className="bg-accent-foreground ml-1 inline-block h-6 w-1"
        />{" "}
      </p>
      <motion.div
        tabIndex={-1}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
      >
        <Button asChild variant="ghost" size="lg" className="font-medium">
          <Link href="/">返回首頁</Link>
        </Button>
      </motion.div>
      <motion.div
        animate={{
          x: [-1200, 1200],
          y: mode === "speed" ? [190, 190] : [1000, -1000],
          rotate: [-360, 360],
        }}
        transition={{
          duration: mode === "speed" ? 0.5 : 3.5,
          repeat: Infinity,
          repeatDelay: 8,
          ease: "easeInOut",
        }}
        className="pointer-events-none absolute text-5xl"
        style={{ top: mode === "speed" ? "12%" : "15%" }}
      >
        <Icon icon="mdi:baseball" width={56} />
      </motion.div>
    </main>
  );
}
