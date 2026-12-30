// The build and the visitor can be in different time zones.
export function taipeiDay(date: Date) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

// Each cell spans six units in the 600 by 720 viewBox.
const columns = 100,
  rows = 120,
  stride = columns + 1;

export function terrainSeed(day: string) {
  let a = 7169;
  for (const c of "YinCheng/" + day)
    a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return a;
}

function seeded(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Warp the coordinates at four scales before sampling the tilted peaks.
function heightField(seed: number) {
  const r = seeded(seed),
    table = Float32Array.from({ length: 4096 }, () => 2 * r() - 1);
  const sample = (i: number, j: number) => table[(i & 63) + 64 * (j & 63)];
  function noise(x: number, y: number) {
    const i = Math.floor(x),
      j = Math.floor(y);
    let u = x - i,
      v = y - j;
    u *= u * (3 - 2 * u);
    v *= v * (3 - 2 * v);
    return (
      (1 - v) * ((1 - u) * sample(i, j) + u * sample(i + 1, j)) +
      v * ((1 - u) * sample(i, j + 1) + u * sample(i + 1, j + 1))
    );
  }
  const z = new Float32Array(stride * (rows + 1)),
    angle = (r() - 0.5) * 0.77,
    ca = Math.cos(angle),
    sa = Math.sin(angle);
  // Center, horizontal and vertical spread, amplitude. The last peak carves a saddle.
  const peaks = [
    [0.56, 0.34, 0.134, 0.212, 0.82],
    [0.39, 0.64, 0.12, 0.146, 0.91],
    [0.72, 0.59, 0.119, 0.093, 0.42],
    [0.3, 0.31, 0.091, 0.113, 0.34],
    [0.6, 0.77, 0.078, 0.115, 0.26],
    [0.48, 0.496, 0.094, 0.071, -0.26],
  ];
  for (const p of peaks) {
    p[0] += (r() - 0.5) * 0.111;
    p[1] += (r() - 0.5) * 0.102;
    p[2] *= 0.84 + 0.3 * r();
    p[4] *= 0.9 + 0.26 * r();
  }
  let hi = 0;
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= columns; i++) {
      const x = i / columns - 0.5,
        y = j / rows - 0.5;
      const u = x * ca - y * sa + 0.5,
        v = x * sa + y * ca + 0.5;
      const a =
        u +
        0.078 * noise(3 * u, 3 * v) +
        0.035 * noise(9 * u, 9 * v) +
        0.012 * noise(21 * u, 21 * v) +
        0.005 * noise(46 * u, 46 * v);
      const b =
        v +
        0.078 * noise(3 * u + 14, 3 * v) +
        0.033 * noise(10 * u, 10 * v + 17) +
        0.011 * noise(22 * u, 22 * v + 3) +
        0.004 * noise(47 * u, 47 * v + 7);
      let h =
        0.133 * noise(6 * a, 6 * b + 31) +
        0.062 * noise(12 * a, 12 * b + 12) +
        0.034 * noise(24 * u, 24 * v) +
        0.012 * noise(47 * u, 47 * v) -
        0.135 * Math.abs(noise(5 * a + 9, 5 * b));
      for (let k = 0; k < peaks.length; k++) {
        const p = peaks[k],
          dx =
            (a -
              p[0] +
              (b - p[1]) * (k === 0 ? 0.39 : k === 1 ? -0.24 : 0.13)) /
            p[2],
          dy = (b - p[1]) / p[3];
        h += p[4] * Math.exp(-0.5 * (dx * dx + dy * dy));
      }
      z[i + j * stride] = h;
      hi = Math.max(hi, h);
    }
  for (let i = 0; i < z.length; i++) z[i] /= hi;
  return z;
}

// Marching squares. Edge IDs are shared by adjacent cells. Resolve saddles
// from the bilinear determinant before tracing continuous polylines.
function contour(z: Float32Array, h: number) {
  type Point = [number, number];
  const edges = new Map<number, number[]>();
  function join(a: number, b: number) {
    const neighbors = edges.get(a);
    if (neighbors) neighbors.push(b);
    else edges.set(a, [b]);
  }
  // Even IDs cross the horizontal edge, odd IDs the vertical one.
  function point(k: number): Point {
    const n = k >> 1,
      d = k & 1 ? stride : 1,
      f = (h - z[n]) / (z[n + d] - z[n]);
    return [
      6 * ((n % stride) + (d === 1 ? f : 0)),
      6 * (Math.floor(n / stride) + (d === stride ? f : 0)),
    ];
  }
  function link(a: number, b: number) {
    join(a, b);
    join(b, a);
  }
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < columns; i++) {
      const n = i + j * stride,
        a = z[n] - h,
        b = z[n + 1] - h,
        c = z[n + 1 + stride] - h,
        d = z[n + stride] - h;
      const mask =
        (a >= 0 ? 1 : 0) |
        (b >= 0 ? 2 : 0) |
        (c >= 0 ? 4 : 0) |
        (d >= 0 ? 8 : 0);
      if (mask === 0 || mask === 15) continue;
      const top = n * 2,
        left = top + 1,
        right = top + 3,
        bottom = top + stride * 2;
      switch (mask) {
        case 1:
        case 14:
          link(left, top);
          break;
        case 2:
        case 13:
          link(top, right);
          break;
        case 3:
        case 12:
          link(left, right);
          break;
        case 4:
        case 11:
          link(right, bottom);
          break;
        case 6:
        case 9:
          link(top, bottom);
          break;
        case 7:
        case 8:
          link(left, bottom);
          break;
        default:
          if (a * c > b * d) {
            link(top, right);
            link(left, bottom);
          } else {
            link(left, top);
            link(right, bottom);
          }
      }
    }

  // Walk open contours from their ends first, then the remaining closed rings.
  const seen = new Set<number>(),
    num = (x: number) => Math.round(x * 10) / 10;
  let result = "";
  function trace(start: number) {
    if (seen.has(start)) return;
    const p: Point[] = [];
    let k: number | undefined = start;
    while (k !== undefined && !seen.has(k)) {
      seen.add(k);
      const v = point(k),
        last = p[p.length - 1];
      if (!last || (v[0] - last[0]) ** 2 + (v[1] - last[1]) ** 2 > 18)
        p.push(v);
      k = edges.get(k)?.find((n) => !seen.has(n));
    }
    // Drop small fragments and smooth through successive segment midpoints.
    if (p.length < 6) return;
    const ring = edges.get(start)?.length === 2;
    const mid = (a: Point, b: Point) =>
      num((a[0] + b[0]) / 2) + " " + num((a[1] + b[1]) / 2);
    result += "M" + mid(p[0], ring ? p[p.length - 1] : p[0]) + "Q";
    for (let i = 0; i < p.length; i++) {
      const u = p[i],
        v = p[i + 1] || (ring ? p[0] : u);
      result += num(u[0]) + " " + num(u[1]) + " " + mid(u, v) + " ";
    }
    if (ring) result += "Z";
  }
  for (const [k, v] of edges) if (v.length === 1) trace(k);
  for (const k of edges.keys()) trace(k);
  return result;
}

// Density is the number of steps per unit of relief, not the path count.
// Keep the original height window and accent every fifth visible level.
export function terrainPaths(seed: number) {
  const field = heightField(seed);
  const paths: { d: string; opacity: number }[] = [];
  const start = 0.103,
    density = 20;
  for (let h = start; h < 0.989; h += 1 / density) {
    const d = contour(field, h);
    if (!d) continue;
    const alpha =
      Math.min(1, 0.25 + (h - start) * 4.6) *
      (paths.length % 5 === 2 ? 1 : 0.82);
    paths.push({ d, opacity: Number(alpha.toFixed(2)) });
  }
  return paths;
}
