import { expect, mock, test } from "bun:test";
import { pageMetadata } from "./page-metadata";
import { siteConfig } from "./site";
import { getAllPostsMeta } from "./posts";

mock.module("server-only", () => ({}));
const { default: sitemap } = await import("@/app/sitemap");

test("canonical, social cards and RSS share the production origin", () => {
  for (const path of ["/", "/link", "/blog/category/%E9%96%8B%E7%99%BC"]) {
    const page = pageMetadata({
      path,
      title: "YinCheng",
      description: "範例",
      image: "/og",
    });
    const url = path === "/" ? siteConfig.url : siteConfig.url + path;
    expect(page.alternates?.canonical).toBe(url);
    expect(page.alternates?.types?.["application/rss+xml"]).toEqual([
      { url: "/rss.xml", title: siteConfig.blog.title },
    ]);
    expect(page.openGraph).toMatchObject({
      url,
      locale: "zh_TW",
      images: [
        {
          url: "https://yincheng.app/og",
          width: 1200,
          height: 630,
          alt: "YinCheng",
        },
      ],
    });
    expect(page.twitter?.images).toEqual(page.openGraph?.images);
  }
});

test("sitemap excludes the retired route and only dates editorial content", async () => {
  const entries = await sitemap();
  const urls = entries.map(({ url }) => url);
  expect(new Set(urls).size).toBe(entries.length);
  expect(urls).not.toContain("https://yincheng.app/stars");
  expect(urls).toContain("https://yincheng.app");
  expect(entries.filter((entry) => entry.lastModified)).toEqual(
    getAllPostsMeta().map((post) => ({
      url: `${siteConfig.url}/blog/${post.slug}`,
      lastModified: new Date(post.updated ?? post.date),
    })),
  );
});
