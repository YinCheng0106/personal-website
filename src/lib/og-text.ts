// Conservative em widths for the bundled Noto Serif TC. Keep ASCII words
// together unless a single token is wider than the entire line.
function width(text: string) {
  let total = 0;
  for (const c of text) {
    if (/[ ilj.,:;!|'-]/.test(c)) total += 0.46;
    else if (/[a-z0-9]/.test(c) && !/[mw]/.test(c)) total += 0.67;
    else if (/[A-Z]/.test(c) && !/[MW]/.test(c)) total += 0.88;
    else total += c === "W" ? 1.18 : 1.06;
  }
  return total;
}

const graphemes = new Intl.Segmenter("zh-TW", { granularity: "grapheme" });

function wrap(text: string, limit: number) {
  const lines: string[] = [];
  let line = "";
  const words =
    text.match(/[A-Za-z0-9]+(?:[.'-][A-Za-z0-9]+)*|[^A-Za-z0-9]/gu) ?? [];
  for (const word of words) {
    if (line && width(line + word) > limit) {
      lines.push(line.trimEnd());
      line = "";
    }
    if (width(word) > limit) return [];
    line += line ? word : word.trimStart();
  }
  if (line.trim()) lines.push(line.trimEnd());
  return lines;
}

export function fitTitle(text: string, pixels: number, maxSize: number) {
  const parts = text
    .trim()
    .split(/\n+/)
    .map((part) => part.trim())
    .filter(Boolean);
  for (let size = maxSize; size >= 44; size -= 2) {
    const groups = parts.map((part) => wrap(part, pixels / size));
    if (groups.some((group) => !group.length)) continue;
    const lines = groups.flat();
    if (lines.length > 4 || lines.length * size * 1.22 > 262) continue;
    if (
      lines.length > 1 &&
      lines.some(
        (line) =>
          Array.from(line).length < 2 ||
          /^[，。！：、？）》,.!?:]/.test(line) ||
          /[（「《]$/.test(line),
      )
    )
      continue;
    if (
      parts.length === lines.length ||
      width(lines.at(-1)!) >= (pixels / size) * 0.34
    )
      return { lines, size };
  }
  // Extreme inputs and long identifiers have no natural break. Bound the
  // number of lines and truncate only at a grapheme boundary.
  const lines = [""];
  for (const { segment } of graphemes.segment(
    text.trim().replace(/\s+/g, " "),
  )) {
    if (width(lines.at(-1)! + segment + "…") * 44 > pixels) {
      if (lines.length === 4) {
        lines[3] = lines[3].trimEnd() + "…";
        break;
      }
      lines.push("");
    }
    lines[lines.length - 1] += segment;
  }
  const last = lines.at(-1)!;
  if (lines.length > 1 && Array.from(last.trim()).length < 2) {
    const previous = Array.from(
      graphemes.segment(lines.at(-2)!),
      (g) => g.segment,
    );
    lines[lines.length - 1] = previous.splice(-2).join("") + last;
    lines[lines.length - 2] = previous.join("");
  }
  return { lines, size: 44 };
}

export function shortDescription(text: string, max = 24) {
  const glyphs = Array.from(graphemes.segment(text), (part) => part.segment);
  if (glyphs.length <= max) return text;
  const start = glyphs.slice(0, max - 1).join("");
  const clause = start.match(/^(.{9,})[，。；]/u);
  return clause ? clause[1] : start.trimEnd() + "…";
}
