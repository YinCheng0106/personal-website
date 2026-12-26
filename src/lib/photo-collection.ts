import { createHash } from "node:crypto";
import { sampleMode } from "./photo-mode.mjs";
import { publishedPhotos } from "./photos";

declare const __PHOTO_MODE__: string;
export const mode =
  typeof __PHOTO_MODE__ === "undefined"
    ? sampleMode(process.env)
    : __PHOTO_MODE__;

// A release requires a separate review of the export, domain and exact digest.
// This candidate deliberately has no production pin or public collection.
const releaseSHA256: string = "";
export function releasePhotos(pin: string, raw?: string) {
  if (!pin) return [];
  if (!raw || createHash("sha256").update(raw).digest("hex") !== pin)
    throw Error("Unverified photo manifest");
  return publishedPhotos(JSON.parse(raw));
}
export const collection =
  mode === "off"
    ? releasePhotos(releaseSHA256, process.env.PHOTOS_MANIFEST)
    : [];
export const discoverable = collection.length > 0;
export const showPhotos = mode !== "off" || discoverable;
