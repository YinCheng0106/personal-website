import "server-only";

import { z } from "zod";
import {
  decodeGitHubReadme,
  isGitHubReadme,
  type GitHubReadme,
} from "@/lib/github-readme";
import type { GitHubSummary } from "@/lib/github-types";
import type { ProjectV2 } from "@/lib/project-v2";
import { getPrimaryRepository } from "@/lib/projects";

type GitHubFetch = (
  input: string,
  init?: RequestInit & { next?: { revalidate: number } },
) => Promise<Response>;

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

type Failure = "restricted" | "malformed" | "unavailable";
type Result<T> = { status: "ok"; data: T } | { status: Failure; data: null };

type Section = "releases" | "languages" | "contributors" | "readme";

async function request(
  fetcher: GitHubFetch,
  repo: string,
  section: Section | "summary" | "detail",
): Promise<Result<unknown>> {
  const metadata = section === "summary" || section === "detail";
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
  };
  // Optional sections must remain public even if visibility changes mid-request.
  if (metadata && process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  try {
    const url = `https://api.github.com/repos/${repo}${metadata ? "" : "/" + section}`;
    const response = await fetcher(url, {
      headers,
      redirect: "error",
      ...(section === "detail"
        ? { cache: "no-store" }
        : { next: { revalidate: section === "contributors" ? 3600 : 300 } }),
    });
    if (response.status === 401 || response.status === 403) {
      return { status: "restricted", data: null };
    }
    if (!response.ok) return { status: "unavailable", data: null };
    try {
      return { status: "ok", data: await response.json() };
    } catch {
      return { status: "malformed", data: null };
    }
  } catch {
    // Never log request headers, upstream bodies or transport errors.
    return { status: "unavailable", data: null };
  }
}

async function publicRepository<T>(
  project: ProjectV2,
  section: "summary" | "detail",
  schema: z.ZodType<T>,
  fetcher: GitHubFetch,
): Promise<Result<{ repo: string; metadata: T }>> {
  if (
    project.publicationStatus !== "published" &&
    !(section === "detail" && project.publicationStatus === "unlisted")
  ) {
    return { status: "restricted", data: null };
  }
  const repo = getPrimaryRepository(project)?.repository;
  if (!repo) return { status: "unavailable", data: null };
  const result = await request(fetcher, repo, section);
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

export async function getProjectGitHubSummary(
  project: ProjectV2,
  fetcher: GitHubFetch = fetch,
): Promise<Result<GitHubSummary>> {
  const result = await publicRepository(project, "summary", summary, fetcher);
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
  const result = await publicRepository(project, "detail", repository, fetcher);
  if (result.status !== "ok") return result;
  const { repo, metadata: data } = result.data;
  const [releases, languages, users, file] = await Promise.all([
    request(fetcher, repo, "releases"),
    request(fetcher, repo, "languages"),
    request(fetcher, repo, "contributors"),
    request(fetcher, repo, "readme"),
  ]);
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
