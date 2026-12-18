import { expect, test } from "bun:test";
import { readdirSync, statSync } from "node:fs";
import { ImageOptimizerCache } from "next/dist/server/image-optimizer.js";
import { imageConfigDefault } from "next/dist/shared/lib/image-config.js";
import { match } from "next/dist/compiled/path-to-regexp/index.js";
import configure from "./next.config.mjs";

const config = configure("phase-test");

// Exercise the installed optimizer's URL checks without making network requests.
const images = { ...imageConfigDefault, ...config.images };
function validate(url) {
  return ImageOptimizerCache.validateParams(
    { headers: {} },
    { url, w: "64", q: "75" },
    { images },
    false,
  );
}

const avatars = "https://avatars.githubusercontent.com";

test("accepts contributor avatars and the site's local images", () => {
  for (const url of [
    `${avatars}/u/123?v=4`,
    `${avatars}/in/456?v=4`,
    "/me/avatar.jpg",
    "/projects/yinla-bot/logo.png",
    "/roadmap/exptech-studio.png",
    "/roadmap/pu_banner.png",
  ]) {
    expect(validate(url).href).toBe(url);
  }
});

test("rejects other origins, path shapes, queries and local endpoints", () => {
  for (const url of [
    "http://avatars.githubusercontent.com/u/123?v=4",
    "https://example.org/u/123?v=4",
    `${avatars}.example.org/u/123?v=4`,
    `${avatars}:8443/u/123?v=4`,
    `${avatars}/other/123?v=4`,
    `${avatars}/in/123/more?v=4`,
    `${avatars}/u/123`,
    `${avatars}/u/123?v=4&size=256`,
    "/me/avatar.jpg?v=4",
    "/api/views/first-post",
    "/other.png",
  ]) {
    expect(validate(url).errorMessage).toBe('"url" parameter is not allowed');
  }
});

test("bounds upstream downloads and keeps private addresses and SVG disabled", () => {
  expect(images.maximumRedirects).toBe(0);
  expect(images.maximumResponseBody).toBe(2 * 1024 * 1024);
  expect(images.dangerouslyAllowLocalIP).toBe(false);
  expect(images.dangerouslyAllowSVG).toBe(false);
});

test("only the production compiler receives a freshly derived article manifest", async () => {
  const { readArticles } = await import("./src/lib/article-inventory.mjs");
  const build = configure("phase-production-build");
  const expected = readArticles()
    .filter((post) => !post.draft)
    .map((post) => post.slug)
    .sort();
  expect(build.compiler.defineServer.__PUBLISHED_ARTICLES__).toBe(
    JSON.stringify(expected),
  );
  expect(configure("phase-development-server").compiler).toBeUndefined();
  expect(configure("phase-production-server").compiler).toBeUndefined();
});

test("one global rule sets the baseline without duplicate or competing policies", async () => {
  expect(config.poweredByHeader).toBe(false);
  const [baseline] = await config.headers();
  expect(baseline).toEqual({
    source: "/:path*",
    headers: [
      { key: "X-Frame-Options", value: "DENY" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      {
        key: "Permissions-Policy",
        value: "camera=(), microphone=(), geolocation=()",
      },
    ],
  });
});

test("serve one minimal document policy across build and server phases", async () => {
  const rules = await config.headers();
  expect(rules).toHaveLength(2);
  for (const phase of [
    "phase-production-build",
    "phase-production-server",
    "phase-development-server",
  ]) {
    expect(await configure(phase).headers()).toEqual(rules);
  }
  expect(rules[1]).toEqual({
    source: expect.any(String),
    headers: [
      {
        key: "Content-Security-Policy",
        value:
          "object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
      },
    ],
  });
  expect(images.contentSecurityPolicy).toBe(
    "script-src 'none'; frame-src 'none'; sandbox;",
  );
});

test("cover document paths, including dotted taxonomy values and missing pages", async () => {
  const [, rule] = await config.headers();
  const matches = match(rule.source);
  for (const path of [
    "/",
    "/about",
    "/link",
    "/blog",
    "/blog/category/開發",
    "/blog/series/intro",
    "/blog/tag/og",
    "/projects",
    "/projects/dpip",
    "/projects/dpip/case-study",
    "/blog/tag/Next.js",
    "/blog/first-post",
    "/time",
    "/stars",
    "/missing/nested",
    "/missing.png",
    "/blog/tag/file.txt",
  ]) {
    expect(matches(path)).toBeTruthy();
  }
});

test("exclude assets, handlers and redirects from the document policy", async () => {
  const [, rule] = await config.headers();
  const matches = match(rule.source);
  for (const path of [
    "/api/views/first-post",
    "/_vercel/insights/script.js",
    "/_next/image",
    "/_next/static/example.css",
    "/_next/static/chunks/example.js",
    ...readdirSync("public", { recursive: true })
      .filter((file) => statSync(`public/${file}`).isFile())
      .map((file) => `/${file}`),
    "/favicon.ico",
    "/sitemap.xml",
    "/rss.xml",
    "/robots.txt",
    "/og",
    "/about/og",
    "/blog/og",
    "/projects/og",
    "/projects/dpip/og",
    "/blog/first-post/og",
    "/projects/yinla-bot-website/og",
    "/projects/yinla-bot-website",
    "/bot",
  ]) {
    expect(matches(path)).toBe(false);
  }
});
