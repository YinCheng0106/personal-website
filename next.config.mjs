import { PHASE_PRODUCTION_BUILD } from "next/constants.js";
import { readArticles } from "./src/lib/article-inventory.mjs";
import { articleManifest } from "./src/lib/article-manifest.mjs";

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  redirects: async () => [
    {
      source: "/projects/yinla-bot-website",
      destination: "/projects/yinla-bot",
      permanent: true,
    },
    {
      source: "/projects/yinla-bot-website/og",
      destination: "/projects/yinla-bot/og",
      permanent: true,
    },
  ],
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        {
          key: "Permissions-Policy",
          value: "camera=(), microphone=(), geolocation=()",
        },
      ],
    },
  ],
  pageExtensions: ["js", "jsx", "ts", "tsx", "md", "mdx"],
  images: {
    // GitHub's public contributors API returns user and integration avatars.
    remotePatterns: ["/u/*", "/in/*"].map((pathname) => ({
      protocol: "https",
      hostname: "avatars.githubusercontent.com",
      port: "",
      pathname,
      search: "?v=4",
    })),
    localPatterns: [
      "/me/avatar.jpg",
      "/projects/yinla-bot/logo.png",
      "/roadmap/exptech-studio.png",
      "/roadmap/pu_banner.png",
    ].map((pathname) => ({ pathname, search: "" })),
    maximumRedirects: 0,
    maximumResponseBody: 2 * 1024 * 1024,
    dangerouslyAllowLocalIP: false,
    dangerouslyAllowSVG: false,
  },
  output: "standalone",
  // Literal allowlisted content only; needed by SSR readers and gated links.
  outputFileTracingIncludes: {
    "/projects/*": [
      "./src/contents/case-studies/quotamew.mdx",
      "./src/contents/case-studies/dpip.mdx",
      "./src/contents/case-studies/personai-api.mdx",
      "./src/contents/case-studies/yinla-bot.mdx",
    ],
    "/projects/*/case-study": [
      "./src/contents/case-studies/quotamew.mdx",
      "./src/contents/case-studies/dpip.mdx",
      "./src/contents/case-studies/personai-api.mdx",
      "./src/contents/case-studies/yinla-bot.mdx",
    ],
    "/sitemap.xml": [
      "./src/contents/case-studies/quotamew.mdx",
      "./src/contents/case-studies/dpip.mdx",
      "./src/contents/case-studies/personai-api.mdx",
      "./src/contents/case-studies/yinla-bot.mdx",
    ],
  },
  // Article pages, discovery and per-article OG images are prerendered.
  // Keep raw sources (including drafts) out of the runtime artifact.
  outputFileTracingExcludes: {
    "/blog": ["./src/contents/posts/*"],
    "/blog/**": ["./src/contents/posts/*"],
    "/rss.xml": ["./src/contents/posts/*"],
    "/sitemap.xml": ["./src/contents/posts/*"],
  },
  // Load Takumi in Node so Turbopack does not trace the WASM fallback across node_modules.
  serverExternalPackages: ["@takumi-rs/core", "takumi-js"],
};

// Evaluate at build time only. The Preview branch uses the project's existing
// deployment protection. Do not promote an evaluation build to Production.
function evaluationHeaders(env) {
  const preview =
    env.VERCEL === "1" &&
    env.VERCEL_ENV === "preview" &&
    env.VERCEL_GIT_COMMIT_REF === "fix/csp-report-only";
  const local =
    !env.VERCEL && !env.VERCEL_ENV && env.CSP_REPORT_ONLY_LOCAL === "1";
  if (!preview && !local) return [];

  // Static HTML and ISR include inline Next.js Flight scripts. This allowlist
  // is for compatibility diagnostics only. README image hosts are untrusted.
  const policy = [
    "default-src 'none'",
    "base-uri 'none'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "script-src 'self' 'unsafe-inline'",
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'",
    "style-src-attr 'unsafe-inline'",
    "img-src 'self'",
    "font-src 'self'",
    "connect-src 'self' https://api.iconify.design https://api.simplesvg.com https://api.unisvg.com",
    "frame-src https://giscus.app",
    "worker-src 'none'",
    "media-src 'none'",
    "manifest-src 'none'",
  ].join("; ");

  // Match HTML navigations, including unknown paths that render the 404.
  // Exclude handlers, redirects and public files even on direct navigation.
  return [
    {
      source:
        "/((?!api(?:/|$)|_next/|_vercel/|bot$|projects/yinla-bot-website$|(?:.*/)?og$|.*\\.(?:xml|txt|ico|png|jpg|ttf)$).*)",
      has: [{ type: "header", key: "accept", value: ".*text/html.*" }],
      missing: [
        { type: "header", key: "rsc" },
        { type: "query", key: "_rsc" },
      ],
      headers: [{ key: "Content-Security-Policy-Report-Only", value: policy }],
    },
  ];
}

export default function config(phase, { env = process.env } = {}) {
  if (phase !== PHASE_PRODUCTION_BUILD) return nextConfig;

  // Both next build entry points compile the same server-only literal. No
  // generated file can survive a rename, removal or change of draft status.
  const manifest = articleManifest(readArticles());
  return {
    ...nextConfig,
    headers: async () => [
      ...(await nextConfig.headers()),
      ...evaluationHeaders(env),
    ],
    compiler: { defineServer: { __PUBLISHED_ARTICLES__: manifest } },
  };
}
