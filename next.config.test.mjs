import { expect, test } from "bun:test";
import { ImageOptimizerCache } from "next/dist/server/image-optimizer.js";
import { imageConfigDefault } from "next/dist/shared/lib/image-config.js";
import config from "./next.config.mjs";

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
