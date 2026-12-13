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
not full-page deadlines. A transport can ignore abort. Next.js 16.4.6 also
drops the signal for stale background fetches in `patch-fetch`. Those jobs
may overlap, outlive the render and receive failures the reader never sees.
The worker count bounds application reads per operation only.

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
  Never include upstream bodies, exceptions, request headers or credentials
  in diagnostics.

See [GitHub rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api#exceeding-the-rate-limit)
and [REST best practices](https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api).

## Revalidation and verification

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
  HTTP 200 may still fail application-level validation. Neither cache grants
  access. Edge timing and background transport completion are host-dependent.

Run `bun test` for synthetic fixtures and publication rules. After
`bun run build`, run `bun scripts/check-github-artifacts.ts` to check the home
HTML, embedded Flight data, standalone RSC and browser JavaScript chunks.
Keep authenticated API responses and private data out of fixtures and logs.

See [Next.js data security](https://nextjs.org/docs/app/guides/data-security),
[Next.js ISR](https://nextjs.org/docs/app/guides/incremental-static-regeneration)
and [GitHub release visibility](https://docs.github.com/en/rest/releases/releases#list-releases).
