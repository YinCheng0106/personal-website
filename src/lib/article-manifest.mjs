// @ts-check
// Shared by next.config.mjs, the MDX inventory and the server-only views API.
// These route names already belong to the Blog, not individual articles.
const reserved = new Set(["category", "tag", "series", "og"]);

/** @param {unknown} slug */
export function isArticleSlug(slug) {
  return (
    typeof slug === "string" &&
    slug.length <= 96 &&
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) &&
    !reserved.has(slug)
  );
}

/** @param {Array<{slug: string, draft: boolean}>} posts */
export function articleManifest(posts) {
  const slugs = posts.filter((post) => !post.draft).map((post) => post.slug);
  return JSON.stringify(slugs.sort());
}

/** @param {string} manifest @returns {Set<string>} */
export function parseArticleManifest(manifest) {
  const slugs = JSON.parse(manifest);
  if (
    !Array.isArray(slugs) ||
    slugs.some((slug, i) => !isArticleSlug(slug) || (i && slug <= slugs[i - 1]))
  ) {
    throw new Error("Invalid published article manifest");
  }
  return new Set(slugs);
}
