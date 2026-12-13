import "server-only";

import { z } from "zod";
import {
  decodeGitHubReadme,
  isGitHubReadme,
  type GitHubReadme,
} from "@/lib/github-readme";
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
const text = z.string().trim().min(1);
const visibility = z.object({
  visibility: z.enum(["public", "private", "internal"]),
  private: z.boolean(),
});
const summary = z.object({
  stargazers_count: count,
  forks_count: count,
});
const repository = summary.extend({
  watchers_count: count,
  topics: z.array(text).catch([]),
  license: z
    .object({
      key: z.string().regex(/^[a-z0-9.-]+$/),
      spdx_id: text,
    })
    .nullable()
    .catch(null),
  homepage: z
    .httpUrl()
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
  published_at: z.iso.datetime(),
  tag_name: text,
  name: z.string().nullable(),
  html_url: z.string(),
});

const contributorAvatar = z
  .string()
  .regex(/^https:\/\/avatars\.githubusercontent\.com\/(?:u|in)\/\d+\?v=4$/)
  .nullable()
  .catch(null);

const contributor = z.object({
  id: z.int().positive(),
  login: text,
  type: text,
  html_url: z.string().regex(/^https:\/\/github\.com\/(?:apps\/)?[\w.-]+$/),
  avatar_url: contributorAvatar,
});
const languageBytes = z.record(text, z.int().positive());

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
  const result = await request(fetcher, repo, section, deadline);
  if (result.status !== "ok") return result;
  const access = visibility.safeParse(result.data);
  if (!access.success) return { status: "malformed", data: null };
  if (access.data.visibility !== "public" || access.data.private) {
    return { status: "restricted", data: null };
  }
  const metadata = schema.safeParse(result.data);
  if (!metadata.success) return { status: "malformed", data: null };
  return { status: "ok", data: { repo, metadata: metadata.data } };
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
  if (!Array.isArray(value)) return null;
  for (const item of value) {
    const parsed = release.safeParse(item);
    if (!parsed.success) continue;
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
  if (!Array.isArray(value)) return null;
  const valid = value.flatMap((item) => {
    const parsed = contributor.safeParse(item);
    return parsed.success ? [parsed.data] : [];
  });
  return value.length && !valid.length ? null : valid;
}

function readme(value: unknown): GitHubReadme | null {
  if (!isGitHubReadme(value) || !decodeGitHubReadme(value)) return null;
  const { content, encoding, path, html_url, download_url } = value;
  return { content, encoding, path, html_url, download_url };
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
  const [releases, languages, users, file] = await inPairs(
    ["releases", "languages", "contributors", "readme"] as const,
    (section) => request(fetcher, repo, section, deadline),
  );
  const bytes = languageBytes.safeParse(languages.data);
  return {
    status: "ok" as const,
    data: {
      ...counts(data),
      watchers: data.watchers_count,
      license: data.license,
      topics: data.topics,
      homepage: data.homepage,
      release: firstPublishedRelease(repo, releases.data),
      contributors: contributors(users.data),
      languages:
        bytes.success && Object.keys(bytes.data).length ? bytes.data : null,
      readme: readme(file.data),
    },
  };
}
