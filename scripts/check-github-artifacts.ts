import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { projects } from "../src/lib/projects";

// Run after a production build. Check both representations, including the
// scripts embedded in HTML. Never include response contents in failures.
const html = await readFile(".next/server/app/index.html", "utf8");
const rsc = await readFile(".next/server/app/index.rsc", "utf8");
const flight = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)]
  .map((match) => match[1])
  .filter((script) => script.includes("self.__next_f"))
  .join("");
const featured = projects.filter((project) => project.presentation.featured);
assert.equal(featured.length, 4);
for (const [label, body] of Object.entries({ html, flight, rsc })) {
  const source = body.replaceAll('\\"', '"');
  for (const { slug } of featured) {
    assert.ok(source.includes(`"slug":"${slug}"`), `${label} missing ${slug}`);
  }
  const forbidden =
    /"(?:readme|releases?|contributors|languages|owner|license|topics|upload_url|assets_url|download_url|avatar_url|publicationStatus|repositories|contributionEvidence|caseStudy|attribution|lifecycle)"\s*:|HIDDEN_SENTINEL|QA_PRIVATE_X|QA_HIDDEN_X|GITHUB_TOKEN/;
  assert.ok(!forbidden.test(source), `unexpected project data in ${label}`);
  console.log(label, Buffer.byteLength(body));
}

// A Client Component importing a display constant from the registry can
// bundle every record, even if the rendered list only includes public ones.
const chunks = Array.from(new Bun.Glob("**/*.js").scanSync(".next/static"));
assert.ok(chunks.length, "missing client chunks");
for (const path of chunks) {
  const js = await readFile(`.next/static/${path}`, "utf8");
  assert.ok(
    !/publicationStatus|contributionEvidence|GITHUB_TOKEN|api\.github\.com\/repos\//.test(
      js,
    ),
    `server project data or GitHub fetch logic bundled into ${path}`,
  );
}
console.log("client chunks", chunks.length);
