import "server-only";

import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";

export type GitHubFetch = (
  input: string,
  init?: RequestInit,
) => Promise<Response>;

type Section =
  | "summary"
  | "detail"
  | "releases"
  | "languages"
  | "contributors"
  | "readme";
type Limit = "primary-limit" | "secondary-limit";
type Failure =
  | Limit
  | "authorization"
  | "restricted"
  | "timeout"
  | "oversized"
  | "network"
  | "upstream"
  | "malformed"
  | "unavailable";
export type Result<T> =
  | { status: "ok"; data: T }
  | { status: Failure; data: null };

const bodyBytes = {
  summary: 256 * 1024,
  detail: 256 * 1024,
  releases: 2 * 1024 * 1024,
  languages: 128 * 1024,
  contributors: 512 * 1024,
  readme: 1024 * 1024,
} satisfies Record<Section, number>;

const requestMs = 2500;
const minute = 60_000;
const lastWarning = new Map<Failure, number>();

// One anonymous bucket and a small bounded set for server token rotation.
type Cooldown = { status: Limit; until: number };
type Scope = { pending: number; cooldown?: Cooldown };
const anonymous: Scope = { pending: 0 };
const authenticated = new Map<string, Scope>();

function scopeFor(token?: string): Scope | undefined {
  if (!token) return anonymous;
  const key = createHash("sha256").update(token).digest("hex");
  const existing = authenticated.get(key);
  if (existing) return existing;
  // Never evict an in-flight request or an unexpired provider deadline.
  for (const [id, scope] of authenticated) {
    if (!scope.pending && (scope.cooldown?.until ?? 0) <= Date.now())
      authenticated.delete(id);
  }
  if (authenticated.size >= 8) return;
  const scope = { pending: 0 };
  authenticated.set(key, scope);
  return scope;
}

function pause(scope: Scope, next: Cooldown) {
  if ((scope.cooldown?.until ?? 0) < next.until) scope.cooldown = next;
}

function seconds(value: string | null) {
  if (!value || !/^\d+$/.test(value)) return;
  const n = Number(value);
  if (Number.isSafeInteger(n * 1000 + Date.now())) return n;
}

function retryAfter(value: string | null, now: number) {
  const delay = seconds(value);
  if (delay !== undefined) return delay > 0 ? now + delay * 1000 : 0;
  // Accept an HTTP date only if the entire field round-trips.
  const date = value ? Date.parse(value) : NaN;
  return date > now && new Date(date).toUTCString() === value ? date : 0;
}

// Count decoded bytes, including on compressed responses. A possibly encoded
// Content-Length is only an allocation hint. Decode once, after EOF.
async function readJson(
  response: Response,
  signal: AbortSignal,
  limit: number,
): Promise<Result<unknown>> {
  const reader = response.body?.getReader();
  if (!reader) return { status: "malformed", data: null };
  const cancel = () => {
    void reader.cancel().catch(() => {});
  };
  signal.addEventListener("abort", cancel, { once: true });
  let complete = false;
  try {
    const hint = Number(response.headers.get("content-length"));
    let bytes = new Uint8Array(
      Math.min(limit, hint > 0 ? Math.min(hint, 65536) : 4096),
    );
    let size = 0;
    let emptyChunks = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (signal.aborted) return { status: "timeout", data: null };
      if (done) break;
      // An immediately resolving stream of empty chunks can starve timers.
      if (!value.byteLength) {
        if (++emptyChunks > 16) return { status: "malformed", data: null };
        continue;
      }
      emptyChunks = 0;
      if (size + value.byteLength > limit)
        return { status: "oversized", data: null };
      if (size + value.byteLength > bytes.length) {
        const capacity = Math.max(size + value.byteLength, bytes.length * 2);
        const next = new Uint8Array(Math.min(limit, capacity));
        next.set(bytes);
        bytes = next;
      }
      bytes.set(value, size);
      size += value.byteLength;
    }
    complete = true;
    try {
      const body = new TextDecoder("utf-8", { fatal: true }).decode(
        bytes.subarray(0, size),
      );
      return { status: "ok", data: JSON.parse(body) };
    } catch {
      return { status: "malformed", data: null };
    }
  } finally {
    signal.removeEventListener("abort", cancel);
    if (!complete && !signal.aborted) cancel();
    reader.releaseLock();
  }
}

// A plain 403 is not evidence of throttling.
async function messageLimit(
  response: Response,
  signal: AbortSignal,
): Promise<Limit | undefined> {
  try {
    const { data } = await readJson(response, signal, 4096);
    if (!data || typeof data !== "object" || !("message" in data)) return;
    const { message } = data;
    if (typeof message !== "string") return;
    if (/\bsecondary rate limit\b/i.test(message)) return "secondary-limit";
    if (/\bAPI rate limit exceeded\b/i.test(message)) return "primary-limit";
  } catch {
    // No usable message. Classify by status and headers alone.
  }
}

async function readResponse(
  response: Response,
  section: Section,
  scope: Scope,
  signal: AbortSignal,
): Promise<Result<unknown>> {
  const { status, headers } = response;
  const now = Date.now();
  const remaining = seconds(headers.get("x-ratelimit-remaining"));
  const reset = (seconds(headers.get("x-ratelimit-reset")) ?? 0) * 1000;
  if (status === 403 || status === 429) {
    const retry = retryAfter(headers.get("retry-after"), now);
    const limit =
      remaining === 0
        ? "primary-limit"
        : retry || status === 429
          ? "secondary-limit"
          : await messageLimit(response, signal);
    if (limit && !signal.aborted) {
      // A reset for a known nonempty primary bucket isn't a secondary deadline.
      const primaryReset =
        remaining === 0 || limit === "primary-limit" ? reset : 0;
      const until = Math.max(retry, primaryReset);
      pause(scope, {
        status: limit,
        until: Math.max(
          until > now ? until : now + minute,
          remaining === undefined ? reset : 0,
        ),
      });
    }
    if (!response.bodyUsed) void response.body?.cancel().catch(() => {});
    return { status: limit ?? "authorization", data: null };
  }
  if (!response.ok) {
    void response.body?.cancel().catch(() => {});
    if (status === 401) return { status: "authorization", data: null };
    if (status === 404) return { status: "restricted", data: null };
    return { status: status >= 500 ? "upstream" : "unavailable", data: null };
  }
  if (remaining === 0 && reset > now)
    pause(scope, { status: "primary-limit", until: reset });
  return readJson(response, signal, bodyBytes[section]);
}

// Next's fetch cache can clone and buffer the original stream even when the
// consumer stops reading. Cache only the bounded projection. Reject failures
// so a failed refresh cannot overwrite the last successful value.
class ReadFailure extends Error {
  constructor(readonly status: Failure) {
    super(status);
  }
}

export async function request<T>(
  fetcher: GitHubFetch,
  repo: string,
  section: Section,
  deadline: number,
  project: (value: unknown) => Result<T>,
): Promise<Result<T>> {
  const started = performance.now();
  const metadata = section === "summary" || section === "detail";
  const token = metadata ? process.env.GITHUB_TOKEN : undefined;
  const scope = scopeFor(token);
  if (!scope) return { status: "unavailable", data: null };
  const { cooldown } = scope;
  if (cooldown && cooldown.until > Date.now())
    return { status: cooldown.status, data: null };
  scope.cooldown = undefined;
  const end = Math.min(deadline, started + requestMs);
  const remaining = end - performance.now();
  if (remaining <= 0) return { status: "timeout", data: null };

  const controller = new AbortController();
  const { signal } = controller;
  const load = async (): Promise<Result<T>> => {
    if (signal.aborted || performance.now() >= end)
      return { status: "timeout", data: null };
    if (scope.cooldown && scope.cooldown.until > Date.now())
      return { status: scope.cooldown.status, data: null };
    const url = `https://api.github.com/repos/${repo}${metadata ? "" : "/" + section}`;
    const response = await fetcher(url, {
      headers: {
        Accept: "application/vnd.github+json",
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      signal,
      redirect: "error",
      cache: "no-store",
    });
    if (signal.aborted) {
      void response.body?.cancel().catch(() => {});
      return { status: "timeout", data: null };
    }
    const raw = await readResponse(response, section, scope, signal);
    return raw.status === "ok" ? project(raw.data) : raw;
  };

  // A stale hit may settle the caller before the refresh finishes. Keep the
  // same absolute deadline alive for that read, including its body.
  scope.pending++;
  const result = await new Promise<Result<T>>((resolve) => {
    let reading = false;
    let settled = false;
    let summaryFailure: ReadFailure | undefined;
    const expire = () => {
      resolve({ status: "timeout", data: null });
      controller.abort();
    };
    const timer = setTimeout(expire, Math.ceil(remaining));
    const read = async () => {
      reading = true;
      try {
        const value = await load();
        if (signal.aborted || performance.now() >= end)
          throw new ReadFailure("timeout");
        if (value.status !== "ok") throw new ReadFailure(value.status);
        return value;
      } catch (error) {
        // Next may log a stale revalidation error. Never pass through upstream errors.
        const failure =
          error instanceof ReadFailure ? error : new ReadFailure("network");
        if (section === "summary") summaryFailure = failure;
        throw failure;
      } finally {
        reading = false;
        if (settled) clearTimeout(timer);
      }
    };
    const run = async () => {
      if (section === "detail") return read();
      const key = createHash("sha256")
        .update(JSON.stringify(["github-v1", repo, section, token]))
        .digest("hex");
      const value = await unstable_cache(read, [key], {
        revalidate: section === "contributors" ? 3600 : 300,
      })();
      // During ISR Next awaits a stale refresh, but returns the previous
      // success on rejection. A failed public check must win over that value.
      if (summaryFailure) throw summaryFailure;
      return value;
    };
    const finish = (value: Result<T>) => {
      settled = true;
      if (signal.aborted) return;
      if (!reading) clearTimeout(timer);
      if (performance.now() >= end) expire();
      else resolve(value);
    };
    run().then(finish, (error) =>
      finish({
        status: error instanceof ReadFailure ? error.status : "network",
        data: null,
      }),
    );
  });
  scope.pending--;
  if (
    result.status !== "ok" &&
    Date.now() - (lastWarning.get(result.status) ?? 0) >= minute
  ) {
    lastWarning.set(result.status, Date.now());
    console.warn("github.request", {
      section,
      status: result.status,
      elapsedMs: Math.round(performance.now() - started),
    });
  }
  return result;
}
