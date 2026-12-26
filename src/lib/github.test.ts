import { testCache } from "./github-cache.fixture";
import { describe, expect, mock, spyOn, test } from "bun:test";
import type { ProjectV2 } from "@/lib/project-v2";
import { projects } from "@/lib/projects";

mock.module("server-only", () => ({}));
const {
  getProjectGitHubSummary,
  getProjectGitHubSummaries,
  getProjectGitHubDetails,
} = await import("@/lib/github");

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
  watchers_count: 0,
  subscribers_count: 4,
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
const contents = {
  encoding: "base64",
  content: btoa("# Public"),
  path: "README.md",
  html_url: "https://github.com/owner/project/blob/main/README.md",
  download_url:
    "https://raw.githubusercontent.com/owner/project/main/README.md",
};
const readme = {
  markdown: "# Public",
  path: contents.path,
  htmlUrl: contents.html_url,
  downloadUrl: contents.download_url,
};
function fixture(repo: unknown = metadata, releases: unknown = [published]) {
  const calls: string[] = [];
  const responses: Record<string, unknown> = {
    [url]: repo,
    [url + "/releases"]: releases,
    [url + "/contributors"]: [user],
    [url + "/languages"]: { TypeScript: 8, Rust: 2 },
    [url + "/readme"]: { ...contents, sha: hidden },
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
        [new Response(null, { status: 401 }), "authorization"],
        [new Response(null, { status: 403 }), "authorization"],
        [new Response(null, { status: 404 }), "restricted"],
        [{ ...metadata, private: true }, "restricted"],
        [new Response(null, { status: 503 }), "upstream"],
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
  test("uses subscriptions for watchers and never falls back to stars", async () => {
    for (const [subscribers_count, expected] of [
      [0, 0],
      [3, 3],
      [undefined, undefined],
      [-1, undefined],
      ["42", undefined],
    ] as const) {
      const f = fixture({
        ...metadata,
        stargazers_count: 17,
        watchers_count: 17,
        subscribers_count,
      });
      const data = await details(project, f.fetcher);
      expect(data?.stars).toBe(17);
      expect(data?.watchers).toBe(expected);
    }
  });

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
        init?.cache,
        init?.redirect,
        input === url
          ? "metadata"
          : new Headers(init?.headers).has("authorization"),
      ]);
      return fixture().fetcher(input);
    };
    testCache.ttls.length = 0;
    await summary(project, fetcher);
    await details(project, fetcher);
    expect(testCache.ttls).toEqual([300, 300, 300, 3600, 300]);
    expect(policies).toEqual([
      ["no-store", "error", "metadata"],
      ["no-store", "error", "metadata"],
      ["no-store", "error", false],
      ["no-store", "error", false],
      ["no-store", "error", false],
      ["no-store", "error", false],
    ]);
  });
  test("failed foreground ISR refreshes cannot restore previously public summaries", async () => {
    testCache.entries = new Map();
    try {
      expect((await summary(project, fixture().fetcher))?.stars).toBe(0);
      testCache.stale = true;
      for (const failed of [
        { ...metadata, visibility: "private", private: true },
        new Response(" ".repeat(256 * 1024 + 1)),
        new Response(null, { status: 503 }),
      ]) {
        const f = fixture(failed);
        expect(await summary(project, f.fetcher)).toBeNull();
        expect(f.calls).toEqual([url]);
      }
    } finally {
      testCache.stale = false;
      testCache.entries = undefined;
    }
  });

  test("never lets cached detail responses authorize a later read", async () => {
    const f = fixture();
    const fetcher = f.fetcher;
    testCache.entries = new Map();
    try {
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
        testCache.entries.clear();
        f.responses[url] =
          next instanceof Response
            ? new Response(null, { status: next.status })
            : next;
        expect(await summary(project, fetcher)).toBeNull();
      }
    } finally {
      testCache.entries = undefined;
    }
  });
});

describe("GitHub reliability", () => {
  const featured = projects.filter((p) => p.presentation.featured);

  test("bounds cold homepage concurrency and preserves input order and partial results", async () => {
    let active = 0,
      peak = 0;
    const calls: string[] = [];
    const results = await getProjectGitHubSummaries(featured, async (input) => {
      const n = calls.push(input);
      peak = Math.max(peak, ++active);
      await Bun.sleep(n === 1 ? 30 : 1);
      active--;
      if (n === 2) throw Error(hidden);
      return Response.json({ ...metadata, forks_count: n });
    });
    expect(peak).toBe(2);
    expect(calls).toHaveLength(4);
    expect(new Set(calls).size).toBe(4);
    expect(results.map((r) => r.data?.forks)).toEqual([1, undefined, 3, 4]);
    expect(results[1]).toEqual({ status: "network", data: null });
  });

  test("includes queue wait in both budgets and aborts slow headers and bodies", async () => {
    const start = performance.now();
    const aborted: number[] = [];
    let active = 0;
    const slow: Parameters<typeof details>[1] = async (input, init) => {
      const signal = init!.signal!;
      active++;
      function abort(reject: (err: Error) => void) {
        signal.addEventListener(
          "abort",
          () => {
            active--;
            aborted.push(performance.now() - start);
            reject(Error(hidden));
          },
          { once: true },
        );
      }
      if (input.endsWith("/releases") || input.endsWith("/readme")) {
        return new Response(
          new ReadableStream({
            start(c) {
              c.enqueue(new TextEncoder().encode("{"));
              abort((err) => c.error(err));
            },
          }),
        );
      }
      return new Promise((_, reject) => abort(reject));
    };
    const home = getProjectGitHubSummaries(featured, slow).then((rows) => {
      expect(rows.map((r) => r.status)).toEqual(Array(4).fill("timeout"));
      expect(performance.now() - start).toBeLessThan(3500);
    });
    const detail = await details(project, async (input, init) => {
      if (input === url) {
        await Bun.sleep(250);
        return Response.json(metadata);
      }
      return slow(input, init);
    });
    await home;
    expect(detail?.stars).toBe(0);
    expect(detail?.readme).toBeNull();
    expect(aborted).toHaveLength(8);
    expect(active).toBe(0);
    expect(aborted[0]).toBeGreaterThanOrEqual(2450);
    expect(aborted.at(-1)).toBeGreaterThanOrEqual(4900);
    expect(aborted.at(-1)).toBeLessThan(5500);
  }, 7000);

  test("settles even when the transport ignores abort, and never dispatches expired work", async () => {
    let calls = 0;
    const fetcher = async () => {
      calls++;
      await Bun.sleep(200);
      return Response.json(metadata);
    };
    const deadline = performance.now() + 30;
    expect(
      (await getProjectGitHubSummary(project, fetcher, deadline)).status,
    ).toBe("timeout");
    expect(
      (await getProjectGitHubSummary(project, fetcher, deadline)).status,
    ).toBe("timeout");
    expect(calls).toBe(1);
    await Bun.sleep(220);
  });

  test("a failed optional body does not drop successful siblings", async () => {
    const f = fixture();
    f.responses[url + "/languages"] = new Response(
      new ReadableStream({
        start(c) {
          c.error(Error(hidden));
        },
      }),
    );
    const result = await details(project, f.fetcher);
    expect(result?.languages).toBeNull();
    expect(result?.contributors).toEqual([publicUser]);
    expect(result?.readme).toEqual(readme);
    expect(result?.release?.name).toBe(published.name);
  });

  test("logs only timing and bounded categories once during an outage", async () => {
    const warnings = spyOn(console, "warn").mockImplementation(() => {});
    const clock = spyOn(Date, "now").mockReturnValue(Date.now() + 120000);
    const original = process.env.GITHUB_TOKEN;
    try {
      process.env.GITHUB_TOKEN = hidden;
      const result = await getProjectGitHubSummaries(featured, async () => {
        throw Error(hidden);
      });
      expect(warnings.mock.calls).toEqual([
        [
          "github.request",
          {
            section: "summary",
            status: "network",
            elapsedMs: expect.any(Number),
          },
        ],
      ]);
      expect(JSON.stringify(result)).not.toContain(hidden);
    } finally {
      clock.mockRestore();
      warnings.mockRestore();
      if (original === undefined) delete process.env.GITHUB_TOKEN;
      else process.env.GITHUB_TOKEN = original;
    }
  });

  test("classifies limits conservatively and observes the longest applicable deadline", async () => {
    const base = 1_600_000_000_000;
    let now = base;
    const clock = spyOn(Date, "now").mockImplementation(() => now);
    const original = process.env.GITHUB_TOKEN;
    const reset = "x-ratelimit-reset",
      left = "x-ratelimit-remaining",
      retry = "retry-after";
    const secondary = "You have exceeded a secondary rate limit.";
    const cases: [
      number,
      Record<string, string>,
      string,
      "authorization" | "primary-limit" | "secondary-limit",
      number,
    ][] = [
      [
        403,
        { [left]: "12", [reset]: "1600000300" },
        "Forbidden",
        "authorization",
        0,
      ],
      [403, { [left]: "", [retry]: "-1" }, "Access denied", "authorization", 0],
      [403, {}, "x".repeat(4096) + secondary, "authorization", 0],
      [403, {}, secondary, "secondary-limit", 60],
      [403, {}, "API rate limit exceeded for user", "primary-limit", 60],
      [
        403,
        { [retry]: "10", [left]: "2", [reset]: "1600000300" },
        "",
        "secondary-limit",
        10,
      ],
      [
        403,
        { [left]: "0", [retry]: "10", [reset]: "1600000100" },
        "",
        "primary-limit",
        100,
      ],
      [
        429,
        { [left]: "0", [retry]: "120", [reset]: "1600000100" },
        "",
        "primary-limit",
        120,
      ],
      [
        429,
        { [retry]: new Date(base + 90000).toUTCString() },
        "",
        "secondary-limit",
        90,
      ],
      [
        429,
        { [left]: "0", [reset]: "1599999999", [retry]: "0" },
        "",
        "primary-limit",
        60,
      ],
      [
        429,
        { [retry]: "9999999999999999999999", [reset]: "1.1" },
        "",
        "secondary-limit",
        60,
      ],
      [
        429,
        { [retry]: "12abc", [left]: "-1", [reset]: "NaN" },
        "",
        "secondary-limit",
        60,
      ],
      [429, {}, "", "secondary-limit", 60],
      [429, { [reset]: "1600000005" }, "", "secondary-limit", 60],
      [429, { [reset]: "1600000120" }, "", "secondary-limit", 120],
      [403, { [left]: "0", [reset]: "1600000005" }, "", "primary-limit", 5],
    ];
    try {
      for (const [
        index,
        [status, headers, message, category, seconds],
      ] of cases.entries()) {
        process.env.GITHUB_TOKEN = "fixture-policy";
        now = base + index * 200000;
        const adjusted = { ...headers };
        if (adjusted[reset] && /^\d+$/.test(adjusted[reset]))
          adjusted[reset] = String(Number(adjusted[reset]) + index * 200);
        if (adjusted[retry]?.endsWith("GMT"))
          adjusted[retry] = new Date(now + 90000).toUTCString();
        let calls = 0;
        const read = () =>
          getProjectGitHubSummary(project, async () => {
            if (++calls === 1)
              return Response.json({ message }, { status, headers: adjusted });
            return Response.json(metadata);
          });
        expect((await read()).status).toBe(category);
        if (seconds) {
          now += seconds * 1000 - 1;
          expect((await read()).status).toBe(category);
          expect(calls).toBe(1);
          now++;
        }
        expect((await read()).status).toBe("ok");
        expect(calls).toBe(2);
      }
    } finally {
      clock.mockRestore();
      if (original === undefined) delete process.env.GITHUB_TOKEN;
      else process.env.GITHUB_TOKEN = original;
    }
  });

  test("does not shorten racing limits, dispatch queued reads, or mix credential scopes", async () => {
    let now = 1_650_000_000_000;
    const clock = spyOn(Date, "now").mockImplementation(() => now);
    const original = process.env.GITHUB_TOKEN;
    const calls: string[] = [];
    const limited: Parameters<typeof details>[1] = async (input, init) => {
      calls.push(input);
      if (input === url && init?.cache === "no-store")
        return Response.json(metadata);
      if (calls.length === 2) await Bun.sleep(10);
      return new Response(null, {
        status: 429,
        headers: { "Retry-After": calls.length === 1 ? "120" : "10" },
      });
    };
    try {
      process.env.GITHUB_TOKEN = "fixture-a";
      await getProjectGitHubSummaries(featured, limited);
      expect(calls).toHaveLength(2);
      now += 11000;
      expect(await details(project, limited)).toBeNull();
      expect(calls).toHaveLength(2);
      process.env.GITHUB_TOKEN = "fixture-b";
      const f = fixture();
      expect((await details(project, f.fetcher))?.readme).toEqual(readme);
      calls.length = 0;
      expect((await details(project, limited))?.stars).toBe(0);
      expect(calls).toEqual([url, url + "/releases", url + "/languages"]);
      calls.length = 0;
      expect((await details(project, limited))?.stars).toBe(0);
      expect(calls).toEqual([url]);
      delete process.env.GITHUB_TOKEN;
      expect(await summary(project, limited)).toBeNull();
      expect(calls).toEqual([url]);
      now += 120000;
      expect((await details(project, fixture().fetcher))?.readme).toEqual(
        readme,
      );
    } finally {
      clock.mockRestore();
      if (original === undefined) delete process.env.GITHUB_TOKEN;
      else process.env.GITHUB_TOKEN = original;
    }
  });
});

describe("GitHub resource boundaries", () => {
  const cap = 256 * 1024;
  function padded(value: unknown, bytes: number) {
    const encoded = JSON.stringify(value);
    return encoded + " ".repeat(bytes - Buffer.byteLength(encoded));
  }

  test("counts actual bytes with absent, understated and overstated lengths", async () => {
    for (const length of [null, "1", String(2 * cap)]) {
      for (const size of [cap, cap + 1]) {
        const response = new Response(padded(metadata, size), {
          headers: length ? { "Content-Length": length } : {},
        });
        const result = await getProjectGitHubSummary(
          project,
          async () => response,
        );
        expect(result.status).toBe(size === cap ? "ok" : "oversized");
        expect(response.body?.locked).toBe(false);
      }
    }
    expect((await summary(project, fixture().fetcher))?.stars).toBe(0);
  });

  test("never parses a valid prefix or starts optional reads on visibility overflow", async () => {
    let pulls = 0;
    let cancelled = 0;
    const bytes = new TextEncoder().encode(padded(metadata, cap));
    const stream = new ReadableStream<Uint8Array>(
      {
        async pull(controller) {
          await Bun.sleep(2);
          pulls++;
          controller.enqueue(pulls === 1 ? bytes : new Uint8Array([32]));
        },
        cancel() {
          cancelled++;
        },
      },
      { highWaterMark: 0 },
    );
    const f = fixture(new Response(stream));
    const parse = spyOn(JSON, "parse");
    try {
      expect((await getProjectGitHubDetails(project, f.fetcher)).status).toBe(
        "oversized",
      );
      expect(parse).not.toHaveBeenCalled();
    } finally {
      parse.mockRestore();
    }
    expect(f.calls).toEqual([url]);
    expect([pulls, cancelled, stream.locked]).toEqual([2, 1, false]);
  });

  test("cancels repeated empty chunks without waiting for timer dispatch", async () => {
    let pulls = 0;
    const stream = new ReadableStream({
      pull(controller) {
        if (++pulls === 20) controller.close();
        else controller.enqueue(new Uint8Array(0));
      },
    });
    const result = await getProjectGitHubSummary(
      project,
      async () => new Response(stream),
    );
    expect(result.status).toBe("malformed");
    expect(pulls).toBeLessThan(20);
    expect(stream.locked).toBe(false);
  });

  test("timeout cancels a stalled reader and removes its abort handler", async () => {
    let cancelled = 0;
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array([123]));
      },
      cancel() {
        cancelled++;
      },
    });
    let signal: AbortSignal | undefined;
    let removed: ReturnType<typeof spyOn> | undefined;
    const result = await getProjectGitHubSummary(
      project,
      async (_, init) => {
        signal = init?.signal ?? undefined;
        if (signal) removed = spyOn(signal, "removeEventListener");
        return new Response(stream);
      },
      performance.now() + 40,
    );
    expect(result.status).toBe("timeout");
    await Bun.sleep(0);
    expect(signal?.aborted).toBe(true);
    expect(removed).toHaveBeenCalled();
    removed?.mockRestore();
    expect(cancelled).toBe(1);
    expect(stream.locked).toBe(false);
  });

  test("decodes split UTF-8 after EOF and rejects incomplete JSON or invalid UTF-8", async () => {
    const data = new TextEncoder().encode('{"中文":5}');
    const f = fixture();
    f.responses[url + "/languages"] = new Response(
      new ReadableStream({
        start(c) {
          c.enqueue(data.slice(0, 3));
          c.enqueue(data.slice(3));
          c.close();
        },
      }),
    );
    expect((await details(project, f.fetcher))?.languages).toEqual({ 中文: 5 });
    for (const body of [data.slice(0, -1), Uint8Array.of(34, 255, 34)]) {
      const response = new Response(body);
      expect(
        (await getProjectGitHubSummary(project, async () => response)).status,
      ).toBe("malformed");
      expect(response.body?.locked).toBe(false);
    }
  });

  test.each([
    ["releases", "release", 2048],
    ["languages", "languages", 128],
    ["contributors", "contributors", 512],
    ["readme", "readme", 1024],
  ] as const)(
    "bounds %s independently without caching a rejected body",
    async (endpoint, key, kib) => {
      const baseline = await details(project, fixture().fetcher);
      if (!baseline) throw new Error("Missing fixture");
      const f = fixture();
      const field = url + "/" + endpoint;
      const data = f.responses[field];
      testCache.entries = new Map();
      try {
        f.responses[field] = new Response(padded(data, kib * 1024 + 1));
        expect(await details(project, f.fetcher)).toEqual({
          ...baseline,
          [key]: null,
        });
        expect(testCache.entries.size).toBe(3);
        f.calls.length = 0;
        f.responses[field] = new Response(padded(data, kib * 1024));
        expect(await details(project, f.fetcher)).toEqual(baseline);
        expect(f.calls).toEqual([url, field]);
        expect(testCache.entries.size).toBe(4);
        expect(JSON.stringify([...testCache.entries.values()])).not.toContain(
          hidden,
        );
      } finally {
        testCache.entries = undefined;
      }
    },
  );

  test("rejects over-limit collections before looking at even the first item", async () => {
    let reads = 0;
    function tracked<T extends object>(value: T, key: string) {
      Object.defineProperty(value, key, {
        enumerable: true,
        get() {
          reads++;
          return null;
        },
      });
      return value;
    }
    const original = JSON.parse;
    const parse = spyOn(JSON, "parse").mockImplementation((text) => {
      const data = original(text);
      if (data?.topics) data.topics = tracked(new Array(21).fill(null), "0");
      if (Array.isArray(data)) return tracked(new Array(31).fill(null), "0");
      if (data?.Rust)
        return tracked(
          Object.fromEntries(
            Array.from({ length: 129 }, (_, i) => [String(i), -1]),
          ),
          "0",
        );
      return data;
    });
    try {
      const data = await details(project, fixture().fetcher);
      expect(data).toMatchObject({
        stars: 0,
        topics: [],
        release: null,
        contributors: null,
        languages: null,
        readme,
      });
      expect(reads).toBe(0);
    } finally {
      parse.mockRestore();
    }
  });

  test("accepts the full first page, maximum topics and language records", async () => {
    const topics = Array(20).fill("x".repeat(50));
    const f = fixture({ ...metadata, topics }, [
      ...Array(29).fill(null),
      published,
    ]);
    const languages = Object.fromEntries(
      Array.from({ length: 128 }, (_, i) => [String(i).padStart(64, "x"), 10]),
    );
    f.responses[url + "/contributors"] = Array(30).fill(user);
    f.responses[url + "/languages"] = languages;
    const data = await details(project, f.fetcher);
    expect(data?.topics).toEqual(topics);
    expect(data?.contributors).toHaveLength(30);
    expect(data?.release?.name).toBe(published.name);
    expect(data?.languages).toEqual(languages);
  });

  test("oversized display fields cannot produce partial counts, percentages or a later release", async () => {
    const long = "x".repeat(4097);
    const f = fixture(
      { ...metadata, topics: [long], homepage: "https://example.org/" + long },
      [{ ...published, name: long }, published],
    );
    f.responses[url + "/contributors"] = [user, { ...user, login: long }];
    f.responses[url + "/languages"] = { Rust: 10, ["a".repeat(65)]: 5 };
    expect(await details(project, f.fetcher)).toMatchObject({
      topics: [],
      homepage: null,
      contributors: null,
      languages: null,
      release: null,
      stars: 0,
      readme,
    });
  });
});
