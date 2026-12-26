import { expect, test } from "bun:test";
import {
  deliveryOrigin,
  dimensions,
  parsePhotoRecords,
  publishedPhotos,
  rights,
} from "./photos";

const record = {
  id: "a".repeat(32),
  order: 2,
  alt: "暮色中的山稜",
  width: 1600,
  height: 1200,
  variants: dimensions(1600, 1200).map(({ width, height }) => ({
    width,
    height,
    sha256: "b".repeat(64),
    type: "image/webp" as const,
    bytes: 1234,
  })),
};
const valid = {
  kind: "collection",
  origin: deliveryOrigin,
  version: 1,
  copyright: rights,
  photos: [record],
};

test("projects only reviewed fields and derives canonical object keys", () => {
  const [photo] = publishedPhotos(valid);
  expect(photo.sources[0]).toEqual({
    width: 480,
    url:
      deliveryOrigin + "/v1/" + record.id + "/" + "b".repeat(64) + "-480.webp",
  });
  expect(photo).not.toHaveProperty("variants");
  expect(dimensions(432, 640)).toEqual([
    { width: 324, height: 480 },
    { width: 432, height: 640 },
  ]);
  expect(dimensions(500, 400)).toHaveLength(1);
});
test("keeps explicit order and rejects duplicate ids", () => {
  const other = { ...record, id: "c".repeat(32), order: 1 };
  expect(
    parsePhotoRecords({ ...valid, photos: [record, other] }).photos,
  ).toEqual([other, record]);
  expect(() =>
    parsePhotoRecords({ ...valid, photos: [record, record] }),
  ).toThrow();
});
test("rejects unexpected origins, test material and empty publication", () => {
  for (const origin of [
    "http://photos.yincheng.app",
    deliveryOrigin + "@example.org",
    deliveryOrigin + "/",
    deliveryOrigin + ".example.org",
    "//localhost",
  ])
    expect(() => publishedPhotos({ ...valid, origin })).toThrow();
  expect(() => publishedPhotos({ ...valid, kind: "example" })).toThrow();
  expect(() => publishedPhotos({ ...valid, photos: [] })).toThrow();
});
test("rejects private, incomplete and inconsistent input", () => {
  for (const patch of [
    { alt: " " },
    { id: "IMG_0001" },
    { src: "../one" },
    { gps: 1 },
    { takenAt: "2020" },
    { cameraSerial: "1" },
    { caption: "2020-12-12" },
    { alt: "/Users/test" },
    { camera: "Serial 1234" },
    { location: "25.01234, 121.4623" },
    { exposure: "13:34:41" },
    { alt: "<script>" },
    { variants: record.variants.slice(1) },
    { width: 123 },
    { variants: record.variants.map((v) => ({ ...v, url: "//other" })) },
  ]) {
    expect(() =>
      parsePhotoRecords({ ...valid, photos: [{ ...record, ...patch }] }),
    ).toThrow();
  }
});

test("requires a matching digest even for an otherwise valid collection", async () => {
  const { releasePhotos } = await import("./photo-collection");
  const { createHash } = await import("node:crypto");
  const raw = JSON.stringify(valid);
  const pin = createHash("sha256").update(raw).digest("hex");
  expect(releasePhotos(pin, raw)).toEqual(publishedPhotos(valid));
  expect(() => releasePhotos(pin, raw + " ")).toThrow();
  const sample = JSON.stringify({ ...valid, kind: "example" });
  expect(() =>
    releasePhotos(createHash("sha256").update(sample).digest("hex"), sample),
  ).toThrow();
});
