# GitHub project data

ProjectV2 owns the title, required summary, links, presentation and publication
status. Only published records can appear in discovery and on the homepage.
Unlisted detail routes remain direct-only with noindex and nofollow. Draft and
private records cannot request GitHub data. The project list imports icon names
separately so its client bundle does not import the registry.

## Public boundary

The server-only reader uses only the explicitly primary repository. It requires
both public visibility and a false private flag. Redirects are rejected. Only
the repository metadata request can use the server token. All four optional
endpoints are anonymous, including releases, so a visibility change cannot grant
access through the token between the check and the requests. Anonymous API
limits may make individual sections unavailable sooner.

The homepage reads one metadata response per featured project and sends the
card only slug, title, summary, featured, language and valid stars and forks.
Zero is a valid count. Missing or malformed counts are omitted independently.
Restricted access, bad responses and outages are distinguished on the server.
Visitors retain the local content and links in all cases.

A detail render checks visibility again before starting any optional read.
It keeps the existing stars, forks and watchers fields, license key and SPDX
identifier, HTTP(S) homepage, topics, and only the displayed contributor fields
and valid language byte counts.

A contributor needs a positive integer ID, a nonempty login and type, and an
approved GitHub profile or app URL. Only HTTPS avatars on
`avatars.githubusercontent.com` with a numeric ID under `/u/` or `/in/` and
exactly `?v=4` are accepted. Missing or rejected avatars become `null`. The
page omits the image and keeps the name, link and count. Invalid identities
are excluded. An unavailable response or a nonempty list with no valid
identities has no count badge. A successful empty list shows zero.

The README remains untrusted
Markdown rendered with react-markdown, skipHtml and the existing URL transform.
Only the separate approved local Case Study registry can supply MDX.

## Resource limits

The reader counts bytes delivered by Fetch after HTTP decoding. A length header
only hints at initial buffer capacity. A missing, incorrect or compressed length
cannot authorize more bytes. Only a complete body is decoded as strict UTF-8
and parsed. Overflow cancels the reader and returns `oversized`. It does not
create a rate-limit cooldown. A separate provider exhaustion signal still applies.
An oversized detail check prevents all optional reads. An oversized optional
body drops just that section on a cold read. No page or field is truncated to fit.

| Resource | Decoded JSON limit | Largest of six public samples, bytes | Validation before display |
| --- | ---: | ---: | --- |
| Summary or detail | 256 KiB | 11,235 | 20 topics, 50 characters each |
| Releases | 2 MiB | 268,317 | First 30 records at most |
| Contributors | 512 KiB | 17,690 | First 30 records at most |
| Languages | 128 KiB | 177 | 128 keys, 64 characters each |
| README | 1 MiB | 17,139 | 384 Ki characters including wrapping, 256 KiB after Base64 |

These are compact JSON sizes from the six existing Phase 03 samples. The largest
README had 16,133 wrapped characters and 11,901 decoded bytes. The local limits
leave room for growth. The topic limits follow [GitHub topics](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/classifying-your-repository-with-topics).
Both [releases](https://docs.github.com/en/rest/releases/releases#list-releases)
and [contributors](https://docs.github.com/en/rest/repos/repos#list-repository-contributors)
use GitHub's default page size. A larger page or language record is rejected
before individual records or values are validated. GitHub does not guarantee
the remaining local size budgets.

String lengths use JavaScript UTF-16 code units. URLs are limited to 4,096,
README paths to 1,024, release names to 512, tags to 256 and timestamps to 64.
Logins and license fields allow 128, contributor types 64. Overlong identities
or inspected release fields discard that section. An invalid avatar alone
still falls back to the identity. The README reader checks wrapping before
normalization, then Base64 syntax, padding and decoded size before allocating
decoded bytes. Only strict UTF-8 Markdown and the URL context reach rendering.

[Zod 4.6.6](https://github.com/colinhacks/zod/releases/tag/v4.6.6) checks
bounded arrays before visiting elements. Both topics and the separate
repository-local Blog tag array have explicit maxima. Articles allow 32
tags and fail authoring validation on overflow. This does not limit the
cost of YAML parsing or make unbounded schemas safe.

## Release selection

Within GitHub's first response page, keep API order. Skip every record without
an explicit false draft flag, a boolean prerelease flag, a valid nonfuture UTC
publication time, a nonempty tag, a string or null name, and a matching GitHub
release URL for that repository and tag. Show the first eligible record. Use
the tag if its name is blank or null. Published prereleases have the same
ordering and display a 預發布 label. No eligible record yields the existing
empty state. Only the display name, URL, publication time and prerelease flag
leave the selector. Notes, assets, upload URLs and author data never do.

## Deadlines and concurrency

Each request gets at most 2,500 ms, including response headers and body.
The homepage shares 3,000 ms across the four featured primary repositories.
A detail render shares 5,000 ms across the fresh visibility check and four
optional sections. Two workers per operation take the next item as soon as
one finishes. They check the remaining operation time and cooldown immediately
before dispatch. Waiting consumes the same budget. No global queue, sleep,
automatic retry, authenticated optional fallback or quota probe is involved.

The homepage can use up to 500 ms after a slow first pair. A slow visibility
check leaves roughly one full request budget for details. A healthy cold
detail takes three round trips instead of two. In a controlled 100 ms fixture,
the two-worker design took about 200 ms for summaries and 300 ms for details.
It halved the initial fan-out from four and stopped the next pair on an
immediate limit. Serial reads would take roughly 400 and 500 ms respectively.
A failed section leaves independently validated results intact.

One timer per active read both settles the caller and signals abort. These
are waiting budgets, subject to event-loop scheduling and synchronous parsing,
not full-page deadlines. A transport can ignore abort. The request timer remains active for a
background read started during a stale hit. Framework work can overlap,
outlive a render or encounter failures after the caller returns. The worker
count bounds application reads per operation only.

## Rate limits and diagnostics

- A 401 or ordinary 403 indicates an authorization problem. Treat 404 as
  unavailable or restricted without inferring whether a repository exists.
  Private and internal visibility fail closed. Network failures, timeouts,
  malformed responses, upstream 5xx and other unavailability are distinct.
- On 403/429, zero remaining indicates primary exhaustion. A positive
  Retry-After or a 429 without that primary signal indicates throttling.
  For an ambiguous 403, inspect only a complete JSON message within 4 KiB
  for GitHub's primary or secondary rate-limit wording. A reset alone does
  not turn a permission error into throttling.
- Honor the later applicable Retry-After (integer seconds or canonical HTTP
  date) and primary reset (UTC epoch seconds). Ignore malformed, overflowing
  or expired deadlines. A nonempty primary bucket's reset does not delay
  secondary traffic. With unknown remaining, conservatively honor a later
  reset too. Wait at least 60 seconds for a confirmed limit with no usable
  deadline. A success reporting zero remaining with a future reset also
  pauses subsequent reads. Concurrent responses can only extend a pause.
- A local module holds one anonymous scope and up to eight token fingerprints
  (SHA-256). With no token, metadata shares the anonymous scope. If every
  authenticated slot is busy or cooling down, a new identity degrades locally.
  A cooldown skips the fetch entirely, even a potential cache hit. In-flight
  requests may finish. State disappears on cold starts and is independent
  across workers and instances. There is no distributed enforcement.
- The request layer warns at most once per failure category per minute per
  module, using only section, category and elapsed milliseconds. Skipped work,
  field-level projection losses and framework background failures are not
  tracked by these warnings. They are not counts or an outage history.
  Next can independently log a failed background refresh on every attempt,
  including a generated cache key and a sanitized failure category. Only a
  fixed failure is thrown across the cache boundary. Never include upstream
  bodies, raw exceptions, request headers or credentials in diagnostics.

See [GitHub rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api#exceeding-the-rate-limit)
and [REST best practices](https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api).

## Revalidation and verification

- Next.js 16.4.6 `patch-fetch` buffers prerendered responses, tees dynamic
  cacheable responses and can omit abort signals during stale refreshes.
  An application reader alone cannot bound those copies. Each upstream
  transport now uses `no-store` and a signal. [Next Data Cache](https://nextjs.org/docs/app/api-reference/functions/unstable_cache)
  stores only bounded projections, keyed by a versioned hash of repository,
  section and credential scope. Bump the namespace if a projection changes.
  HTTP or body read failures reject the cache callback. A complete JSON
  response can still project to an empty or unavailable section. A failed
  foreground public check takes precedence over Next's fallback to stale
  summaries during ISR. Optional refresh failures can retain a prior value.
- Homepage metadata and the prerendered home route use 300-second revalidation.
  This is a freshness interval. Previously public counts can remain visible
  while the next request triggers regeneration or if regeneration fails.
  The explicit route interval also applies when cooldown skips all fetches.
  A handled outage can successfully regenerate a local-only page, which
  remains cached until another revalidation even if GitHub recovers sooner.
- Each server detail render fetches repository visibility with no-store. A
  private, unauthorized, malformed or unavailable response suppresses all
  upstream data even when detail entries are warm. Anonymous languages, releases
  and README retain 300 seconds. Contributors retain 3,600 seconds. Previously
  public content may persist within these intervals, during stale revalidation,
  or if a repository becomes public again before those entries expire.
- Next.js caches, Vercel edge delivery and the browser router cache have separate
  lifetimes. The application cannot revoke previously delivered pages or bytes.
  A browser router hit may reuse a previously delivered payload without a
  server render. A fresh server render always requires visibility again.
  In a local production build, stale optional Data Cache entries survived a
  background 503 and the next render attempted revalidation again. A cached
  optional result never grants access. The byte limits bound application
  input only. Fetch decompression, bytes already in flight, chunk allocation,
  JSON and Markdown expansion, cache serialization and edge buffering are
  separate costs. Hosting behavior and background completion can vary.

Run `bun test` for synthetic fixtures and publication rules. After
`bun run build`, run `bun scripts/check-github-artifacts.ts` to check the home
HTML, embedded Flight data, standalone RSC and browser JavaScript chunks.
Keep authenticated API responses and private data out of fixtures and logs.

See [Next.js data security](https://nextjs.org/docs/app/guides/data-security),
[Next.js ISR](https://nextjs.org/docs/app/guides/incremental-static-regeneration)
and [GitHub release visibility](https://docs.github.com/en/rest/releases/releases#list-releases).
