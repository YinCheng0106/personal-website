// @ts-check
import {
  closeSync,
  constants,
  fstatSync,
  lstatSync,
  openSync,
  readFileSync,
  readdirSync,
  realpathSync,
} from "node:fs";
import { join } from "node:path";
import matter from "gray-matter";
import { z } from "zod";
import { articleManifest, isArticleSlug } from "./article-manifest.mjs";

const text = z.string().refine((v) => v.trim().length > 0);
const taxonomy = text.refine(
  (v) => v === v.trim() && v !== "." && v !== ".." && !/[/\\%]/.test(v),
);
const date = z
  .union([z.iso.date(), z.iso.datetime({ offset: true })])
  .refine((v) => Number.isFinite(Date.parse(v)));

export const FrontmatterSchema = z.strictObject({
  title: text,
  date,
  description: text,
  category: taxonomy,
  tags: z
    .array(taxonomy)
    .max(32)
    .refine((v) => new Set(v).size === v.length)
    .default([]),
  draft: z.boolean().default(false),
  cover: z
    .string()
    .regex(/^\/(?:[\w-]+\/)*[\w.-]+\.(?:avif|gif|jpe?g|png|webp)$/i)
    .optional(),
  series: taxonomy.optional(),
  updated: date.optional(),
});

/** @param {string} file @param {string} source */
function parseArticle(file, source) {
  // gray-matter selects an engine from the first line even with language set.
  // Check the exact fences (including its first possible close) before parsing.
  const input = source.replace(/^\uFEFF/, "");
  const end = input.indexOf("\n---");
  if (
    !/^---(?:[ \t]*(?:yaml|yml))?[ \t]*\r?\n/i.test(input) ||
    end < 0 ||
    !/^\n---(?:\r?\n|$)/.test(input.slice(end))
  ) {
    throw new Error(`Invalid YAML frontmatter fences in ${file}`);
  }
  let parsed;
  try {
    parsed = matter(input, { language: "yaml" });
  } catch {
    throw new Error(`Invalid YAML frontmatter in ${file}`);
  }
  const result = FrontmatterSchema.safeParse(parsed.data);
  if (!result.success) {
    const fields = result.error.issues.map((issue) =>
      issue.path[0] === "tags" && issue.code === "too_big"
        ? `tags (maximum ${issue.maximum})`
        : issue.path.join(".") || "(root)",
    );
    throw new Error(`Invalid frontmatter in ${file}: ${fields.join(", ")}`);
  }
  return { ...result.data, content: parsed.content, source };
}

/** @param {string} dir @param {string} file */
function readSource(dir, file) {
  const path = join(dir, file);
  const stat = lstatSync(path);
  if (!stat.isFile() || stat.nlink !== 1 || realpathSync(path) !== path) {
    throw new Error(`Expected a regular local article: ${file}`);
  }
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const opened = fstatSync(fd);
    if (opened.dev !== stat.dev || opened.ino !== stat.ino) {
      throw new Error(`Article changed while opening: ${file}`);
    }
    return readFileSync(fd, "utf8");
  } finally {
    closeSync(fd);
  }
}

/** Read only enumerated filenames inside the repository. Request data never enters here. */
export function readArticles(root = process.cwd()) {
  const dir = join(root, "src/contents/posts");
  if (realpathSync(dir) !== dir)
    throw new Error("Expected a local article directory");

  const seen = new Set();
  return readdirSync(dir, { withFileTypes: true })
    .filter(
      (entry) => entry.isSymbolicLink() || /\.mdx[.\s]*$/i.test(entry.name),
    )
    .map((entry) => entry.name)
    .sort()
    .map((file) => {
      const slug = file.slice(0, -4);
      if (!file.endsWith(".mdx") || !isArticleSlug(slug) || seen.has(slug)) {
        throw new Error(`Invalid or duplicate article filename: ${file}`);
      }
      seen.add(slug);
      return { slug, ...parseArticle(file, readSource(dir, file)) };
    });
}

/** @param {ReturnType<typeof readArticles>} articles @param {string} manifest */
export function publishedArticles(articles, manifest) {
  if (articleManifest(articles) !== manifest) {
    throw new Error("Published article manifest is stale. Rebuild the site.");
  }
  return articles.filter((post) => !post.draft);
}
