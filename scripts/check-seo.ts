// Run with Bun against a local production build. Never request a discovered URL.
import assert from "node:assert/strict";
import { siteConfig } from "../src/lib/site";

const port = process.env.PORT ?? "3000";
assert.match(port, /^\d{1,5}$/);
const origin = `http://127.0.0.1:${port}`;
const base = siteConfig.url;

async function get(path: string, status = 200) {
  const response = await fetch(origin + path, {
    redirect: "manual",
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(response.status, status, path);
  return response.text();
}

const sitemap = await get("/sitemap.xml");
assert(!sitemap.includes("/stars"));
assert(!sitemap.includes("/projects/yinla-bot-website"));
const missing = await get("/stars", 404);
assert.match(missing, /name="robots" content="noindex/);
assert(!missing.includes('rel="canonical"'));

const titles = new Set<string>();
for (const [path, image, schema] of [
  ["/", "/og", "WebSite"],
  ["/link", "/og"],
  ["/about", "/about/og", "ProfilePage"],
  ["/projects", "/projects/og"],
  ["/projects/dpip", "/projects/dpip/og", "CreativeWork"],
  ["/projects/dpip/case-study", "/projects/dpip/og", "Article"],
  ["/blog", "/blog/og"],
  ["/blog/category/開發", "/blog/og"],
  ["/blog/tag/Next.js", "/blog/og"],
  ["/blog/first-post", "/blog/first-post/og", "BlogPosting"],
  ["/time", "/og"],
] as const) {
  const url = path === "/" ? base : new URL(path, base).href;
  const html = await get(path + "?ref=portfolio");
  const values = new Map<string, string[]>();
  const collect = (selector: string, attribute: string) => ({
    element(element: HTMLRewriterTypes.Element) {
      const value = element.getAttribute(attribute);
      assert.ok(value, path);
      values.set(selector, [...(values.get(selector) ?? []), value]);
    },
  });
  let title = "";
  const alts: string[] = [];
  const rewriter = new HTMLRewriter().on("title", {
    text(chunk) {
      title += chunk.text;
    },
  });
  const checks = [
    ['link[rel="canonical"]', "href", url],
    ['link[type="application/rss+xml"]', "href", base + "/rss.xml"],
    ['meta[property="og:url"]', "content", url],
    ['meta[property="og:image"]', "content", base + image],
    ['meta[name="twitter:image"]', "content", base + image],
  ];
  for (const [selector, attribute] of checks) {
    rewriter.on(selector, collect(selector, attribute));
  }
  rewriter.on('meta[property="og:image:alt"], meta[name="twitter:image:alt"]', {
    element(element) {
      alts.push(element.getAttribute("content") ?? "");
    },
  });
  await rewriter.transform(new Response(html)).text();
  assert.ok(title && !titles.has(title), path);
  titles.add(title);
  assert.ok(alts.length === 2 && alts[0] && alts[0] === alts[1], path);
  for (const [selector, , value] of checks) {
    assert.deepEqual(values.get(selector), [value], path + " " + selector);
  }
  if (path !== "/time") assert.ok(sitemap.includes(`<loc>${url}</loc>`), path);
  if (schema) {
    const data = html.match(
      /<script type="application\/ld\+json">([^<]*)<\/script>/,
    );
    assert.ok(data, path);
    const entity = JSON.parse(data[1]);
    assert.equal(entity["@type"], schema, path);
    assert.equal(entity.url, url, path);
  }
  console.log("PASS", path);
}
