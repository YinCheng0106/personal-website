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

A detail render checks visibility again before starting four parallel reads.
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

## Revalidation and verification

- Homepage metadata and the prerendered home route use 300-second revalidation.
  This is a freshness interval. Previously public counts can remain visible
  while the next request triggers regeneration or if regeneration fails.
- Each server detail render fetches repository visibility with no-store. A
  private, unauthorized, malformed or unavailable response suppresses all
  upstream data even when detail entries are warm. Anonymous languages, releases
  and README retain 300 seconds. Contributors retain 3,600 seconds. Previously
  public content may persist within these intervals, during stale revalidation,
  or if a repository becomes public again before those entries expire.
- Next.js caches, Vercel edge delivery and the browser router cache have separate
  lifetimes. The application cannot revoke previously delivered pages or bytes.
  No global retry, rate-limit or infrastructure changes are included.

Run `bun test` for synthetic fixtures and publication rules. After
`bun run build`, run `bun scripts/check-github-artifacts.ts` to check the home
HTML, embedded Flight data, standalone RSC and browser JavaScript chunks.
Keep authenticated API responses and private data out of fixtures and logs.

See [Next.js data security](https://nextjs.org/docs/app/guides/data-security),
[Next.js ISR](https://nextjs.org/docs/app/guides/incremental-static-regeneration)
and [GitHub release visibility](https://docs.github.com/en/rest/releases/releases#list-releases).
