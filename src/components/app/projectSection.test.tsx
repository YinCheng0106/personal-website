import "@/lib/github-cache.fixture";
import { expect, mock, test } from "bun:test";
import { Children, isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { projects } from "@/lib/projects";

mock.module("server-only", () => ({}));
mock.module("@/app/fonts", () => ({
  notoSerifTC: { className: "test-serif" },
  playfairDisplay: { className: "test-display" },
}));
const { ProjectSection } = await import("./projectSection");
const { ProjectCard } = await import("./projectCard");

function cardProps(node: ReactNode): unknown[] {
  return Children.toArray(node).flatMap((child): unknown[] => {
    if (!isValidElement<{ children?: ReactNode }>(child)) return [];
    if (child.type === ProjectCard) return [child.props];
    return cardProps(child.props.children);
  });
}

test("renders only local card fields and public counts, even during an outage", async () => {
  const featured = projects.filter((p) => p.presentation.featured);
  expect(featured.map((project) => project.slug)).toEqual([
    "dpip", "personai-api", "personal-website", "quotamew",
  ]);
  const original = globalThis.fetch;
  try {
    for (const scenario of ["public", "private", "unavailable"]) {
      const calls: string[] = [];
      globalThis.fetch = Object.assign(
        async (input: RequestInfo | URL) => {
          calls.push(String(input));
          return Response.json(
            {
              visibility: scenario,
              private: scenario === "private",
              stargazers_count: 0,
              forks_count: 7,
              readme: "HIDDEN_SENTINEL",
              releases: [{ draft: true, name: "HIDDEN_SENTINEL" }],
              contributors: [{ node_id: "HIDDEN_SENTINEL" }],
            },
            { status: scenario === "unavailable" ? 503 : 200 },
          );
        },
        { preconnect: original.preconnect },
      );
      const section = await ProjectSection();
      expect(calls).toHaveLength(4);
      expect(
        calls.every((url) =>
          /^https:\/\/api\.github\.com\/repos\/[^/]+\/[^/]+$/.test(url),
        ),
      ).toBe(true);
      expect(cardProps(section)).toEqual(
        featured.map(({ slug, title, summary, presentation }) => ({
          project: {
            slug,
            title,
            summary,
            language: presentation.language,
            featured: true,
          },
          stats: scenario === "public" ? { stars: 0, forks: 7 } : null,
        })),
      );
      const html = renderToStaticMarkup(section);
      expect(html).not.toContain("HIDDEN_SENTINEL");
      for (const project of featured) {
        expect(html).toContain(`href="/projects/${project.slug}"`);
        expect(html).toContain(project.summary);
      }
      expect(html).toContain("團隊協作");
      expect(html.includes("mdi:star-outline")).toBe(scenario === "public");
      expect(html.includes("mdi:source-fork")).toBe(scenario === "public");
    }
  } finally {
    globalThis.fetch = original;
  }
});

test("labels zero counts independently and omits unavailable metrics", () => {
  const project = {
    slug: "example",
    title: "Example",
    summary: "Example project",
    featured: true,
  };
  for (const stats of [{ stars: 0 }, { forks: 0 }, null]) {
    const html = renderToStaticMarkup(
      <ProjectCard project={project} stats={stats} />,
    );
    expect(html).toContain('href="/projects/example"');
    expect(html.includes("Stars")).toBe(stats?.stars !== undefined);
    expect(html.includes("Forks")).toBe(stats?.forks !== undefined);
    if (stats) expect(html).toMatch(/(?:Stars|Forks)\s*<\/span>0/);
  }
});
