# Header navigation regression

Run against a production-mode Next.js server or the exact Vercel Preview URL.
The script uses Chromium through a separately installed Playwright, so it does
not add a browser-testing dependency to the application or change its lockfile.

```sh
bun run build
bun run start --port 3000
# In another terminal, with Playwright and Chromium installed:
PROJECT_TEST_BASE_URL=http://127.0.0.1:3000 \
HEADER_EVIDENCE_DIR=/tmp/header-navigation \
node scripts/check-header-navigation.mjs
```

If Playwright is installed outside this checkout, set `HEADER_PLAYWRIGHT_MODULE`
to the absolute path of its package directory. Keep evidence outside the repo.
Use a fresh evidence directory for each run. No header mocks, forced clicks,
request interception, or programmatic location changes replace user actions.

Keep the default matrix when Photos is closed. Set `CHECK_PHOTOS=1` for a
sample build or a site with an approved collection. This adds the gallery
route and its fourth primary destination. With Photos enabled the eight
widths (320, 360, 375, 390, 414, 768, 1280, 1440) and two themes cover 144
pointer cases and 18 additional 320px touch cases.

The test preserves all previous destinations, checks the skip link first,
then the brand, internal and social links. It requires real header SVGs,
named targets, nine unobstructed hit points, non-overlapping rectangles,
24px minimum dimensions, no page overflow, keyboard outlines, Enter, and
normal clicks and taps. The mobile header uses YC and eight adjacent
controls; narrower outer gutters keep the theme button directly accessible.
The Blog search field remains in the Blog. See [Photos](../docs/photos.md)
for the separate three-engine keyboard and theme suite.

`events.jsonl` retains console messages, page errors, requests, responses,
request failures, geometry, and navigation boundaries without suppressing logs.
`results.json` and screenshots provide the review evidence. Local 404s for the
two Vercel telemetry scripts are classified as a platform limitation; Preview
must load them successfully. Canceled RSC prefetches are recorded separately
from HTTP errors and page errors and require review of the raw navigation events.
No telemetry ingestion or physical-device acceptance is claimed.

The historical pre-header-fix build was a negative control: the brand anchor has a zero
rectangle, and the 320px Projects center hits the fixed YC heading. The geometry
assertion fails before the normal-click suite can pass.
