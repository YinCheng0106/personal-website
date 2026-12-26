import { randomUUID } from "node:crypto";
import {
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import {
  collectionLimit,
  deliveryOrigin,
  details,
  digest,
  objectKey,
  parsePhotoRecords,
  photoId,
  photoRecordSchema,
  rights,
  type Manifest,
} from "../src/lib/photos";
import { check, decodeInput, encode, inspect, sha } from "./photo-processing";

const source = z.strictObject({
  id: photoId,
  sha256: digest,
  path: z.string(),
});
const batch = z.strictObject({
  kind: z.enum(["collection", "example"]),
  items: z.array(source).min(1).max(collectionLimit),
});
const channels = "website+cdn+index";
const json = (value: unknown) => JSON.stringify(value, null, 2) + "\n";
function write(file: string, content: Buffer | string) {
  writeFileSync(file, content, { flag: "wx", mode: 0o600 });
}
function read(file: string, limit = 1_000_000) {
  const stat = lstatSync(file);
  check(
    stat.isFile() && stat.size <= limit && realpathSync(file) === file,
    "Expected regular file",
  );
  return readFileSync(file);
}
function outside(folder: string) {
  const path = resolve(folder);
  const root = realpathSync(fileURLToPath(new URL("../", import.meta.url)));
  check(
    !path.startsWith(root + sep) &&
      path !== root &&
      realpathSync(dirname(path)) === dirname(path),
    "Use a private folder outside the repository",
  );
  return path;
}
function privatePath(dir: string) {
  const path = outside(dir);
  const stat = lstatSync(path);
  check(
    stat.isDirectory() && (stat.mode & 0o077) === 0,
    "Expected a private directory",
  );
  return path;
}
function create(dir: string) {
  mkdirSync(dir, { mode: 0o700 });
}
function load(dir: string) {
  const data = batch.parse(
    JSON.parse(read(join(dir, "batch.json")).toString()),
  );
  check(
    new Set(data.items.map((item) => item.id)).size === data.items.length,
    "Duplicate batch id",
  );
  return data;
}
function original(item: z.infer<typeof source>) {
  const data = read(item.path, 50_000_000);
  check(sha(data) === item.sha256, "Original changed");
  return data;
}

export async function start(
  folder: string,
  names: string[],
  example = false,
  ids?: string[],
) {
  const dir = outside(folder);
  check(
    names.length > 0 &&
      names.length <= collectionLimit &&
      new Set(names).size === names.length,
    `Select 1–${collectionLimit} distinct files`,
  );
  create(dir);
  const items: z.infer<typeof source>[] = [];
  for (const name of names) {
    const path = outside(name);
    const bytes = read(path, 50_000_000);
    const { image } = await decodeInput(name, bytes);
    const id = ids?.[items.length] ?? randomUUID().replaceAll("-", "");
    const item = { id, path, sha256: sha(bytes) };
    items.push(item);
    write(
      join(dir, id + ".webp"),
      await image
        .resize({
          width: 640,
          height: 640,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp()
        .toBuffer(),
    );
    write(join(dir, id + ".json"), json({ order: items.length, alt: "" }));
  }
  write(
    join(dir, "batch.json"),
    json({ kind: example ? "example" : "collection", items }),
  );
  write(
    join(dir, "proof.html"),
    `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self'; style-src 'unsafe-inline'"><title>私人校樣</title><style>body{font:16px/1.65 system-ui;background:#161818;color:#eee;margin:5vw}main{display:grid;gap:24px;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))}img{width:100%;height:300px;object-fit:contain;background:#111}figure{margin:0;overflow-wrap:anywhere}code{color:#a2cbbf}</style><h1>私人校樣${example ? " · 合成示範" : ""}</h1><p>請逐張檢查畫面、人物、地點和使用權。編輯同名 JSON 後才可製作候選檔。所有照片預設未核准。</p><main>${items.map(({ id }, i) => `<figure><img src="${id}.webp" alt="第 ${i + 1} 張校樣"><figcaption>${i + 1}　<code>${id}</code></figcaption></figure>`).join("")}</main></html>`,
  );
}

function draft(dir: string, id: string) {
  return details.parse(JSON.parse(read(join(dir, id + ".json")).toString()));
}
function reviewed(dir: string, item: z.infer<typeof source>) {
  const { id } = item;
  const record = photoRecordSchema.parse(
    JSON.parse(read(join(dir, id + ".candidate")).toString()),
  );
  check(
    record.id === id &&
      json(draft(dir, id)) === json(details.strip().parse(record)),
    "Review changed details",
  );
  original(item);
  return record;
}
function approval(record: unknown, kind: string, sourceHash: string) {
  return sha(
    json({
      kind,
      record,
      sourceHash,
      origin: deliveryOrigin,
      rights,
      channels,
    }),
  );
}

export async function decide(
  folder: string,
  action: string,
  input: string,
  receipt?: string,
) {
  const dir = privatePath(folder),
    id = photoId.parse(input),
    { items, kind } = load(dir);
  const item = items.find((i) => i.id === id);
  check(
    item && !existsSync(join(dir, id + ".rejected")),
    "Unknown or withdrawn id",
  );
  if (action === "reject") {
    write(join(dir, id + ".rejected"), "withdrawn\n");
    return;
  }
  if (action === "prepare") {
    const fields = draft(dir, id);
    const result = await encode(item.path, original(item), (v, bytes) => {
      const file = join(dir, v.sha256 + ".webp");
      if (existsSync(file))
        check(read(file, 2 ** 21).equals(bytes), "Changed candidate");
      else write(file, bytes);
    });
    const record = photoRecordSchema.parse({ ...fields, id, ...result });
    const revision = approval(record, kind, item.sha256);
    const pending = join(dir, randomUUID() + ".pending");
    write(pending, json(record));
    renameSync(pending, join(dir, id + ".candidate"));
    return revision;
  }
  check(action === "approve", "Unknown action");
  const record = reviewed(dir, item);
  const revision = approval(record, kind, item.sha256);
  check(
    receipt === revision + ":" + channels,
    "Confirm the exact proof and channels",
  );
  for (const v of record.variants)
    await inspect(read(join(dir, v.sha256 + ".webp"), 2 ** 21), v);
  write(join(dir, revision + ".approved"), receipt);
}

async function selected(dir: string) {
  const { items, kind } = load(dir);
  const photos = [];
  for (const item of items) {
    const { id } = item;
    if (existsSync(join(dir, id + ".rejected"))) continue;
    check(
      existsSync(join(dir, id + ".candidate")),
      "Approve or reject each photo",
    );
    const record = reviewed(dir, item);
    const revision = approval(record, kind, item.sha256);
    check(
      read(join(dir, revision + ".approved")).toString() ===
        revision + ":" + channels,
      "Missing approval",
    );
    photos.push(record);
  }
  check(photos.length, "No approvals");
  return parsePhotoRecords({
    kind,
    version: 1,
    copyright: rights,
    origin: deliveryOrigin,
    photos,
  });
}

async function validate(dir: string, manifest: Manifest) {
  const expected = new Set(["manifest.json"]);
  check(
    read(join(dir, "manifest.json")).toString() === json(manifest),
    "Manifest differs from approvals",
  );
  for (const photo of manifest.photos)
    for (const v of photo.variants) {
      const key = objectKey(photo.id, v);
      expected.add("v1");
      expected.add(dirname(key));
      expected.add(key);
      await inspect(read(join(dir, key), 2 ** 21), v);
    }
  function walk(path: string) {
    for (const entry of readdirSync(join(dir, path), { withFileTypes: true })) {
      const key = join(path, entry.name);
      check(
        expected.delete(key) && !entry.isSymbolicLink(),
        "Unexpected export entry",
      );
      if (entry.isDirectory()) walk(key);
    }
  }
  walk("");
  check(!expected.size, "Incomplete export");
}

// Generate an offline plan only from the exact export checked against current
// approvals. It stays outside the export and never grants permission to upload.
export async function inventory(folder: string, target: string) {
  const dir = privatePath(folder),
    dest = privatePath(target);
  check(!dest.startsWith(dir + sep), "Separate proof from export");
  const manifest = await selected(dir);
  await validate(dest, manifest);
  const raw = json(manifest);
  return {
    kind: manifest.kind,
    manifestSHA256: sha(raw),
    manifestBytes: Buffer.byteLength(raw),
    cacheControl: "public, max-age=300, s-maxage=3600",
    objects: manifest.photos.flatMap(({ id, variants }) =>
      variants.map((variant) => {
        const key = objectKey(id, variant);
        return { key, url: deliveryOrigin + "/" + key, ...variant };
      }),
    ),
  };
}

export async function publish(
  folder: string,
  target: string,
  verifyOnly = false,
) {
  const dir = privatePath(folder),
    dest = outside(target);
  check(!dest.startsWith(dir + sep), "Separate proof from export");
  const manifest = await selected(dir);
  if (verifyOnly) return validate(privatePath(dest), manifest);
  check(!existsSync(dest), "Choose a new export");
  const stage = dest + "." + randomUUID() + ".pending";
  create(stage);
  create(join(stage, "v1"));
  for (const photo of manifest.photos) {
    create(join(stage, "v1", photo.id));
    for (const v of photo.variants)
      write(
        join(stage, objectKey(photo.id, v)),
        read(join(dir, v.sha256 + ".webp"), 2 ** 21),
      );
  }
  write(join(stage, "manifest.json"), json(manifest));
  await validate(stage, await selected(dir));
  check(!existsSync(dest), "Target changed");
  renameSync(stage, dest);
  return sha(json(manifest));
}

// Fork a private edition when a replacement needs to keep its fragment.
// Prior proofs and approval records remain intact. No approval is inherited.
export async function replace(
  folder: string,
  input: string,
  name: string,
  next: string,
) {
  const old = privatePath(folder),
    id = photoId.parse(input),
    dest = outside(next);
  const { items, kind } = load(old);
  check(
    items.some((i) => i.id === id) && !existsSync(join(old, id + ".rejected")),
    "Unknown or withdrawn id",
  );
  const active = items.filter(
    (i) => !existsSync(join(old, i.id + ".rejected")),
  );
  for (const item of active) original(item);
  await start(
    dest,
    active.map((item) => (item.id === id ? name : item.path)),
    kind === "example",
    active.map((item) => item.id),
  );
}

if (import.meta.main) {
  const [action, folder, ...args] = process.argv.slice(2);
  try {
    check(
      folder && args.length,
      "Expected action, private directory and selection",
    );
    if (action === "import") await start(folder, args);
    else if (action === "replace")
      await replace(folder, args[0], args[1], args[2]);
    else if (action === "inventory") {
      check(args.length === 1, "Expected one export directory");
      process.stdout.write(json(await inventory(folder, args[0])));
    } else if (action === "export" || action === "verify")
      console.log(
        (await publish(folder, args[0], action === "verify")) ?? "Verified",
      );
    else {
      const hash = await decide(folder, action, args[0], args[1]);
      if (hash)
        console.log(
          "Review candidate and all sizes before confirming",
          hash + ":" + channels,
        );
    }
  } catch (error) {
    console.error(
      "Stopped. No publication.",
      error instanceof z.ZodError
        ? "Invalid fields"
        : error instanceof Error && /^[A-Za-z0-9 .–]+$/.test(error.message)
          ? error.message
          : "Check files and approvals",
    );
    process.exitCode = 1;
  }
}
