import { z } from "zod";

export const deliveryOrigin = "https://photos.yincheng.app";
export const rights = "© YinCheng · All Rights Reserved";
export const longEdges = [480, 960, 1600, 2400] as const;
// Editorial limit for the first edition. Review payload sizes before raising it.
export const collectionLimit = 24;

const pixels = z.int().min(1).max(2400);
const year = z.int().min(1800).max(new Date().getFullYear());
const filePath =
  /(?:^|[\s:：(~]|\.{1,2})\/|\/(?:Users|home|Volumes|private|var|tmp)\/|\/[^/]*\.(?:jpe?g|png|heic|dng|webp)\b/iu;
// A second line of defense against pasted metadata. Human review is still
// required for context, visible content and identifiers in natural language.
const text = z
  .string()
  .trim()
  .min(1)
  .max(240)
  .refine(
    (value) =>
      !filePath.test(value) &&
      !/[<>\\]|\p{Cc}|\d{4}[-/.年]\d{1,2}[-/.月]\d{1,2}|\d{1,2}:\d\d|\d{1,3}\.\d{3,}|[°′″]|serial|序號|gps|exif|DSC_|IMG_|\d{7}/iu.test(
        value,
      ),
  );
export const details = z.strictObject({
  order: z.int().min(0),
  alt: text,
  caption: text.optional(),
  captureYear: year.optional(),
  publicationYear: year.optional(),
  location: text.refine((value) => !/[0-9路街號巷弄]/u.test(value)).optional(),
  camera: text.optional(),
  lens: text.optional(),
  exposure: text.optional(),
});
export const photoId = z.string().regex(/^[0-9a-f]{32}$/);
export const digest = z.string().regex(/^[0-9a-f]{64}$/);

export function dimensions(width: number, height: number) {
  const longest = Math.max(width, height);
  const edges = longEdges.filter((n) => n < longest && n / longest < 0.95);
  return [...edges, longest].map((edge) => ({
    width: Math.max(1, Math.round((width * edge) / longest)),
    height: Math.max(1, Math.round((height * edge) / longest)),
  }));
}

const variant = z.strictObject({
  width: pixels,
  height: pixels,
  bytes: z
    .int()
    .positive()
    .max(2 * 1024 * 1024),
  sha256: digest,
  type: z.literal("image/webp"),
});
export const photoRecordSchema = details
  .extend({
    id: photoId,
    width: pixels,
    height: pixels,
    variants: z.array(variant).min(1).max(4),
  })
  .refine((p) => {
    const sizes = dimensions(p.width, p.height);
    return (
      Math.min(p.width, p.height) >= 64 &&
      sizes.length === p.variants.length &&
      sizes.every(
        ({ width, height }, i) =>
          width === p.variants[i].width && height === p.variants[i].height,
      )
    );
  }, "Incomplete or inconsistent derivatives");

export const photoManifestSchema = z
  .strictObject({
    version: z.literal(1),
    kind: z.enum(["collection", "example"]),
    copyright: z.literal(rights),
    origin: z.literal(deliveryOrigin),
    photos: z.array(photoRecordSchema).max(collectionLimit),
  })
  .refine(
    ({ photos }) => new Set(photos.map((p) => p.id)).size === photos.length,
    "Duplicate photo ID",
  );
export type PhotoRecord = z.infer<typeof photoRecordSchema>;
export type Manifest = z.infer<typeof photoManifestSchema>;

export function objectKey(id: string, v: PhotoRecord["variants"][number]) {
  return `v1/${photoId.parse(id)}/${digest.parse(v.sha256)}-${pixels.parse(v.width)}.webp`;
}

export function parsePhotoRecords(input: unknown) {
  const manifest = photoManifestSchema.parse(input);
  manifest.photos.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  return manifest;
}

export type GalleryPhoto = z.infer<typeof details> & {
  id: string;
  width: number;
  height: number;
  sources: { width: number; url: string }[];
};

export function publishedPhotos(input: unknown): GalleryPhoto[] {
  const manifest = parsePhotoRecords(input);
  if (manifest.kind !== "collection" || manifest.photos.length === 0)
    throw Error("No approved collection");
  return manifest.photos.map(({ variants, ...photo }) => ({
    ...photo,
    sources: variants.map((v) => ({
      width: v.width,
      url: manifest.origin + "/" + objectKey(photo.id, v),
    })),
  }));
}
