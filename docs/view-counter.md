# Blog view counter

`GET` and `POST /api/views/[slug]` accept an exact published MDX filename stem.
Use 1–96 lowercase ASCII letters or digits, with single hyphens between runs.
The route names `category`, `tag`, `series` and `og` are reserved. Drafts
are ineligible in every environment. Run `bun test` to check the inventory.

## Article sources and publication

Keep reviewed articles in `src/contents/posts/<slug>.mdx`. Use ordinary files
and YAML between lines of three hyphens. Quote dates as `"YYYY-MM-DD"` or
ISO timestamps with a timezone. Supply a title, description and category.
Tags default to an empty list. Use the boolean `draft: true` until publication.
The optional fields are `updated`, `series` and `cover` (a local raster image
path subject to the site's image policy). MDX is trusted repository code.
Do not pass user input or remote Markdown to the Blog compiler.

Both `bun run build` and Vercel's direct `next build` evaluate the production
phase of `next.config.mjs`. The compiler embeds a sorted JSON array of published
slugs via `defineServer`. Prerendering checks that the inventory still matches.
No generated source file or second registry needs updating. Rebuild after
any content change. Pages, discovery and article OG are prerendered. Their
runtime traces exclude the article directory. The production counter uses
only the compiled set and fails closed before Redis on invalid manifests.

Development reads the live inventory, including drafts for local authoring.
The counter always excludes drafts. Next dev refreshes its static path cache
in the background. After adding or renaming a file, reload a new URL if its
first request returns 404.

## Responses

All handler responses use `Cache-Control: private, no-store`. No response includes
backend diagnostics. Only valid counts are displayed.

| HTTP | JSON | Meaning |
| --- | --- | --- |
| 200 | `{"views":0}` or another nonnegative safe integer | GET reads the historical `views:{slug}` value. Only a missing key defaults to zero. POST returns the new count. |
| 404 | `{"error":"not_found"}` | Malformed, absent or unpublished article. No Redis access. |
| 403 | `{"error":"forbidden"}` | A supplied Origin or Sec-Fetch-Site contradicts a same-origin POST. |
| 429 | `{"error":"rate_limited"}` | No increment. Retry-After rounds the remaining window up to seconds. |
| 502 | `{"error":"invalid_response"}` | Invalid count, limiter state, script result or unparseable upstream JSON. |
| 503 | `{"error":"disabled"}` | Redis URL or token absent. |
| 503 | `{"error":"unavailable"}` | Inventory, connection or command failure. |
| 504 | `{"error":"timeout"}` | Backend deadline (2 seconds). A timed-out write can still have completed. |

## Budgets and cost

These are conservative starting limits for a small site. No historical traffic
assumptions were used. They permit a handful of simultaneous readers while
limiting sustained inflation and leaving room for other posts.

- Each warm handler allows 60 reads and 30 write attempts per 10 seconds,
  separately, across articles. This cheap gate reduces repeated backend calls.
  It resets on cold starts and scales with the number of instances. GET costs
  one Redis GET when admitted and creates no keys. There is no count cache.
- Each admitted POST makes one [EVAL](https://upstash.com/docs/redis/sdks/ts/commands/scripts/eval).
  All instances sharing that Redis database share 60 successful increments per
  minute globally, 20 per minute per article and 5 per 10 seconds per article.
  Each fixed window begins on first use. A boundary can allow adjacent bursts.
  A denial reports the longest remaining exhausted window observed by that gate.
- For N active published articles there are at most N current counter keys and
  2N + 1 limiter keys, independent of requests, IPs or time buckets. Counters
  retain their names and have no new expiry. Temporary keys use SET with PX
  on creation and subsequent INCR preserves expiry. Retired articles may leave
  historical keys and up to one minute of temporary state. No cleanup runs.
- Each script reads three budgets and up to three TTLs. An accepted write
  additionally reads the count, updates three budgets and increments the count
  last. Failed checks cannot fall back to an unconditional increment.
  [Script execution](https://upstash.com/kb/redis-watch-vs-lua) prevents
  interleaving. A runtime error after a partial budget update may consume
  capacity until expiry. There is no rollback. The installed SDK's
  [retry configuration](https://upstash.com/docs/redis/sdks/ts/retries) uses
  zero retries explicitly. A boolean false still gave two attempts in 1.38.0.
- Even denied requests can cost function invocations, bandwidth and Redis work.
  A single round trip still has script payload and execution costs. Actual
  billing depends on the [plan and replication](https://upstash.com/pricing/redis).
  These limits cannot ensure zero abuse or cap infrastructure charges. Shared
  capacity can be exhausted by one actor, temporarily suppressing honest views.
  Browser origin checks are defense in depth. Direct callers can omit or forge
  headers. No client identity or IP is collected for limiting.

## Browser and verification

The first attempt reserves the existing sessionStorage marker before sending.
A rejected, ambiguous or lost POST can undercount. Later mounts read only.
Storage errors also select GET. Concurrent effects share a pending request per
slug. Unmounted consumers ignore the result and navigation resets the displayed
count. A five-second client deadline or invalid response hides the counter.
This is a best-effort session count with no unique-visitor or exactly-once guarantee.

Run `bun test` with Redis 7 `redis-server` and `redis-cli` on PATH for the
isolated integration case. It starts its own nonpersistent process on a private
Unix socket with TCP disabled. The case skips when those binaries or Unix
sockets are unavailable. Local tests do not establish provider configuration,
ACLs, latency, replication or production behavior. No live database is required.
For protected Preview checks, block all application API requests before dispatch,
including automatic article POSTs. Keep [cache behavior](https://vercel.com/docs/caching/cache-control-headers)
and deployment protection unchanged outside this endpoint.
