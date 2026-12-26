// Resolve at build time so prerendered pages and dynamic layouts agree.
export function sampleMode(env) {
  if (env.VERCEL_ENV === "preview") return "sample";
  if (env.VERCEL || env.VERCEL_ENV) return "off";
  return ["sample", "empty", "single"].includes(env.PHOTOS_FIXTURES)
    ? env.PHOTOS_FIXTURES
    : "off";
}
