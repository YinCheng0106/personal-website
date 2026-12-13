// Invoked by article-inventory.test.ts in an isolated Bun process.
import { mock } from "bun:test";
import assert from "node:assert/strict";
mock.module("server-only", () => ({}));
mock.module("@/app/fonts", () => ({ notoSerifTC: { className: "" } }));
const page = await import("@/app/(main)/blog/[slug]/page");
const og = await import("@/app/(main)/blog/[slug]/og/route");
const { default: sitemap } = await import("@/app/sitemap");
const rss = await import("@/app/rss.xml/route");
const { createViewHandler } = await import("@/lib/view-counter");
assert(process.env.FIXTURE);
process.chdir(process.env.FIXTURE);
assert.deepEqual(page.generateStaticParams(), [{ slug: "published" }]);
assert.deepEqual(og.generateStaticParams(), page.generateStaticParams());
const urls = (await sitemap())
  .map((entry) => entry.url)
  .filter((url) => url.startsWith("https://yincheng.app/blog/"));
assert(urls.includes("https://yincheng.app/blog/published"));
assert(!urls.some((url) => url.includes("draft")));
const feed = await rss.GET().text();
assert(feed.includes("/blog/published") && !feed.includes("/blog/draft"));
for (const slug of ["draft", "unknown", "../other"]) {
  const props = { params: Promise.resolve({ slug }) };
  assert(!(await page.generateMetadata(props)).openGraph);
  await assert.rejects(page.default(props), /NEXT_HTTP_ERROR_FALLBACK;404/);
  assert.equal(
    (await og.GET(new Request("https://example.org"), props)).status,
    404,
  );
}
// No src/contents/posts exists under this working directory.
process.chdir("src");
const handle = createViewHandler(() => null);
for (const slug of ["published", "draft", "unknown"]) {
  const res = await handle(new Request("https://example.org"), slug);
  assert.equal(
    (await res.json()).error,
    slug === "published" ? "disabled" : "not_found",
  );
}
