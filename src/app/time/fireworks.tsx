import { useEffect, useRef, type RefObject } from "react";
import styles from "./midnight.module.css";

const night = ["#eed2a0", "#fff4de", "#cbd6ea", "#d6ad82"];
const day = ["#977043", "#ac7843", "#687f98", "#836346"];

// Each bloom uses a fixed set of ballistic paths. Sample by elapsed time, so
// a missed frame never spawns catch-up particles or changes their trajectory.
const sparks = Array.from({ length: 80 }, (_, i) => {
  const angle = i * 2.39996 + 0.08 * Math.sin(i * 13);
  const speed = 0.12 + 0.83 * Math.sqrt((i * 0.75488) % 1);
  return {
    dx: Math.cos(angle) * speed,
    dy: Math.sin(angle) * speed,
    lifetime: 1.7 + (i % 9) * 0.1,
  };
});

function bloom(
  ctx: CanvasRenderingContext2D,
  colors: string[],
  x: number,
  y: number,
  radius: number,
  age: number,
  tint: number,
) {
  if (age <= 0 || age >= 2.5) return;
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(0.85, radius / 90);
  const travel = 1 - Math.exp(-2.6 * age);
  const fall = 0.065 * age * age;
  const trail = travel * Math.min(1, 0.28 + age * 0.28);
  for (const [i, spark] of sparks.entries()) {
    if (age >= spark.lifetime) continue;
    const alpha = Math.min(age / 0.32, 1) * (1 - (age / spark.lifetime) ** 2);
    const px = x + radius * spark.dx * travel;
    const py = y + radius * (spark.dy * travel + fall);
    ctx.fillStyle = ctx.strokeStyle = colors[i % 5 === 0 ? 1 : tint];
    ctx.globalAlpha = alpha * (i % 3 === 0 ? 0.5 : 0.28);
    ctx.beginPath();
    ctx.moveTo(
      x + radius * spark.dx * trail,
      y + radius * (spark.dy * trail + fall * 0.18),
    );
    ctx.quadraticCurveTo(
      x + (radius * spark.dx * (trail + travel)) / 2,
      y + (radius * spark.dy * (trail + travel)) / 2,
      px,
      py,
    );
    ctx.stroke();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(px, py, ctx.lineWidth * (i % 3 ? 0.9 : 1.3), 0, 2 * Math.PI);
    ctx.fill();
  }
}

type Props = {
  still: boolean;
  daylight: boolean;
  face: RefObject<HTMLDivElement | null>;
};

export function Fireworks({ still, daylight, face }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const content = face.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !content) return;
    const colors = daylight ? day : night;
    const started = performance.now();
    let frame = 0;

    let w = 0,
      h = 0,
      side = 0,
      end = 0;

    const paint = (elapsed: number) => {
      const landscape = side > end;
      const radius = Math.min(
        165,
        (landscape ? side : end) * 0.38,
        Math.min(w, h) * 0.29,
      );
      ctx.clearRect(0, 0, w, h);
      const t = (elapsed + 0.4) % 4.2;
      const left = landscape ? side / 2 : w * 0.32;
      const top = landscape ? h * 0.32 : end * 0.46;
      bloom(ctx, colors, left, top, radius, t, 0);
      bloom(ctx, colors, w - left, h - top, radius * 0.84, (t + 3.45) % 4.2, 2);
      bloom(
        ctx,
        colors,
        landscape ? left : w * 0.72,
        landscape ? h * 0.74 : top,
        radius * 0.56,
        (t + 1.95) % 4.2,
        3,
      );
    };

    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      side = (w - content.offsetWidth) / 2;
      end = (h - content.offsetHeight) / 2;
      const ratio = Math.min(
        window.devicePixelRatio,
        2,
        Math.sqrt(3_000_000 / (w * h)),
      );
      canvas.width = Math.floor(w * ratio);
      canvas.height = Math.floor(h * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      if (still) paint(1);
    };
    function animate(now: number) {
      paint((now - started) / 1000);
      frame = requestAnimationFrame(animate);
    }
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    observer.observe(content);
    if (!still) frame = requestAnimationFrame(animate);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [still, daylight, face]);

  return <canvas ref={ref} className={styles.fireworks} aria-hidden="true" />;
}
