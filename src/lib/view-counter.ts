import "server-only";
import { getAllPostsMeta, type PostMeta } from "@/lib/posts";

type Inventory = () => Pick<PostMeta, "slug" | "draft">[];
type Store = {
  get(key: string): Promise<unknown>;
  eval(script: string, keys: string[], args: number[]): Promise<unknown>;
};

export function publishedSlugs(posts: Inventory) {
  return new Set(
    posts()
      .filter((post) => !post.draft)
      .map((post) => post.slug),
  );
}

// No request value reaches a filesystem API. Only production has immutable content.
let published: Set<string> | undefined;
function isPublished(slug: string) {
  if (process.env.NODE_ENV !== "production") {
    return publishedSlugs(getAllPostsMeta).has(slug);
  }
  published ??= publishedSlugs(getAllPostsMeta);
  return published.has(slug);
}

// Validate before spending any budget. Script errors do not roll back.
// Return [1, count], [0, retry delay in ms] or [-1, 0] for invalid state.
const increment = `
local budgets = {
  { key = KEYS[2], limit = 60, window = 60000 },
  { key = KEYS[3], limit = 20, window = 60000 },
  { key = KEYS[4], limit = 5,  window = 10000 }
}
local retry = 0
for _, budget in ipairs(budgets) do
  local raw = redis.call("GET", budget.key)
  if raw then
    local ttl = redis.call("PTTL", budget.key)
    if not string.match(raw, "^[1-9]%d*$") or tonumber(raw) > budget.limit
       or ttl < 0 or ttl > budget.window then
      return {-1, 0}
    end
    budget.active = true
    if tonumber(raw) == budget.limit then retry = math.max(retry, ttl, 1) end
  end
end
if retry > 0 then return {0, retry} end

local count = redis.call("GET", KEYS[1])
if count and count ~= "0" and (not string.match(count, "^[1-9]%d*$")
   or tonumber(count) >= 9007199254740991) then
  return {-1, 0}
end
for _, budget in ipairs(budgets) do
  if budget.active then
    redis.call("INCR", budget.key)
  else
    redis.call("SET", budget.key, 1, "PX", budget.window)
  end
end
return {1, redis.call("INCR", KEYS[1])}
`;

function reply(
  status: number,
  data: { views: number } | { error: string },
  waitMs?: number,
) {
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  if (waitMs) headers.set("Retry-After", String(Math.ceil(waitMs / 1000)));
  return Response.json(data, { status, headers });
}

function limited(ms: number) {
  return reply(429, { error: "rate_limited" }, ms);
}

function invalid() {
  return reply(502, { error: "invalid_response" });
}

async function read(store: Store, key: string) {
  const raw = await store.get(key);
  if (raw === null) return reply(200, { views: 0 });
  // GET of a Redis string is raw decimal text with SDK decoding disabled.
  if (typeof raw !== "string" || !/^(0|[1-9]\d{0,15})$/.test(raw))
    return invalid();
  const views = Number(raw);
  return Number.isSafeInteger(views) ? reply(200, { views }) : invalid();
}

async function write(store: Store, key: string) {
  const result = await store.eval(
    increment,
    [
      key,
      "view-limit:global",
      `view-limit:minute:${key}`,
      `view-limit:burst:${key}`,
    ],
    [],
  );
  if (!Array.isArray(result) || result.length !== 2) return invalid();
  const [status, value] = result;
  if (!Number.isSafeInteger(value) || value < 1) return invalid();
  if (status === 0 && value <= 60_000) return limited(value);
  return status === 1 ? reply(200, { views: value }) : invalid();
}

// Cheap per-instance shedding also bounds refused EVAL traffic on a warm
// function. Only the Redis script enforces a shared mutation budget.
function requestBudget(limit: number) {
  let reset = 0;
  let used = 0;
  return (now: number) => {
    if (now >= reset) {
      reset = now + 10_000;
      used = 0;
    }
    return ++used > limit ? reset - now : 0;
  };
}

export function createViewHandler(
  connect: () => Store | null,
  allowed = isPublished,
  now = Date.now,
) {
  const reads = requestBudget(60);
  const writes = requestBudget(30);
  return async (request: Request, slug: string) => {
    try {
      if (
        slug.length > 96 ||
        !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
        !allowed(slug)
      ) {
        return reply(404, { error: "not_found" });
      }
      const post = request.method === "POST";
      if (post) {
        const origin = request.headers.get("origin");
        const site = request.headers.get("sec-fetch-site");
        // NextRequest normalizes loopback hosts and may use an internal
        // hostname. Compare the browser-facing Host, never use it as identity.
        const url = new URL(request.url);
        const host = request.headers.get("host") ?? url.host;
        if (
          (origin !== null && origin !== url.protocol + "//" + host) ||
          (site !== null && site !== "same-origin")
        ) {
          return reply(403, { error: "forbidden" });
        }
      }
      const store = connect();
      if (!store) return reply(503, { error: "disabled" });
      const wait = (post ? writes : reads)(now());
      if (wait) return limited(wait);
      const key = `views:${slug}`;
      return await (post ? write(store, key) : read(store, key));
    } catch (error) {
      if (error instanceof Error) {
        if (error.name === "TimeoutError" || error.name === "AbortError") {
          return reply(504, { error: "timeout" });
        }
        if (error.name === "UpstashJSONParseError") return invalid();
      }
      return reply(503, { error: "unavailable" });
    }
  };
}
