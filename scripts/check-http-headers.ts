import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

// Run against a local production build with the views backend disabled.
// Only use loopback and never follow redirects (including /bot).
const port = process.env.PORT ?? "3000";
assert.match(port, /^\d{1,5}$/);
const origin = `http://127.0.0.1:${port}`;

async function check(path: string, mime: string, status = 200) {
  const url = new URL(path, origin);
  assert.equal(url.origin, origin);
  const response = await fetch(url, {
    redirect: "manual",
    headers: mime === "text/x-component" ? { RSC: "1" } : {},
    signal: AbortSignal.timeout(15000),
  });
  const { headers } = response;
  assert.equal(response.status, status, path);
  assert.equal(headers.get("content-type")?.split(";")[0], mime, path);
  assert.equal(headers.get("x-frame-options"), "DENY", path);
  assert.equal(headers.get("x-content-type-options"), "nosniff", path);
  assert.equal(
    headers.get("referrer-policy"),
    "strict-origin-when-cross-origin",
    path,
  );
  assert.equal(
    headers.get("permissions-policy"),
    "camera=(), microphone=(), geolocation=()",
    path,
  );
  assert.equal(headers.get("x-powered-by"), null, path);
  console.log(path, status, mime);
  return response;
}

const home = await (await check("/", "text/html")).text();
for (const [extension, mime] of Object.entries({
  js: "application/javascript",
  css: "text/css",
  woff2: "font/woff2",
})) {
  const asset = [...home.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)]
    .map((match) => match[1])
    .find((file) => file.endsWith("." + extension));
  assert.ok(asset, extension);
  await check(asset, mime);
}

await check("/?_rsc", "text/x-component");
await check("/stars", "text/html", 404);
await check("/me/avatar.jpg", "image/jpeg");
await check("/rss.xml", "application/xml");
await check("/sitemap.xml", "application/xml");
await check("/blog/first-post", "text/html");
await check("/blog/first-post/og", "image/png");

const views = await check("/api/views/first-post", "application/json", 503);
assert.equal(views.headers.get("cache-control"), "private, no-store");
assert.deepEqual(await views.json(), { error: "disabled" });

for (const suffix of ["", "/og"]) {
  const res = await fetch(origin + "/projects/yinla-bot-website" + suffix, {
    redirect: "manual",
  });
  assert.equal(res.status, 308);
  assert.equal(res.headers.get("location"), "/projects/yinla-bot" + suffix);
}
const bot = await fetch(origin + "/bot", { redirect: "manual" });
assert.equal(bot.status, 301);
const target = new URL(bot.headers.get("location")!);
assert.equal(
  target.origin + target.pathname,
  "https://discord.com/oauth2/authorize",
);

const manifest = JSON.parse(
  await readFile(".next/prerender-manifest.json", "utf8"),
);
assert.equal(manifest.routes["/"].initialRevalidateSeconds, 300);
for (const path of ["/blog/first-post", "/blog/first-post/og"]) {
  assert.equal(manifest.routes[path].compute, "static", path);
}
