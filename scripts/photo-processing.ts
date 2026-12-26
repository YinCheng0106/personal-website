import { createHash } from "node:crypto";
import { extname } from "node:path";
import sharp from "sharp";
import { dimensions, type PhotoRecord } from "../src/lib/photos";

export const sha = (data: Buffer | string) =>
  createHash("sha256").update(data).digest("hex");
export function check(condition: unknown, reason: string): asserts condition {
  if (!condition) throw Error(reason);
}

export async function decodeInput(name: string, bytes: Buffer) {
  check(bytes.length <= 50_000_000, "Input too large");
  const input = sharp(bytes, {
    failOn: "warning",
    limitInputPixels: 80_000_000,
    animated: true,
  });
  const m = await input.metadata();
  const ext = extname(name).toLowerCase();
  check(
    (m.format === "jpeg" && [".jpg", ".jpeg"].includes(ext)) ||
      (m.format === "png" && ext === ".png"),
    "Expected JPEG or PNG",
  );
  check(
    !m.hasAlpha &&
      (m.pages ?? 1) === 1 &&
      m.depth === "uchar" &&
      (m.space === "srgb" || m.space === "b-w"),
    "Expected single opaque SDR image",
  );
  const { width, height } = m.autoOrient;
  check(
    Math.min(width, height) >= 64 &&
      Math.max(width, height) / Math.min(width, height) <= 12,
    "Review dimensions",
  );
  // Decode orientation including mirrors and convert to untagged sRGB. Each
  // variant starts from this pipeline, never a compressed smaller variant.
  return { image: input.autoOrient().toColourspace("srgb"), width, height };
}

type Variant = PhotoRecord["variants"][number];
export async function inspect(bytes: Buffer, v: Variant) {
  // This encoder emits a single opaque lossy VP8 frame. Reject all extended
  // chunks (including ICCP, EXIF, XMP, animation), padding abuse and trailers.
  const n = bytes.readUInt32LE(16);
  check(
    bytes.toString("latin1", 0, 4) === "RIFF" &&
      bytes.readUInt32LE(4) === bytes.length - 8 &&
      bytes.toString("latin1", 8, 16) === "WEBPVP8 " &&
      n + 20 + (n % 2) === bytes.length &&
      (n % 2 === 0 || bytes.at(-1) === 0),
    "Noncanonical container",
  );
  const decoded = sharp(bytes, {
    failOn: "warning",
    limitInputPixels: 2400 * 2400,
  });
  const m = await decoded.metadata();
  check(
    m.format === "webp" &&
      !m.exif &&
      !m.iptc &&
      !m.xmp &&
      !m.icc &&
      !m.orientation &&
      !m.hasAlpha &&
      m.space === "srgb",
    "Unexpected metadata",
  );
  const { info } = await decoded.raw().toBuffer({ resolveWithObject: true });
  check(
    info.width === v.width &&
      info.height === v.height &&
      v.bytes === bytes.length &&
      v.sha256 === sha(bytes),
    "Derivative mismatch",
  );
}

export async function encode(
  name: string,
  bytes: Buffer,
  emit: (v: Variant, bytes: Buffer) => void,
) {
  const { width, height, image } = await decodeInput(name, bytes);
  const scale = Math.min(1, 2400 / Math.max(width, height));
  const size = {
    width: Math.round(width * scale),
    height: Math.round(height * scale),
  };
  const variants: Variant[] = [];
  for (const target of dimensions(size.width, size.height)) {
    const data = await image
      .clone()
      .resize({ ...target, fit: "fill", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
    const v = {
      ...target,
      bytes: data.length,
      sha256: sha(data),
      type: "image/webp" as const,
    };
    await inspect(data, v);
    check(v.bytes <= 2 * 1024 * 1024, "Derivative too large");
    variants.push(v);
    emit(v, data);
  }
  return { ...size, variants };
}
