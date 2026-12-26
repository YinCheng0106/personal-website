import { expect, test } from "bun:test";
import { serializeJsonLd } from "./json-ld";
import { getAllPostsMeta } from "./posts";
import { projects } from "./projects";
import {
  blogPosting,
  caseStudyArticle,
  profile,
  projectWork,
  website,
} from "./structured-data";

test("the article author identifies the profile without inventing an edit date", () => {
  const post = {
    ...getAllPostsMeta()[0],
    title: "</script><script>example</script>",
    updated: undefined,
  };
  const data = blogPosting(post);
  expect(website.url).toBe("https://yincheng.app/");
  expect(data.author["@id"]).toBe(profile.mainEntity["@id"]);
  expect(data.author.url).toBe(profile.url);
  expect(data.mainEntityOfPage["@id"]).toBe(data.url);
  const json = serializeJsonLd(data);
  expect(json).not.toContain("<");
  expect(json).not.toContain("dateModified");
  expect(JSON.parse(json).headline).toBe(post.title);
  const updated = "2026-08-01";
  expect(blogPosting({ ...post, updated }).dateModified).toBe(updated);
});

test("a case study is about the product and does not claim ownership", () => {
  const project = projects.find(({ slug }) => slug === "dpip")!;
  const work = projectWork(project);
  const article = caseStudyArticle({
    project,
    href: "/projects/dpip/case-study",
    title: "Example",
    description: "Example",
  });
  expect(article.about["@id"]).toBe(work["@id"]);
  expect(article.url).toBe(work.url + "/case-study");
  expect(article.image).toBe(work.url + "/og");
  expect(work).not.toHaveProperty("author");
  expect(work).not.toHaveProperty("repositories");
  expect(article).not.toHaveProperty("datePublished");
});
