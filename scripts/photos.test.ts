import { expect, test } from "bun:test";
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  realpathSync,
  readdirSync,
  symlinkSync,
  renameSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { decide, inventory, publish, replace, start } from "./photos";
import { decodeInput, encode, inspect, sha } from "./photo-processing";
import { parsePhotoRecords, publishedPhotos } from "../src/lib/photos";

async function synthetic() {
  return sharp({
    create: { width: 1200, height: 800, channels: 3, background: "#e29568" },
  })
    .withMetadata({
      orientation: 6,
      exif: {
        IFD0: { Model: "PRIVATE_CAMERA", Artist: "PRIVATE_OWNER" },
        IFD2: {
          DateTimeOriginal: "2026:01:02 12:34:56",
          BodySerialNumber: "PRIVATE_DEVICE",
        },
        IFD3: { GPSLatitudeRef: "N", GPSLatitude: "25/1 1/1 5/1" },
      },
    })
    .withXmp('<x:xmpmeta xmlns:x="adobe:ns:meta/">PRIVATE_XMP</x:xmpmeta>')
    .jpeg()
    .toBuffer();
}
test("bakes orientation, strips tags and rejects altered containers", async () => {
  const bytes = await synthetic();
  const input = await sharp(bytes).metadata();
  expect(input.orientation).toBe(6);
  expect(input.exif).toBeDefined();
  expect(input.xmp).toBeDefined();
  expect(input.icc).toBeDefined();
  const files: Buffer[] = [];
  const result = await encode("original.jpg", bytes, (_, data) =>
    files.push(data),
  );
  expect([result.width, result.height]).toEqual([800, 1200]);
  expect(files).toHaveLength(3);
  for (const data of files) expect(data.includes("PRIVATE_")).toBe(false);
  const v = result.variants[0];
  await expect(
    inspect(Buffer.concat([files[0], Buffer.from("IPTC")]), v),
  ).rejects.toThrow();
  await expect(inspect(files[0], { ...v, height: 1 })).rejects.toThrow();
  await expect(
    inspect(files[0], { ...v, sha256: "0".repeat(64) }),
  ).rejects.toThrow();
  await expect(decodeInput("bad.png", bytes)).rejects.toThrow();
  await expect(decodeInput("bad.jpg", Buffer.from("x"))).rejects.toThrow();
});
test("closes a batch over current individual approvals only", async () => {
  const root = mkdtempSync(join(realpathSync(tmpdir()), "photos-test-"));
  const dir = join(root, "private"),
    dest = join(root, "export"),
    source = join(root, "private-name.jpg"),
    other = join(root, "denied.jpg");
  const bytes = await synthetic();
  writeFileSync(source, bytes);
  writeFileSync(other, bytes);
  await start(dir, [source, other], true);
  const [id, denied] = readdirSync(dir)
    .filter((name) => name.endsWith(".webp"))
    .map((name) => name.split(".")[0]);
  await expect(publish(dir, dest)).rejects.toThrow();
  await expect(decide(dir, "prepare", id)).rejects.toThrow();
  const edit = (order: number) =>
    writeFileSync(
      join(dir, id + ".json"),
      JSON.stringify({
        order,
        alt: "橙色直幅",
        captureYear: 2020,
        exposure: "1/250 s",
      }),
    );
  edit(1);
  const hash = await decide(dir, "prepare", id);
  await expect(decide(dir, "approve", id, hash)).rejects.toThrow();
  await decide(dir, "approve", id, hash + ":website+cdn+index");
  await expect(publish(dir, dest)).rejects.toThrow();
  await expect(inventory(dir, dest)).rejects.toThrow();
  await decide(dir, "reject", denied);
  await publish(dir, dest);
  await publish(dir, dest, true);
  const raw = readFileSync(join(dest, "manifest.json"), "utf8");
  const manifest = parsePhotoRecords(JSON.parse(raw));
  expect(() => publishedPhotos(manifest)).toThrow();
  expect(manifest.photos.map((p) => p.id)).toEqual([id]);
  expect(raw).not.toMatch(/PRIVATE|private-name|batch|\.jpg|\/Users/);
  expect(sha(readFileSync(source))).toBe(sha(bytes));
  const plan = await inventory(dir, dest);
  expect(plan.kind).toBe("example");
  expect(plan.manifestSHA256).toBe(sha(raw));
  expect(plan.manifestBytes).toBe(Buffer.byteLength(raw));
  expect(plan.cacheControl).toBe("public, max-age=300, s-maxage=3600");
  expect(plan.objects).toHaveLength(3);
  expect(JSON.stringify(plan)).not.toContain(denied);
  expect(JSON.stringify(plan)).not.toMatch(
    /private-name|batch|\.jpg|\/Users|\.json|alt|橙色/,
  );
  for (const object of plan.objects) {
    expect(object.key).toBe(`v1/${id}/${object.sha256}-${object.width}.webp`);
    expect(object.url).toBe("https://photos.yincheng.app/" + object.key);
    expect(object.type).toBe("image/webp");
    const data = readFileSync(join(dest, object.key));
    expect(data.length).toBe(object.bytes);
    expect(sha(data)).toBe(object.sha256);
  }
  await expect(publish(dir, dest)).rejects.toThrow();
  const extra = join(dest, "unknown");
  writeFileSync(extra, "x");
  await expect(inventory(dir, dest)).rejects.toThrow();
  await expect(publish(dir, dest, true)).rejects.toThrow();
  renameSync(extra, join(root, "unknown"));
  const sub = join(dest, "v1", id),
    file = join(sub, readdirSync(sub)[0]);
  renameSync(file, join(root, "missing"));
  await expect(inventory(dir, dest)).rejects.toThrow();
  await expect(publish(dir, dest, true)).rejects.toThrow();
  symlinkSync(join(root, "missing"), file);
  await expect(publish(dir, dest, true)).rejects.toThrow();
  edit(2);
  await expect(publish(dir, join(root, "changed"))).rejects.toThrow();
  await decide(dir, "reject", id);
  await expect(inventory(dir, dest)).rejects.toThrow();
  await expect(publish(dir, join(root, "withdrawn"))).rejects.toThrow();
});

test("keeps links across a new private edition without inheriting approval", async () => {
  const root = mkdtempSync(join(realpathSync(tmpdir()), "photos-test-"));
  const dir = join(root, "first"),
    next = join(root, "replacement"),
    file = join(root, "one.jpg"),
    replacement = join(root, "two.jpg");
  writeFileSync(file, await synthetic());
  writeFileSync(
    replacement,
    await sharp({
      create: { width: 600, height: 900, channels: 3, background: "#434155" },
    })
      .jpeg()
      .toBuffer(),
  );
  await start(dir, [file], true);
  const [id] = readdirSync(dir)
    .filter((f) => f.endsWith(".webp"))
    .map((f) => f.split(".")[0]);
  const edit = (folder: string) =>
    writeFileSync(
      join(folder, id + ".json"),
      JSON.stringify({ order: 1, alt: "單色直幅" }),
    );
  edit(dir);
  const old = await decide(dir, "prepare", id);
  await decide(dir, "approve", id, old + ":website+cdn+index");
  await replace(dir, id, replacement, next);
  edit(next);
  const changed = await decide(next, "prepare", id);
  expect(changed).not.toBe(old);
  await expect(
    decide(next, "approve", id, old + ":website+cdn+index"),
  ).rejects.toThrow();
  await expect(publish(next, join(root, "unapproved"))).rejects.toThrow();
  await decide(next, "approve", id, changed + ":website+cdn+index");
  const dest = join(root, "approved");
  await publish(next, dest);
  expect(readdirSync(join(dest, "v1"))).toEqual([id]);
  await expect(
    start(join(process.cwd(), "photos-inbox"), [file], true),
  ).rejects.toThrow();
});
