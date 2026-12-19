import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { getPostBySlug } from "@/lib/posts";
import { BlobCard } from "./blogCard";
import { BlogList } from "./blogList";

const post = getPostBySlug("first-post")!;

test("names the search field independently of its hint and mounts an empty status", () => {
  const html = renderToStaticMarkup(<BlogList posts={[post]} />);
  expect(html).toMatch(/<input[^>]*type="search"[^>]*aria-label="搜尋文章"/);
  expect(html).toMatch(/<p role="status"[^>]*><\/p>/);
  expect(html).not.toContain("清除搜尋");
});

test("keeps the named card and taxonomy links separate with labelled metadata", () => {
  const html = renderToStaticMarkup(<BlobCard post={post} />);
  expect(html).toContain(`aria-label="${post.title}"`);
  expect(html).toContain(`href="/blog/${post.slug}"></a>`);
  expect(html).toContain(
    `<time dateTime="${post.date}">${post.formatDate}</time>`,
  );
  expect(html).toContain("發布日期");
  expect(html).toContain("閱讀時間");
  expect(html).toMatch(/<h2\b/);
  for (const tag of post.tags) {
    expect(html).toContain(`href="/blog/tag/${encodeURIComponent(tag)}"`);
  }
  expect(renderToStaticMarkup(<BlobCard post={post} heading="h3" />)).toMatch(
    /<h3\b/,
  );
});
