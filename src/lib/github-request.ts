import "server-only";

import { createHash } from "node:crypto";

export type GitHubFetch = (
  input: string,
  init?: RequestInit & { next?: { revalidate: number } },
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
  | "network"
  | "upstream"
  | "malformed"
  | "unavailable";
export type Result<T> =
  | { status: "ok"; data: T }
  | { status: Failure; data: null };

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

// A plain 403 is not evidence of throttling. Inspect only a small JSON
// message, never propagate the text or read an unlimited error stream.
async function messageLimit(
  response: Response,
  signal: AbortSignal,
): Promise<Limit | undefined> {
  const reader = response.body?.getReader();
  if (!reader) return;
  const cancel = () => {
    void reader.cancel().catch(() => {});
  };
  signal.addEventListener("abort", cancel, { once: true });
  const buffer = new Uint8Array(4096);
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value.length || size + value.length > buffer.length) return;
      buffer.set(value, size);
      size += value.length;
    }
    const message = JSON.parse(
      new TextDecoder().decode(buffer.subarray(0, size)),
    )?.message;
    if (typeof message !== "string") return;
    if (/\bsecondary rate limit\b/i.test(message)) return "secondary-limit";
    if (/\bAPI rate limit exceeded\b/i.test(message)) return "primary-limit";
  } catch {
    // No usable message. Classify by status and headers alone.
  } finally {
    signal.removeEventListener("abort", cancel);
    cancel();
  }
}

async function readResponse(
  response: Response,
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
  const body = await response.text();
  try {
    return { status: "ok", data: JSON.parse(body) };
  } catch {
    return { status: "malformed", data: null };
  }
}

export async function request(
  fetcher: GitHubFetch,
  repo: string,
  section: Section,
  deadline: number,
): Promise<Result<unknown>> {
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
  const run = async (): Promise<Result<unknown>> => {
    const url = `https://api.github.com/repos/${repo}${metadata ? "" : "/" + section}`;
    const response = await fetcher(url, {
      headers: {
        Accept: "application/vnd.github+json",
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      signal,
      redirect: "error",
      ...(section === "detail"
        ? { cache: "no-store" }
        : { next: { revalidate: section === "contributors" ? 3600 : 300 } }),
    });
    if (signal.aborted) {
      void response.body?.cancel().catch(() => {});
      return { status: "timeout", data: null };
    }
    return readResponse(response, scope, signal);
  };

  // One timer covers headers and body, even if a cache or transport ignores
  // abort. Late settlement cannot replace a result or reject the render.
  scope.pending++;
  const result = await new Promise<Result<unknown>>((resolve) => {
    const expire = () => {
      resolve({ status: "timeout", data: null });
      controller.abort();
    };
    const timer = setTimeout(expire, Math.ceil(remaining));
    const finish = (value: Result<unknown>) => {
      if (signal.aborted) return;
      clearTimeout(timer);
      if (performance.now() >= end) expire();
      else resolve(value);
    };
    run().then(finish, () => finish({ status: "network", data: null }));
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
