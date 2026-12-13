import { describe, expect, mock, test } from "bun:test";
import type { ProjectV2 } from "@/lib/project-v2";
import { projects } from "@/lib/projects";

mock.module("server-only", () => ({}));
const { getProjectGitHubSummary, getProjectGitHubDetails } = await import(
  "@/lib/github"
);

const summary = async (...args: Parameters<typeof getProjectGitHubSummary>) =>
  (await getProjectGitHubSummary(...args)).data;
const details = async (...args: Parameters<typeof getProjectGitHubDetails>) =>
  (await getProjectGitHubDetails(...args)).data;

const hidden = "HIDDEN_SENTINEL";
const url = "https://api.github.com/repos/owner/project";
const project: ProjectV2 = {
  ...projects[0],
  repositories: [
    { provider: "github", repository: "owner/secondary" },
    { provider: "github", repository: "owner/project", isPrimary: true },
  ],
};
const metadata = {
  visibility: "public",
  private: false,
  stargazers_count: 0,
  forks_count: 12,
  watchers_count: 4,
  owner: { login: hidden },
  permissions: hidden,
  description: hidden,
  topics: ["example"],
  homepage: "https://example.com",
  license: { key: "mit", name: "MIT License", spdx_id: "MIT", node_id: hidden },
};
const published = {
  draft: false,
  prerelease: false,
  name: "Public release",
  tag_name: "v1",
  html_url: "https://github.com/owner/project/releases/tag/v1",
  published_at: "2026-01-01T00:00:00Z",
  author: { login: hidden },
  assets: [{ name: hidden }],
  body: hidden,
  upload_url: hidden,
};
const publicUser = {
  id: 1,
  login: "user",
  type: "User",
  avatar_url: "https://avatars.githubusercontent.com/u/1?v=4",
  html_url: "https://github.com/user",
};
const user = {
  ...publicUser,
  node_id: hidden,
  events_url: hidden,
};
const readme = {
  encoding: "base64",
  content: btoa("# Public"),
  path: "README.md",
  html_url: "https://github.com/owner/project/blob/main/README.md",
  download_url:
    "https://raw.githubusercontent.com/owner/project/main/README.md",
};
function fixture(repo: unknown = metadata, releases: unknown = [published]) {
  const calls: string[] = [];
  const responses: Record<string, unknown> = {
    [url]: repo,
    [url + "/releases"]: releases,
    [url + "/contributors"]: [user],
    [url + "/languages"]: { TypeScript: 8, Rust: 2 },
    [url + "/readme"]: { ...readme, sha: hidden },
  };
  const fetcher = async (input: string) => {
    calls.push(input);
    const v = responses[input];
    return v instanceof Response ? v : Response.json(v);
  };
  return { calls, responses, fetcher };
}
describe("public GitHub summaries", () => {
  test("requests only the four featured primary repositories and projects valid zeros", async () => {
    const calls: string[] = [];
    const featured = projects.filter((p) => p.presentation.featured);
    const rows = await Promise.all(
      featured.map((p) =>
        summary(p, async (input) => {
          calls.push(input);
          return Response.json({ ...metadata, forks_count: 0 });
        }),
      ),
    );
    expect(rows).toEqual(Array(4).fill({ stars: 0, forks: 0 }));
    expect(calls).toEqual(
      featured.map(
        (p) =>
          "https://api.github.com/repos/" +
          p.repositories!.find((r) => r.isPrimary)!.repository,
      ),
    );
    expect(new Set(calls).size).toBe(4);
  });
  test("omits missing or invalid counts independently", async () => {
    for (const bad of [
      undefined,
      null,
      "0",
      false,
      {},
      -1,
      0.5,
      Number.MAX_SAFE_INTEGER + 1,
    ]) {
      const f = fixture({ ...metadata, stargazers_count: bad });
      expect(await summary(project, f.fetcher)).toEqual({ forks: 12 });
      expect(f.calls).toEqual([url]);
    }
    expect(
      await summary(
        project,
        fixture({ visibility: "public", private: false }).fetcher,
      ),
    ).toBeNull();
  });
  test("does not fetch without an explicit primary or for excluded projects", async () => {
    const f = fixture();
    for (const p of [
      { ...project, repositories: project.repositories!.slice(0, 1) },
      { ...project, publicationStatus: "private" as const },
      { ...project, publicationStatus: "draft" as const },
    ]) {
      expect(await summary(p, f.fetcher)).toBeNull();
      expect(await details(p, f.fetcher)).toBeNull();
    }
    const unlisted = { ...project, publicationStatus: "unlisted" as const };
    expect(await summary(unlisted, f.fetcher)).toBeNull();
    expect(f.calls).toEqual([]);
    expect((await details(unlisted, f.fetcher))?.forks).toBe(12);
  });
  test("keeps failure categories server-side and handles malformed optional URLs", async () => {
    for (const read of [getProjectGitHubSummary, getProjectGitHubDetails]) {
      for (const [input, status] of [
        [new Response(null, { status: 403 }), "restricted"],
        [{ ...metadata, private: true }, "restricted"],
        [new Response(null, { status: 503 }), "unavailable"],
        [new Response("{"), "malformed"],
        [{ visibility: "public" }, "malformed"],
      ] as const) {
        expect(await read(project, fixture(input).fetcher)).toEqual({
          status,
          data: null,
        });
      }
    }
    for (const homepage of [
      "",
      "broken",
      "http://",
      "https://user@example.org/",
    ]) {
      const result = await details(
        project,
        fixture({ ...metadata, homepage }).fetcher,
      );
      expect(result?.homepage).toBeNull();
      expect(result?.stars).toBe(0);
    }
  });
  test("fails closed before any secondary request", async () => {
    for (const fn of [summary, details]) {
      for (const data of [
        null,
        [],
        {},
        { private: false },
        { visibility: "public" },
        { ...metadata, visibility: "internal" },
        { ...metadata, private: true },
        { ...metadata, visibility: "private", private: true },
        { ...metadata, private: "false" },
        new Response("{"),
        ...[401, 403, 404, 503].map((status) => new Response(null, { status })),
      ]) {
        const f = fixture(data);
        expect(await fn(project, f.fetcher)).toBeNull();
        expect(f.calls).toEqual([url]);
      }
      expect(
        await fn(project, async () => {
          throw Error(hidden);
        }),
      ).toBeNull();
    }
  });
});
describe("public GitHub details", () => {
  test("projects only display data after checking visibility", async () => {
    const f = fixture();
    const d = await details(project, f.fetcher);
    expect(f.calls).toEqual([
      url,
      url + "/releases",
      url + "/languages",
      url + "/contributors",
      url + "/readme",
    ]);
    expect(d).toEqual({
      stars: 0,
      forks: 12,
      watchers: 4,
      topics: ["example"],
      homepage: metadata.homepage,
      license: { key: "mit", spdx_id: "MIT" },
      readme,
      languages: { TypeScript: 8, Rust: 2 },
      contributors: [publicUser],
      release: {
        name: published.name,
        html_url: published.html_url,
        published_at: published.published_at,
        prerelease: false,
      },
    });
    expect(JSON.stringify(d)).not.toContain(hidden);
  });
  test("filters drafts and malformed records before selecting in upstream order", async () => {
    const invalid = [
      null,
      {},
      ...[
        { draft: true },
        { draft: undefined },
        { draft: "false" },
        { prerelease: null },
        { published_at: null },
        { published_at: "2026-02-30T00:00:00Z" },
        { published_at: "invalid" },
        { published_at: "9999-01-01T00:00:00Z" },
        { tag_name: "" },
        { name: {} },
        { html_url: "https://github.com/owner/other/releases/tag/v1" },
        { html_url: "javascript:bad" },
      ].map((p) => ({ ...published, name: hidden, ...p })),
    ];
    for (const releases of [invalid, [], null, {}]) {
      expect(
        (await details(project, fixture(metadata, releases).fetcher))?.release,
      ).toBeNull();
    }
    const first = { ...published, name: null, prerelease: true };
    const d = await details(
      project,
      fixture(metadata, [...invalid, first, published]).fetcher,
    );
    expect(d?.release).toEqual({
      name: "v1",
      prerelease: true,
      html_url: first.html_url,
      published_at: first.published_at,
    });
    expect(JSON.stringify(d)).not.toContain(hidden);
  });
  test("keeps identities and order when only some avatars are approved", async () => {
    const f = fixture();
    const integration = {
      id: 2,
      login: "helper[bot]",
      type: "Bot",
      html_url: "https://github.com/apps/helper",
      avatar_url: "https://avatars.githubusercontent.com/in/2?v=4",
    };
    const rejected = [
      undefined,
      null,
      123,
      "broken",
      user.avatar_url + "&size=32",
      "https://example.com/u/1?v=4",
      "http://avatars.githubusercontent.com/u/1?v=4",
      "https://avatars.githubusercontent.com:8443/u/1?v=4",
    ].map((avatar_url, index) => ({
      id: index + 3,
      login: `member-${index}`,
      type: "User",
      html_url: `https://github.com/member-${index}`,
      avatar_url,
    }));
    f.responses[url + "/contributors"] = [
      user,
      ...rejected,
      { ...user, id: 0 },
      integration,
    ];
    expect((await details(project, f.fetcher))?.contributors).toEqual([
      publicUser,
      ...rejected.map((member) => ({ ...member, avatar_url: null })),
      integration,
    ]);
  });
  test("distinguishes empty contributors from unavailable or invalid identities", async () => {
    const f = fixture();
    for (const response of [
      new Response(null, { status: 503 }),
      {},
      [
        { ...user, id: -1 },
        { ...user, login: " " },
        { ...user, type: null },
        { ...user, html_url: "https://example.com/user" },
        { ...user, html_url: "https://github.com/user?tab=repositories" },
        { ...user, html_url: "http://github.com/user" },
      ],
    ]) {
      f.responses[url + "/contributors"] = response;
      expect((await details(project, f.fetcher))?.contributors).toBeNull();
    }
    f.responses[url + "/contributors"] = [];
    expect((await details(project, f.fetcher))?.contributors).toEqual([]);
  });
  test("keeps public counts when optional data is unavailable or malformed", async () => {
    const f = fixture({
      ...metadata,
      topics: [{}],
      license: {},
      homepage: "javascript:bad",
    });
    f.responses[url + "/contributors"] = [
      { ...user, avatar_url: "https://example.com/photo" },
    ];
    f.responses[url + "/languages"] = { Rust: -1 };
    f.responses[url + "/readme"] = new Response("{");
    f.responses[url + "/releases"] = new Response(null, { status: 503 });
    expect(await details(project, f.fetcher)).toEqual({
      stars: 0,
      forks: 12,
      watchers: 4,
      topics: [],
      license: null,
      homepage: null,
      release: null,
      contributors: [{ ...publicUser, avatar_url: null }],
      languages: null,
      readme: null,
    });
  });
  test("rechecks access and keeps optional sections anonymous with their own TTLs", async () => {
    const policies: unknown[] = [];
    const fetcher: NonNullable<Parameters<typeof details>[1]> = async (
      input,
      init,
    ) => {
      policies.push([
        init?.cache ?? init?.next?.revalidate,
        init?.redirect,
        input === url
          ? "metadata"
          : new Headers(init?.headers).has("authorization"),
      ]);
      return fixture().fetcher(input);
    };
    await summary(project, fetcher);
    await details(project, fetcher);
    expect(policies).toEqual([
      [300, "error", "metadata"],
      ["no-store", "error", "metadata"],
      [300, "error", false],
      [300, "error", false],
      [3600, "error", false],
      [300, "error", false],
    ]);
  });
  test("never lets cached detail responses authorize a later read", async () => {
    const f = fixture();
    const cache = new Map<string, Response>();
    const fetcher: Parameters<typeof details>[1] = async (input, init) => {
      if (init?.cache === "no-store") return f.fetcher(input);
      if (!cache.has(input)) cache.set(input, await f.fetcher(input));
      return cache.get(input)!.clone();
    };
    expect((await summary(project, fetcher))?.stars).toBe(0);
    expect((await details(project, fetcher))?.release?.name).toBe(
      published.name,
    );
    for (const next of [
      { ...metadata, private: true, visibility: "private" },
      new Response(null, { status: 401 }),
      new Response(null, { status: 503 }),
    ]) {
      f.responses[url] = next;
      f.calls.length = 0;
      expect(await details(project, fetcher)).toBeNull();
      expect(f.calls).toEqual([url]);
      cache.delete(url);
      f.responses[url] =
        next instanceof Response
          ? new Response(null, { status: next.status })
          : next;
      expect(await summary(project, fetcher)).toBeNull();
    }
  });
});
