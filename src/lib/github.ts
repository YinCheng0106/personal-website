import "server-only";

import { z } from "zod";
import { parseGitHubReadme } from "@/lib/github-readme";
import { request, type GitHubFetch, type Result } from "@/lib/github-request";
import type { GitHubSummary } from "@/lib/github-types";
import type { ProjectV2 } from "@/lib/project-v2";
import { getPrimaryRepository } from "@/lib/projects";

const homeMs = 3000;
const detailMs = 5000;

// Two workers per render. No process-wide queue or timers for waiting items.
async function inPairs<T, U>(
  items: readonly T[],
  read: (item: T) => Promise<U>,
) {
  const results: U[] = [];
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const index = next++;
      results[index] = await read(items[index]);
    }
  }
  await Promise.all([worker(), worker()]);
  return results;
}

const count = z.int().nonnegative().optional().catch(undefined);
// Pipe through the raw length check before trimming, matching or parsing URLs.
const text = (max: number) =>
  z.string().max(max).pipe(z.string().trim().min(1));
const urlText = z.string().max(4096);
const pageSize = 30;
const visibility = z.object({
  visibility: z.enum(["public", "private", "internal"]),
  private: z.boolean(),
});
const summary = z.object({
  stargazers_count: count,
  forks_count: count,
});
const repository = summary.extend({
  // GitHub REST watchers_count duplicates stars. Only subscribers watch the repo.
  subscribers_count: count,
  topics: z.array(text(50)).max(20).catch([]),
  license: z
    .object({
      key: z
        .string()
        .max(128)
        .pipe(z.string().regex(/^[a-z0-9.-]+$/)),
      spdx_id: text(128),
    })
    .nullable()
    .catch(null),
  homepage: urlText
    .pipe(z.httpUrl())
    .refine((value) => {
      if (!URL.canParse(value)) return false;
      const url = new URL(value);
      return !url.username && !url.password;
    })
    .nullable()
    .catch(null),
});

const release = z.object({
  draft: z.literal(false),
  prerelease: z.boolean(),
  published_at: z.string().max(64).pipe(z.iso.datetime()),
  tag_name: text(256),
  name: z.string().max(512).nullable(),
  html_url: urlText,
});

const contributorAvatar = urlText
  .pipe(
    z
      .string()
      .regex(/^https:\/\/avatars\.githubusercontent\.com\/(?:u|in)\/\d+\?v=4$/),
  )
  .nullable()
  .catch(null);

const contributor = z.object({
  id: z.int().positive(),
  login: text(128),
  type: text(64),
  html_url: urlText.pipe(
    z.string().regex(/^https:\/\/github\.com\/(?:apps\/)?[\w.-]+$/),
  ),
  avatar_url: contributorAvatar,
});
const languageBytes = z.record(text(64), z.int().positive());

function languages(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  // Check keys first. Do not materialize entries or validate any byte counts
  // until we know the entire breakdown fits.
  let count = 0;
  for (const key in value) {
    if (Object.hasOwn(value, key) && (++count > 128 || key.length > 64))
      return null;
  }
  if (!count) return null;
  const parsed = languageBytes.safeParse(value);
  return parsed.success && Object.keys(parsed.data).length === count
    ? parsed.data
    : null;
}

async function publicRepository<T>(
  project: ProjectV2,
  section: "summary" | "detail",
  schema: z.ZodType<T>,
  fetcher: GitHubFetch,
  deadline: number,
): Promise<Result<{ repo: string; metadata: T }>> {
  if (
    project.publicationStatus !== "published" &&
    !(section === "detail" && project.publicationStatus === "unlisted")
  ) {
    return { status: "restricted", data: null };
  }
  const repo = getPrimaryRepository(project)?.repository;
  if (!repo) return { status: "unavailable", data: null };
  return request<{ repo: string; metadata: T }>(
    fetcher,
    repo,
    section,
    deadline,
    (value) => {
      const access = visibility.safeParse(value);
      if (!access.success) return { status: "malformed", data: null };
      if (access.data.visibility !== "public" || access.data.private)
        return { status: "restricted", data: null };
      const metadata = schema.safeParse(value);
      if (!metadata.success) return { status: "malformed", data: null };
      return { status: "ok", data: { repo, metadata: metadata.data } };
    },
  );
}

function counts(data: z.infer<typeof summary>): GitHubSummary {
  return {
    ...(data.stargazers_count !== undefined && {
      stars: data.stargazers_count,
    }),
    ...(data.forks_count !== undefined && { forks: data.forks_count }),
  };
}

export function getProjectGitHubSummaries(
  projects: readonly ProjectV2[],
  fetcher: GitHubFetch = fetch,
) {
  const deadline = performance.now() + homeMs;
  return inPairs(projects, (project) =>
    getProjectGitHubSummary(project, fetcher, deadline),
  );
}

export async function getProjectGitHubSummary(
  project: ProjectV2,
  fetcher: GitHubFetch = fetch,
  deadline = performance.now() + homeMs,
): Promise<Result<GitHubSummary>> {
  const result = await publicRepository(
    project,
    "summary",
    summary,
    fetcher,
    deadline,
  );
  if (result.status !== "ok") return result;
  const stats = counts(result.data.metadata);
  if (stats.stars === undefined && stats.forks === undefined) {
    return { status: "unavailable", data: null };
  }
  return { status: "ok", data: stats };
}

// Keep API order. A published prerelease is eligible and labeled in the UI.
function firstPublishedRelease(repo: string, value: unknown) {
  if (!Array.isArray(value) || value.length > pageSize) return null;
  for (const item of value) {
    const parsed = release.safeParse(item);
    if (!parsed.success) {
      if (parsed.error.issues.some((issue) => issue.code === "too_big"))
        return null;
      continue;
    }
    const { name, tag_name, html_url, published_at, prerelease } = parsed.data;
    if (Date.parse(published_at) > Date.now()) continue;
    try {
      const url = new URL(html_url);
      if (
        url.origin !== "https://github.com" ||
        url.username ||
        url.password ||
        url.search ||
        url.hash ||
        decodeURIComponent(url.pathname) !== `/${repo}/releases/tag/${tag_name}`
      )
        continue;
    } catch {
      continue;
    }
    return {
      name: name?.trim() || tag_name,
      html_url,
      published_at,
      prerelease,
    };
  }
  return null;
}

function contributors(value: unknown) {
  if (!Array.isArray(value) || value.length > pageSize) return null;
  const valid = [];
  for (const item of value) {
    const parsed = contributor.safeParse(item);
    if (parsed.success) valid.push(parsed.data);
    else if (parsed.error.issues.some((issue) => issue.code === "too_big"))
      return null;
  }
  return value.length && !valid.length ? null : valid;
}

export async function getProjectGitHubDetails(
  project: ProjectV2,
  fetcher: GitHubFetch = fetch,
) {
  // Never use cached summary data as permission to read detail sections.
  const deadline = performance.now() + detailMs;
  const result = await publicRepository(
    project,
    "detail",
    repository,
    fetcher,
    deadline,
  );
  if (result.status !== "ok") return result;
  const { repo, metadata: data } = result.data;
  const sections = {
    releases: (value: unknown) => firstPublishedRelease(repo, value),
    languages,
    contributors,
    readme: parseGitHubReadme,
  };
  type Section = keyof typeof sections;
  type Optional = { [K in Section]: ReturnType<(typeof sections)[K]> };
  const optional: Optional = {
    releases: null,
    languages: null,
    contributors: null,
    readme: null,
  };
  async function read<K extends Section>(key: K) {
    const response = await request<Optional[K]>(
      fetcher,
      repo,
      key,
      deadline,
      (value) => ({
        status: "ok",
        data: sections[key](value) as Optional[K],
      }),
    );
    optional[key] = response.data;
  }
  await inPairs(Object.keys(sections) as Section[], read);
  return {
    status: "ok" as const,
    data: {
      ...counts(data),
      watchers: data.subscribers_count,
      license: data.license,
      topics: data.topics,
      homepage: data.homepage,
      release: optional.releases,
      contributors: optional.contributors,
      languages: optional.languages,
      readme: optional.readme,
    },
  };
}
