import sharp from "sharp";

// Original, deterministic landscape studies. Render only the finite static
// sample set during a preview build. No remote references or input files.
const palettes = [
  ["#629db4", "#fee5c9", "#528591", "#153a44"],
  ["#1c3054", "#ef8465", "#333a53", "#101827"],
  ["#e88360", "#ffc799", "#ae4e42", "#30243a"],
  ["#35405b", "#ae6967", "#303049", "#141924"],
  ["#88a7a2", "#f6eed7", "#547d79", "#0d3438"],
  ["#2c77a1", "#78bcd3", "#e4a155", "#834335"],
  ["#698385", "#eedec3", "#2e747d", "#132f34"],
  ["#182448", "#a5afa7", "#334568", "#091328"],
  ["#765f86", "#ffb382", "#575475", "#1b2035"],
];
export async function drawStudy({
  index: i,
  width,
  height,
}: {
  index: number;
  width: number;
  height: number;
}) {
  const [sky, haze, mid, ink] = palettes[i];
  const h = (1000 * height) / width;
  let seed = i + 73;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const rect = (x: number, y: number, w: number, b: number, fill: string) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${b}" fill="${fill}"/>`;
  let scene = rect(0, 0, 1000, h, "url(#sky)");
  const light = i === 2 ? "#fff1bc" : "#fff7dc";
  scene += `<circle cx="${i % 2 ? 350 : 670}" cy="${h * 0.29}" r="${i === 2 ? 95 : 30}" fill="${light}" opacity=".9"/>`;
  if (i === 3 || i === 8) {
    for (let k = 0; k < 3; k++)
      for (let x = -30; x < 1000; ) {
        const w = 50 + random() * 150,
          y = h * (0.24 + k * 0.22 + random() * 0.3);
        scene += rect(
          x,
          y,
          w + 1,
          h,
          k === 0 ? mid : k === 1 ? "#292a3e" : ink,
        );
        for (let a = x + 12; a < x + w - 12; a += 23)
          for (let b = y + 15; b < h; b += 34)
            if (random() > 0.74)
              scene += rect(
                a,
                b,
                10,
                15,
                random() > 0.8 ? "#ffdd94" : "#804d42",
              );
        x += w;
      }
  } else if (i === 5) {
    scene += `<path fill="${mid}" fill-rule="evenodd" d="M0 320L1000 60V1000H0Z M290 430L720 336V685L290 713Z"/><path fill="${ink}" d="M0 320L290 430V713L1000 930V1000H0Z"/><path fill="#ffdc89" d="M290 713L720 685L1000 930Z"/>`;
  } else {
    const sea = [0, 1, 6].includes(i);
    for (let k = 0; k < 7; k++) {
      let y = 0,
        path = `M0 ${h}`;
      for (let x = 0; x <= 1000; x += 4) {
        y = 0.95 * y + (random() - 0.5) * 14;
        const wave =
          Math.sin(x * 0.008 + k * 2 + i) * 0.075 +
          Math.cos(x * 0.015 + i + k * 0.4) * 0.03;
        const slope = sea
          ? (k % 2 ? 1 - x / 1000 : x / 1000) * 0.3
          : (k % 2 ? 1 - x / 1000 : x / 1000) * 0.12;
        path += `L${x} ${h * ((sea ? 0.36 : 0.27) + k * (sea ? 0.033 : 0.086) + wave + slope) + y}`;
      }
      scene += `<path fill="${k < 3 ? mid : ink}" opacity="${0.15 + k * 0.115}" d="${path} L1000 ${h}Z"/>`;
    }
    if (sea) {
      scene += rect(0, h * 0.56, 1000, h, "url(#water)");
      for (let n = 0; n < 2100; n++) {
        const y = random(),
          x = random() * 1000;
        scene += `<path stroke="${Math.abs(x - 670) < 20 + random() * 90 ? light : random() > 0.5 ? ink : haze}" opacity="${random() * 0.45}" stroke-width="${1 + y * 2}" d="M${x} ${h * (0.56 + y * 0.44)}h${random() * (10 + 45 * y)}"/>`;
      }
      if (i === 1) {
        scene += `<path fill="${ink}" d="M0 ${h}V${h * 0.88}L720 ${h * 0.69}L1000 ${h * 0.74}V${h}Z"/><g transform="translate(650 ${h * 0.72})"><path fill="#f9e8c7" d="M-76 0L-44 -490H44L76 0Z"/><path fill="#b84636" d="M-53 -355H53L63 -220H-63Z M-60 -490V-511H60V-490Z M-49 -570L0 -610L49 -570Z"/><rect x="-32" y="-570" width="64" height="59" fill="#ffcb66"/></g>`;
      } else {
        scene += `<g transform="translate(${i === 0 ? 530 : 295} ${h * 0.69})"><path fill="${ink}" d="M-28 0H34L24 10H-21Z"/><path fill="#fff5d6" d="M-12 -13H12V0H-12Z"/><path stroke="${ink}" stroke-width="2" d="M0 0V-42"/></g>`;
      }
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 ${h}" width="${width}" height="${height}"><defs><linearGradient id="sky" x2="0" y2="60%"><stop stop-color="${sky}"/><stop offset="1" stop-color="${haze}"/></linearGradient><linearGradient id="water" x2="0" y2="1"><stop stop-color="${haze}"/><stop offset=".35" stop-color="${mid}"/><stop offset="1" stop-color="${ink}"/></linearGradient></defs>${scene}</svg>`;
  const pixels = await sharp(Buffer.from(svg)).removeAlpha().raw().toBuffer();
  for (let p = 0; p < pixels.length; p += 3) {
    const grain = (random() - 0.5) * 14;
    for (let j = p; j < p + 3; j++)
      pixels[j] = Math.min(255, Math.max(0, pixels[j] + grain));
  }
  return sharp(pixels, { raw: { width, height, channels: 3 } })
    .webp({ quality: 82 })
    .toBuffer();
}
