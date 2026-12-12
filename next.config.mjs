/** @type {import('next').NextConfig} */
const nextConfig = {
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
  headers: async () => {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
        ],
      },
    ]
  },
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
  // Load Takumi in Node so Turbopack does not trace the WASM fallback across node_modules.
  serverExternalPackages: ["@takumi-rs/core", "takumi-js"],
};

export default nextConfig;
