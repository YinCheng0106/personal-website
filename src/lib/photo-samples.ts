import { dimensions, type GalleryPhoto } from "./photos";
import { mode } from "./photo-collection";

// This namespace is disjoint from all publishable IDs and object keys.
const studies = [
  ["sound", 2400, 1600, "晨光下的海面與一艘小船"],
  ["tower", 1600, 2400, "暮色中的紅白燈塔"],
  ["ridge", 2400, 1600, "山脊上的一輪落日"],
  ["evening", 1800, 2400, "夜幕下的窗燈"],
  ["mist", 2400, 1350, "霧中的層層青山"],
  ["wall", 2000, 2000, "黃牆上斜落的影子"],
  ["island", 2400, 1600, "島嶼之間的航道"],
  ["pass", 1600, 2400, "月下山谷"],
  ["city", 2400, 1600, "入夜前的城市天際線"],
] as const;

export function samples(): GalleryPhoto[] {
  if (mode === "off" || mode === "empty") return [];
  return studies
    .slice(0, mode === "single" ? 1 : undefined)
    .map(([name, width, height, alt], order) => ({
      id: "sample-" + name,
      order,
      width,
      height,
      alt,
      caption: alt,
      sources: dimensions(width, height).map(({ width }) => ({
        width,
        url: `/photos/sample/${name}-${width}.webp`,
      })),
    }));
}
