import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { computeCacheBustingSearchParam } from "next/dist/shared/lib/router/utils/cache-busting-search-param.js";

// Run against a local production build with the views backend disabled.
// Only use loopback and never follow redirects (including /bot).
const port = process.env.PORT ?? "3000";
assert.match(port, /^\d{1,5}$/);
const origin = `http://127.0.0.1:${port}`;

const documentPolicy =
  "object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'";
const reportHeader = "content-security-policy-report-only";
const imagePolicy = "script-src 'none'; frame-src 'none'; sandbox;";

async function check(
  path: string,
  mime: string,
  status = 200,
  requestHeaders: Record<string, string> = { Accept: "text/html" },
) {
  const url = new URL(path, origin);
  assert.equal(url.origin, origin);
  const response = await fetch(url, {
    redirect: "manual",
    headers: requestHeaders,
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
  assert.equal(
    headers.get("content-security-policy"),
    url.pathname === "/_next/image"
      ? imagePolicy
      : mime === "text/html" || mime === "text/x-component"
        ? documentPolicy
        : null,
    path,
  );
  assert.equal(headers.get(reportHeader), null, path);
  assert.equal(headers.get("reporting-endpoints"), null, path);
  console.log(url.pathname, status, mime);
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

// A query alone is still a document. Flight shares the page path.
await check("/?_rsc", "text/html", 200, { Accept: "*/*" });
await check("/?_rsc", "text/x-component", 200, { RSC: "1" });
// Use the installed router's prefetch key to avoid its canonicalizing 307.
const prefetchKey = await computeCacheBustingSearchParam(
  "1",
  undefined,
  undefined,
  undefined,
);
await check(`/blog?_rsc=${prefetchKey}`, "text/x-component", 200, {
  RSC: "1",
  "Next-Router-Prefetch": "1",
});
for (const path of [
  "/projects",
  "/projects/dpip",
  "/projects/dpip/case-study",
  "/projects/quotamew/case-study",
  "/projects/personai-api/case-study",
  "/projects/yinla-bot/case-study",
  "/blog/category/開發",
  "/blog",
  "/blog/tag/Next.js",
  "/about",
  "/link",
  "/time",
]) {
  await check(path, "text/html");
}
await check(
  "/_next/image?url=%2Fprojects%2Fyinla-bot%2Flogo.png&w=128&q=75",
  "image/png",
);
await check("/stars", "text/html", 404);
await check("/me/avatar.jpg", "image/jpeg");
await check("/robots.txt", "text/plain");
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
    headers: { Accept: "text/html" },
  });
  assert.equal(res.headers.get(reportHeader), null);
  assert.equal(res.headers.get("content-security-policy"), null);
  assert.equal(res.status, 308);
  assert.equal(res.headers.get("location"), "/projects/yinla-bot" + suffix);
}
const bot = await fetch(origin + "/bot", {
  redirect: "manual",
  headers: { Accept: "text/html" },
});
assert.equal(bot.headers.get(reportHeader), null);
assert.equal(bot.headers.get("content-security-policy"), null);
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
for (const path of [
  "/",
  "/projects",
  "/blog",
  "/time",
  "/blog/first-post",
  "/blog/first-post/og",
]) {
  assert.equal(manifest.routes[path].compute, "static", path);
}
