import type { UrlTransform } from "react-markdown";

export type GitHubReadmeContext = {
  htmlUrl: string;
  downloadUrl: string;
  path: string;
};

export type GitHubReadme = GitHubReadmeContext & { markdown: string };

const maxMarkdownBytes = 256 * 1024;
const maxEncodedLength = 4 * Math.ceil(maxMarkdownBytes / 3);
// Includes GitHub's line wrapping. Bound whitespace before normalization.
const maxWrappedLength = 384 * 1024;

type Contents = {
  content: string;
  encoding: string;
  path: string;
  html_url: string;
  download_url: string;
};

const SAFE_LINK_PROTOCOLS = new Set(["http:", "https:", "mailto:", "tel:"]);
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;

export function parseGitHubReadme(value: unknown): GitHubReadme | null {
  if (!value || typeof value !== "object") return null;
  const { encoding, content, path, html_url, download_url } =
    value as Partial<Contents>;
  if (
    encoding !== "base64" ||
    typeof content !== "string" ||
    content.length > maxWrappedLength ||
    typeof path !== "string" ||
    path.length > 1024 ||
    typeof html_url !== "string" ||
    html_url.length > 4096 ||
    typeof download_url !== "string" ||
    download_url.length > 4096
  )
    return null;

  const encoded = content.replace(/\s/g, "");
  const padding = encoded.endsWith("==") ? 2 : encoded.endsWith("=") ? 1 : 0;
  if (
    !encoded.length ||
    encoded.length > maxEncodedLength ||
    encoded.length % 4 !== 0 ||
    (encoded.length / 4) * 3 - padding > maxMarkdownBytes ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)
  )
    return null;

  try {
    const markdown = new TextDecoder("utf-8", { fatal: true }).decode(
      Buffer.from(encoded, "base64"),
    );
    return markdown
      ? { markdown, path, htmlUrl: html_url, downloadUrl: download_url }
      : null;
  } catch {
    return null;
  }
}

function parseContextUrl(value: string, expectedHost: string): URL | null {
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      url.hostname !== expectedHost ||
      url.username.length > 0 ||
      url.password.length > 0
    ) {
      return null;
    }
    return url;
  } catch {
    return null;
  }
}

function normalizeExplicitUrl(value: string, image: boolean): string | null {
  try {
    const url = new URL(value);
    if (!SAFE_LINK_PROTOCOLS.has(url.protocol)) return null;
    if (image && url.protocol !== "https:" && url.protocol !== "http:") {
      return null;
    }
    if (url.username.length > 0 || url.password.length > 0) return null;
    return url.href;
  } catch {
    return null;
  }
}

export function resolveGitHubReadmeUrl(
  value: string,
  attribute: "href" | "src",
  context: GitHubReadmeContext,
): string {
  if (value.length > 4096) return "";
  const input = value.trim();
  if (!input || CONTROL_CHARACTERS.test(input) || input.startsWith("\\")) {
    return "";
  }

  // Keep anchors on the portfolio page so they navigate to rendered headings.
  if (attribute === "href" && input.startsWith("#")) return input;

  if (input.startsWith("//")) {
    return normalizeExplicitUrl(`https:${input}`, attribute === "src") ?? "";
  }

  const explicitProtocol = /^[a-z][a-z\d+.-]*:/i.test(input);
  if (explicitProtocol) {
    return normalizeExplicitUrl(input, attribute === "src") ?? "";
  }

  const htmlUrl = parseContextUrl(context.htmlUrl, "github.com");
  const downloadUrl = parseContextUrl(
    context.downloadUrl,
    "raw.githubusercontent.com",
  );
  if (!htmlUrl || !downloadUrl) return "";

  try {
    const base = attribute === "src" ? downloadUrl : htmlUrl;
    let resolved: URL;
    if (input.startsWith("/")) {
      // GitHub paths beginning with / are relative to the repository root.
      const pathDepth = context.path.split("/").filter(Boolean).length;
      const rootSegments = base.pathname
        .split("/")
        .filter(Boolean)
        .slice(0, -pathDepth);
      const root = new URL(base.href);
      root.pathname = `/${rootSegments.join("/")}/`;
      resolved = new URL(input.slice(1), root);
    } else {
      resolved = new URL(input, base);
    }
    if (resolved.protocol !== "https:") return "";

    const expectedHost =
      attribute === "src" ? "raw.githubusercontent.com" : "github.com";
    if (resolved.hostname !== expectedHost) return "";
    return resolved.href;
  } catch {
    return "";
  }
}

export function createGitHubReadmeUrlTransform(
  context: GitHubReadmeContext,
): UrlTransform {
  return (value, key) => {
    if (key !== "href" && key !== "src") return "";
    return resolveGitHubReadmeUrl(value, key, context);
  };
}
