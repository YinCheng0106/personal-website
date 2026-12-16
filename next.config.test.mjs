import { expect, test } from "bun:test";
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

const previewEnv = {
  VERCEL: "1",
  VERCEL_ENV: "preview",
  VERCEL_GIT_COMMIT_REF: "fix/csp-report-only",
};

async function buildHeaders(env) {
  return configure("phase-production-build", { env }).headers();
}

test("only the evaluation branch Preview and explicit local builds opt in", async () => {
  const baseline = await config.headers();
  for (const env of [
    {},
    { ...previewEnv, VERCEL_ENV: "production", CSP_REPORT_ONLY_LOCAL: "1" },
    { ...previewEnv, VERCEL_GIT_COMMIT_REF: "main" },
    { VERCEL: "1", CSP_REPORT_ONLY_LOCAL: "1" },
    { VERCEL_ENV: "production", CSP_REPORT_ONLY_LOCAL: "1" },
  ]) {
    expect(await buildHeaders(env)).toEqual(baseline);
  }
  const local = await buildHeaders({ CSP_REPORT_ONLY_LOCAL: "1" });
  expect(local).toHaveLength(2);
  expect(local).toEqual(await buildHeaders(previewEnv));
  expect(local.slice(0, 1)).toEqual(baseline);
  expect(images.contentSecurityPolicy).toBe(
    "script-src 'none'; frame-src 'none'; sandbox;",
  );
});

test("report-only policy has unique directives and no reporting destination", async () => {
  const { headers } = (await buildHeaders(previewEnv))[1];
  expect(headers).toHaveLength(1);
  expect(headers[0].key).toBe("Content-Security-Policy-Report-Only");
  const entries = headers[0].value.split("; ").map((rule) => {
    const [name, ...sources] = rule.split(" ");
    expect(sources.length).toBeGreaterThan(0);
    expect(new Set(sources).size).toBe(sources.length);
    for (const source of sources) {
      expect(source).toMatch(
        /^('(none|self|unsafe-inline)'|https:\/\/[a-z.-]+)$/,
      );
    }
    if (sources.includes("'none'")) expect(sources).toHaveLength(1);
    return [name, sources.join(" ")];
  });
  expect(new Set(entries.map(([name]) => name)).size).toBe(entries.length);
  expect(Object.fromEntries(entries)).toEqual({
    "default-src": "'none'",
    "base-uri": "'none'",
    "object-src": "'none'",
    "frame-ancestors": "'none'",
    "form-action": "'self'",
    "script-src": "'self' 'unsafe-inline'",
    "script-src-attr": "'none'",
    "style-src": "'self' 'unsafe-inline'",
    "style-src-attr": "'unsafe-inline'",
    "img-src": "'self'",
    "font-src": "'self'",
    "connect-src":
      "'self' https://api.iconify.design https://api.simplesvg.com https://api.unisvg.com",
    "frame-src": "https://giscus.app",
    "worker-src": "'none'",
    "media-src": "'none'",
    "manifest-src": "'none'",
  });
});

test("restrict the evaluation header to HTML navigations outside asset and handler paths", async () => {
  const [, rule] = await buildHeaders(previewEnv);
  expect(rule.has).toEqual([
    { type: "header", key: "accept", value: ".*text/html.*" },
  ]);
  expect(rule.missing).toEqual([
    { type: "header", key: "rsc" },
    { type: "query", key: "_rsc" },
  ]);
  const matches = match(rule.source);
  for (const path of [
    "/",
    "/projects",
    "/projects/dpip",
    "/projects/dpip/case-study",
    "/blog/tag/Next.js",
    "/blog/first-post",
    "/time",
    "/stars",
  ]) {
    expect(matches(path)).toBeTruthy();
  }
  for (const path of [
    "/api/views/first-post",
    "/_next/image",
    "/_next/static/example.css",
    "/_next/static/chunks/example.js",
    "/fonts/NotoSerifTC-Bold.ttf",
    "/me/avatar.jpg",
    "/projects/yinla-bot/logo.png",
    "/favicon.ico",
    "/sitemap.xml",
    "/rss.xml",
    "/robots.txt",
    "/og",
    "/blog/first-post/og",
    "/projects/yinla-bot-website",
    "/bot",
  ]) {
    expect(matches(path)).toBe(false);
  }
});
