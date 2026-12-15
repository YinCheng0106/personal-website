import { expect, test } from "bun:test";
import { ImageOptimizerCache } from "next/dist/server/image-optimizer.js";
import { imageConfigDefault } from "next/dist/shared/lib/image-config.js";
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
  expect(await config.headers()).toEqual([
    {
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
    },
  ]);
});
