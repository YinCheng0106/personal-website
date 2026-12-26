type Size = { width: number; height: number };
const ratio = ({ width, height }: Size) => width / height;

// Keep one DOM order across breakpoints. At each breakpoint siblings share
// a grid row; their widths and starting offsets use the same row-height rule.
export function layout(photos: Size[], desktop: boolean) {
  const positions = [];
  const container = desktop ? 1248 : 896;
  let row = 0;
  while (positions.length < photos.length) {
    const group: Size[] = [];
    let sum = 0;
    for (const photo of photos.slice(
      positions.length,
      positions.length + (desktop ? 4 : 3),
    )) {
      const r = ratio(photo);
      const isolated = r >= 2.6 || r < 0.5;
      const shortTail = !desktop && photos.length - positions.length === 3;
      if (
        group.length &&
        (isolated || (!shortTail && sum >= (desktop ? 3.1 : 2.15)))
      )
        break;
      const height = (container - group.length * 12) / (sum + r);
      if (group.length >= 2 && height < (desktop ? 245 : 212)) break;
      group.push(photo);
      sum += r;
      if (isolated) break;
    }
    row++;
    const gap = (group.length - 1) * 12;
    // Do not stretch a short last row to fill the viewport.
    const cap = Math.min(desktop ? 420 : 390, ...group.map((p) => p.height));
    const width = (fraction: number, unit: string) =>
      `min(calc((${unit} - ${gap}px) * ${(fraction / sum).toFixed(7)}), ${(cap * fraction).toFixed(3)}px)`;
    let previous = 0;
    for (const [i, photo] of group.entries()) {
      const r = ratio(photo);
      positions.push({
        row,
        left: `calc(${width(previous, "100%")} + ${i * 12}px)`,
        width: width(r, "100%"),
        sizes: width(r, "min(100vw - 32px, 1248px)"),
      });
      previous += r;
    }
  }
  return positions;
}
