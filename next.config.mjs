import { PHASE_PRODUCTION_BUILD } from "next/constants.js";
import { sampleMode } from "./src/lib/photo-mode.mjs";
import { readArticles } from "./src/lib/article-inventory.mjs";
import { articleManifest } from "./src/lib/article-manifest.mjs";

// Paths relative to the leading slash. Keep file exclusions specific so
// unknown pages and dotted taxonomy values still receive the document policy.
const nonDocumentPaths = [
  "api(?:/|$)|_next/|_vercel/",
  "bot$|projects/yinla-bot-website$",
  "(?:(?:about|blog|projects|projects/[^/]+)/)?og$",
  "blog/(?!(?:category|series|tag)/)[^/]+/og$",
  String.raw`(?:sitemap|rss)\.xml$|robots\.txt$|favicon\.ico$`,
  String.raw`fonts/NotoSerifTC-(?:Regular|Bold)\.ttf$|me/avatar\.jpg$`,
  String.raw`(?:roadmap/(?:exptech-studio|pu_banner)|projects/yinla-bot/logo)\.png$`,
];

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
    {
      // Match by path only. HTML and Flight share URLs, so keep the policy
      // stable across Accept, RSC and query variants.
      source: `/((?!${nonDocumentPaths.join("|")}).*)`,
      headers: [
        {
          key: "Content-Security-Policy",
          value:
            "object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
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

export default function config(phase) {
  if (phase !== PHASE_PRODUCTION_BUILD) return nextConfig;

  // Both next build entry points compile the same server-only literal. No
  // generated file can survive a rename, removal or change of draft status.
  const manifest = articleManifest(readArticles());
  return {
    ...nextConfig,
    compiler: {
      defineServer: {
        __PUBLISHED_ARTICLES__: manifest,
        __PHOTO_MODE__: sampleMode(process.env),
      },
    },
  };
}
