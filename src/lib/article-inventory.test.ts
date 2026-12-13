import { afterEach, beforeEach, expect, test } from "bun:test";
import {
  linkSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  FrontmatterSchema,
  publishedArticles,
  readArticles,
} from "./article-inventory.mjs";
import {
  articleManifest,
  isArticleSlug,
  parseArticleManifest,
} from "./article-manifest.mjs";
import { serializeJsonLd } from "./json-ld";
import { getAllPostsMeta, getPostBySlug } from "./posts";

let root: string;
let dir: string;
const fields =
  'title: Test\ndescription: Example\ndate: "2024-02-29"\ncategory: 開發';
const article = (extra = "") => `---\n${fields}\n${extra}\n---\nBody`;
const put = (name: string, source = article()) =>
  writeFileSync(join(dir, name), source);
const read = () => readArticles(root);

beforeEach(() => {
  root = realpathSync(mkdtempSync(join(tmpdir(), "article-inventory-")));
  dir = join(root, "src/contents/posts");
  mkdirSync(dir, { recursive: true });
});
afterEach(() => rmSync(root, { recursive: true }));

test("published article, exact identity and metadata-only discovery", () => {
  const post = getPostBySlug("first-post");
  expect(post?.draft).toBe(false);
  expect(post?.date).toBe("2026-07-07");
  expect(post?.content).toContain("<Callout");
  for (const meta of getAllPostsMeta()) {
    expect(meta).not.toHaveProperty("source");
    expect(meta).not.toHaveProperty("content");
  }
  for (const key of [
    "unknown",
    "first",
    "First-Post",
    ".",
    "..",
    "../first-post",
    "a/b",
    "a\\b",
    "a%2fb",
    "%2e%2e",
    "first-post\n",
    "first-post.mdx",
    "constructor",
  ]) {
    expect(getPostBySlug(key)).toBeNull();
  }
  expect(isArticleSlug("a".repeat(96))).toBe(true);
  expect(isArticleSlug("a".repeat(97))).toBe(false);
});

test.each([
  "UPPER.mdx",
  "a.MDX",
  "a.mdx.mdx",
  ".mdx",
  "a--b.mdx",
  "a b.mdx",
  "中文.mdx",
  "og.mdx",
  "category.mdx",
  "tag.mdx",
  "series.mdx",
])("rejects ambiguous filename %s", (name) => {
  put(name);
  expect(read).toThrow(/filename/);
});

test("rejects file aliases even when their targets are local", () => {
  put("a.mdx");
  symlinkSync("a.mdx", join(dir, "b.mdx"));
  expect(read).toThrow(/regular local article/);
});

test("rejects symlinks and hard links outside the inventory, including an aliased directory", () => {
  const target = join(root, "other.mdx");
  writeFileSync(target, article());
  const file = join(dir, "b.mdx");
  symlinkSync(target, file);
  expect(read).toThrow(/regular local article/);
  rmSync(file);
  linkSync(target, file);
  expect(read).toThrow(/regular local article/);
  renameSync(dir, join(root, "elsewhere"));
  symlinkSync(join(root, "elsewhere"), dir, "dir");
  expect(read).toThrow(/local article directory/);
});

test("accepts YAML with the existing authoring defaults, CRLF and optional metadata", () => {
  put("notes.txt", "Not an article");
  put("a.mdx");
  put(
    "b.mdx",
    "\uFEFF" +
      article(
        'updated: "2024-03-01T10:20:00+08:00"\nseries: 範例\ncover: /me/avatar.jpg\ntags: [A, B]',
      )
        .replace("---", "---yaml")
        .replaceAll("\n", "\r\n"),
  );
  const [a, b] = read();
  expect(a).toMatchObject({ tags: [], draft: false, content: "Body" });
  expect(b).toMatchObject({
    series: "範例",
    cover: "/me/avatar.jpg",
    tags: ["A", "B"],
    updated: "2024-03-01T10:20:00+08:00",
    content: "Body",
  });
});

test("rejects engine selectors before parser dispatch and requires complete fences", () => {
  for (const selector of [
    "js",
    "JavaScript",
    "  js",
    "json",
    "toml",
    "yaml extra",
    "---js",
  ]) {
    put("a.mdx", article().replace("---", "---" + selector));
    expect(read).toThrow(/YAML frontmatter fences/);
  }
  for (const value of [
    "Body",
    "---\n" + fields,
    article().replace("---\nBody", "---extra\nBody"),
  ]) {
    put("a.mdx", value);
    expect(read).toThrow(/fences/);
  }
});

test("malformed fields, invalid calendar dates, duplicate YAML keys and draft typos fail the whole inventory", () => {
  put("a.mdx");
  for (const source of [
    article().replace("Test", "''"),
    article().replace("description: Example", ""),
    article().replace("開發", "'  '"),
    article().replace("2024-02-29", "2023-02-29"),
    article().replace("2024-02-29", "not-a-date"),
    ...[
      "tags: bad",
      "tags: [a, '']",
      "tags: [a, a]",
      "tags: [",
      "draft: 0",
      "draft: 'false'",
      "draft: true\ndraft: false",
      "draf: true",
      "series: []",
      "series: ..",
      "updated: '2025-02-30'",
      "cover: javascript:bad",
      "cover: //host/a.png",
      "cover: /../a.png",
    ].map(article),
  ]) {
    put("b.mdx", source);
    expect(read).toThrow(/frontmatter in b\.mdx/);
  }
});

test("a sorted slug-only manifest tracks publication, rename and removal", () => {
  put("z.mdx");
  put("a.mdx", article("draft: true"));
  const first = read();
  const manifest = articleManifest(first);
  expect(manifest).toBe('["z"]');
  expect(publishedArticles(first, manifest).map((p) => p.slug)).toEqual(["z"]);
  put("a.mdx");
  const next = read();
  expect(() => publishedArticles(next, manifest)).toThrow(/stale/);
  expect(articleManifest([...next].reverse())).toBe('["a","z"]');
  renameSync(join(dir, "a.mdx"), join(dir, "new.mdx"));
  expect(articleManifest(read())).toBe('["new","z"]');
  rmSync(join(dir, "z.mdx"));
  expect(articleManifest(read())).toBe('["new"]');
  for (const invalid of [
    "",
    "null",
    "{}",
    '["a","a"]',
    '["z","a"]',
    '["../a"]',
    "[1]",
  ]) {
    expect(() => parseArticleManifest(invalid)).toThrow();
  }
});

test("JSON-LD preserves semantic values without a literal HTML tag boundary", () => {
  const data = {
    headline: '</ScRiPt><i id="fixture">測試</i>',
    tags: ["A < B", "&", "\u2028", "\\u003c"],
  };
  const json = serializeJsonLd(data);
  expect(json).not.toContain("<");
  expect(json).toContain("\\u003c");
  expect(JSON.parse(json)).toEqual(data);
});

// Use a separate module graph for production defines, font stubs and cwd.
// No backend environment is inherited. The production API has no MDX directory.
test("production page, metadata, OG, feed and counter share the published set", () => {
  put("published.mdx");
  put(
    "draft.mdx",
    article("draft: true\nseries: draft-series\ntags: [draft-tag]"),
  );
  const manifest = articleManifest(read());
  const child = Bun.spawnSync(
    [
      process.execPath,
      "--no-env-file",
      "--define",
      'process.env.NODE_ENV:"production"',
      "--define",
      `__PUBLISHED_ARTICLES__:${JSON.stringify(manifest)}`,
      "scripts/check-blog-fixture.ts",
    ],
    { env: { FIXTURE: root } },
  );
  expect(child.exitCode, child.stderr.toString()).toBe(0);
});

test("accepts 32 tags and names the article and limit on overflow", () => {
  const tags = Array.from({ length: 32 }, (_, i) => "tag-" + i);
  put("post.mdx", article("tags: " + JSON.stringify(tags)));
  expect(read()[0].tags).toEqual(tags);
  put("post.mdx", article("tags: " + JSON.stringify([...tags, "extra"])));
  expect(read).toThrow("Invalid frontmatter in post.mdx: tags (maximum 32)");
});

test("Zod rejects oversized tag arrays before reading elements", () => {
  let reads = 0;
  const tags = new Array(64).fill(null);
  Object.defineProperty(tags, 0, {
    get() {
      reads++;
      return null;
    },
  });
  const result = FrontmatterSchema.shape.tags.safeParse(tags);
  expect(result.success).toBe(false);
  if (!result.success)
    expect(result.error.issues.map((i) => i.code)).toEqual(["too_big"]);
  expect(reads).toBe(0);
});
