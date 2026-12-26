# Photography operations

[站主發布指南（繁體中文）](photos-r2.md) covers Cloudflare R2 setup,
local review, object delivery and withdrawal.

The primary navigation opens `/photos`. A stable fragment such as
`/photos#p-<id>` belongs to one work. It has no independent canonical,
social image or sitemap entry. The gallery preserves the owner's sequence,
uses equal-height rows from 768 px and one column below that. Open adds
one history entry. Arrow keys or horizontal single-touch travel replace
it. Back returns to the grid. Closing a pasted link clears its fragment.
With scripts disabled the links open the largest approved derivative.

## Local and protected review

Use the repository's pinned Bun and existing Next build. Use a clean
environment without live service credentials. For local fixtures, set
`PHOTOS_FIXTURES=sample`, `single` or `empty` when building. Run a fresh
build per mode. The linked Vercel Preview builds the sample grid. The
production mode ignores the fixture flag, does not generate any samples,
and returns 404 for the gallery until a release digest is reviewed.

```sh
bun --no-env-file test
bun run lint
node_modules/.bin/tsc --noEmit
PHOTOS_FIXTURES=sample bun run build
# Start the local production server, then in another terminal
PROJECT_TEST_BASE_URL=http://127.0.0.1:3000 node scripts/check-photos.mjs
CHECK_PHOTOS=1 PROJECT_TEST_BASE_URL=http://127.0.0.1:3000 node scripts/check-header-navigation.mjs
```

Use an external Playwright installation with its three engines. Set
`PROJECT_PLAYWRIGHT_MODULE` and `HEADER_PLAYWRIGHT_MODULE` to its absolute
package path if needed. Set `PHOTO_EVIDENCE` to an existing private directory
and `HEADER_EVIDENCE_DIR` to a fresh directory outside Git. The Photos test
uses the existing axe-core development installation. Use the local network
guard for other regression checks. Keep analytics, view writes, Redis and
third-party requests disabled. Synthetic content never establishes consent.

## Private workflow

Use a private parent folder outside Git and public sync services. Work on
one edition at a time. The CLI never uploads, deletes or edits originals.
The examples assume shell variables pointing to explicit local paths,
including fresh sibling directories for each proof and export. Keep paths
out of shared shell history and turn off command tracing. Use
`bun --no-env-file scripts/photos.ts` for every action.

1. Run `import "$proof" "$one" "$two"` with 1–24 selected JPEG or PNG files.
   The cap is 50 MB and 80 MP per file, one opaque 8-bit SDR frame,
   minimum side 64 px, maximum aspect ratio 12:1. Prepare a separate
   reviewed working copy for unsupported inputs. Keep the original.
2. Open `proof.html` offline. Check people, addresses, reflections,
   plates, timing, rights, expiry, locations and permission for a public
   website, CDN and indexing. Keep the evidence beside the private batch.
   `batch.json` contains private paths and source hashes. Never share it.
   Reject any uncertain item with `reject "$proof" "$id"`. This records
   withdrawal within that edition and takes precedence over approval.
3. Edit each selected `<id>.json`. Write the alt text yourself. Change
   `order` to reorder, with ID as the tie-breaker. Remove any optional
   field you have not explicitly reviewed. A possible field set follows.

```json
{
  "order": 1,
  "alt": "小船駛過兩側山影",
  "caption": "清晨的渡口",
  "captureYear": 2025,
  "publicationYear": 2026,
  "location": "東部",
  "camera": "Demo",
  "lens": "35 mm",
  "exposure": "1/250 s · f/4 · ISO 100"
}
```

4. Run `prepare "$proof" "$id"` only after content review. Inspect
   `<id>.candidate` and every referenced `<sha256>.webp`. Check color,
   direction, text and crop. The command prints a receipt. After review,
   run `approve "$proof" "$id" "$receipt"` with the full digest and
   `:website+cdn+index` suffix. Never pipe preparation to approval.
   The private receipt binds exact metadata, original, variants, copyright,
   destination and scope. This is an editorial safeguard for one trusted
   owner. It is not multi-party authentication or permission to publish.
5. Run `export "$proof" "$exportDir"` and then
   `verify "$proof" "$exportDir"`. Every item must have a decision.
   An empty export fails. The tool validates a private staging directory
   before renaming it into place. Leave failed `.pending` folders private.
   Never sync the parent, staging area or review folder. Keep the printed
   manifest SHA-256 and verify the export again immediately before any
   separately authorized transfer.
   Run `inventory "$proof" "$exportDir"` to revalidate the export and print
   its kind, manifest digest, UTF-8 byte count, cache policy and exact WebP
   object list. Keep this plan outside both directories. Never upload an
   example or treat a plan as publication consent.
6. To edit text or order, repeat preparation and approval of changed
   items and use a fresh export path. For a replacement of the same work,
   run `replace "$proof" "$id" "$replacement" "$newProof"`. This preserves
   active IDs and creates a new private edition. Re-enter reviewed details
   and approve each item again. Never reassign an ID to a different work.
   Keep a separate owner withdrawal register across all editions and check
   it before any release or restore. A fresh import assigns new IDs.

## Contract and limits

Sharp 0.35.6 (Apache-2.0, already locked via Next) auto-orients each
derivative and converts to untagged sRGB. The WebP encoder uses quality
82 with long edges 480, 960, 1600 and 2400 px, skipping near-duplicates
and avoiding enlargement. Actual horizontal widths drive srcset. Each
object is limited to 2 MiB. Thumbnails avoid request-time resizing.
The inspector reads the RIFF length, requires a single lossy VP8 frame,
rejects extended metadata chunks and trailers, decodes with Sharp, checks
dimensions, byte count, profile, EXIF, IPTC, XMP and digest. No automatic
metadata extraction for display. Human review remains essential for free
text, visible content, unusual color profiles and sensitive context.

The public export contains only `manifest.json` and its WebP objects.
Version 1 uses `kind: collection`, a single literal HTTPS origin, copyright
and at most 24 photos with random IDs, reviewed fields, oriented dimensions
and a complete array of width, height, MIME type, bytes and SHA-256.
The application constructs every key as
`v1/<id>/<sha256>-<width>.webp`. External URLs and unknown fields fail.
Examples use `kind: example`, and Preview uses a separate static
`/photos/sample/` namespace. Neither is accepted for publication.
No optimizer allowlist or document CSP change is required.

The 24-photo limit is the initial publication policy. Import, private
batches and the public schema share `collectionLimit` in `src/lib/photos.ts`.
Before changing it, measure the actual manifest plus other deployment
variables ([64 KB combined on Vercel](https://vercel.com/docs/environment-variables)),
HTML, Flight payload, mobile transfer and viewer quality. Long optional
fields can exhaust that budget even below 24 photos.

## Owner provisioning and release checklist

Checked against Cloudflare documentation on 2026-12-27 (Taipei).
No account usage, storage, hostname or paid plan is assumed.

1. Confirm rights, budget and account ownership first. [Activate R2](https://developers.cloudflare.com/r2/get-started/)
   only with approval. Create one Standard bucket reserved for public
   derivatives. Keep private originals and proofs offline. Leave r2.dev
   disabled. No website storage credentials are required.
2. Confirm the DNS zone belongs to the same account. After separate approval
   connect the provisional `photos.yincheng.app` through [Custom Domains](https://developers.cloudflare.com/r2/buckets/public-buckets/).
   Check TLS, host ownership, no redirect, MIME and edge cache rules.
   Respect existing headers for browser caching on this hostname. Check
   for cached 404s after uploads and purge affected URLs if necessary.
   Start with `Cache-Control: public, max-age=300, s-maxage=3600` on WebP.
   Test actual cache behavior and avoid custom cache keys. Never grant
   read access to a staging or originals bucket.
3. Prefer the owner dashboard for the small batch. For S3-compatible
   automation use [Object Read & Write](https://developers.cloudflare.com/r2/api/tokens/)
   scoped to this bucket only, with separate read-only verification.
   Use a short lifetime where supported. No Admin token, account-wide key,
   browser credentials or CI secrets. Use the owner dashboard separately
   for DNS and cache operations.
4. On explicit release approval, verify the export and withdrawal register.
   Upload only the exact `v1/` keys, with `image/webp` and the reviewed
   cache header. Public bucket writes expose objects immediately. Verify
   every final URL with redirects disabled, and compare bytes, digest,
   dimensions and metadata again. Do not expose the review manifest.
5. In a separately authorized release set the exact public JSON string,
   including the trailing LF, as the server-only `PHOTOS_MANIFEST` build
   and runtime variable. Confirm provider size limits first. Pin the exact
   digest in `src/lib/photo-collection.ts` only after review. If the host
   changes, review the new literal and repeat approvals. Build and verify
   the actual collection, one sitemap entry, canonical, RSS, OG, navigation
   and 404s before approving Production. Never promote the sample build.
6. Replace by writing a new version key. [R2 consistency](https://developers.cloudflare.com/r2/reference/consistency/)
   does not invalidate CDN or browser caches. For withdrawal, mark the
   private register, remove the entry and all affected public objects with
   explicit approval, [purge every URL](https://developers.cloudflare.com/cache/how-to/purge-cache/purge-by-single-file/)
   and verify absence on the custom domain, alternate aliases, origin and
   old deployments. Reclose the release gate when removing the last work.
   [Deletion](https://developers.cloudflare.com/r2/objects/delete-objects/)
   cannot revoke downloaded copies. Never roll back to withdrawn material.
7. Keep the default seven-day [incomplete multipart cleanup](https://developers.cloudflare.com/r2/buckets/object-lifecycles/).
   Avoid expiration rules on live images. Scheduled expiration may lag by
   a day or longer. Plan new keys rather than concurrent overwrites
   ([one write per second per key](https://developers.cloudflare.com/r2/platform/limits/)).
   Back up originals, editions, approvals, receipts, exclusions and exports
   on two private media with an isolated additional copy. Test restoration
   offline against current withdrawals.

[Standard rates](https://developers.cloudflare.com/r2/pricing/) in USD use
10 GB-month, 1 million Class A and 10 million Class B monthly free allowances,
then $4.50 and $0.36 per million operations rounded up. Direct egress is
free. Pay-as-you-go storage changes from $0.015 to $0.0185 per GB-month
for new or renewed subscriptions starting 2027-01-01 and existing subscriptions
on 2027-03-15. Contract pricing applies until renewal. For 24 photos at
1 MB each, 96 PUTs and 1,000 visits at 22 GETs, even without cache hits the
increment can fit unused free allowances. Check actual account totals,
taxes, other services, subscription requirements and rates before activation.
