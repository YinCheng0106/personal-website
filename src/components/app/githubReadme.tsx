import { ReadmePre, ScrollableTable } from "@/components/scrollable-content";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSlug from "rehype-slug";
import type { ReactElement } from "react";
import type { ElementContent, Root } from "hast";
import { embedHeadings } from "@/lib/embedded-headings";

import {
  type GitHubReadme,
  createGitHubReadmeUrlTransform,
} from "@/lib/github-readme";
import type { Components } from "react-markdown";

type GitHubReadmeViewProps = {
  readme: GitHubReadme | null | undefined;
};

// react-markdown passes the node after skipHtml and URL transformation.
// Check the same image source the renderer uses, including inside formatting.
function hasContent(node: ElementContent, requireName = false): boolean {
  if (node.type === "text") return node.value.trim().length > 0;
  if (node.type !== "element") return false;
  if (node.tagName === "img") {
    const { src, alt } = node.properties;
    return (
      typeof src === "string" &&
      src.length > 0 &&
      (!requireName || (typeof alt === "string" && alt.trim().length > 0))
    );
  }
  return node.children.some((child) => hasContent(child, requireName));
}

const components: Components = {
  pre: ({ children }) => <ReadmePre>{children}</ReadmePre>,
  // Some GFM tables use a completely blank header row for layout.
  thead: ({ node, children }) =>
    node?.children.some((child) => hasContent(child)) ? (
      <thead>{children}</thead>
    ) : null,
  table: ({ children }) => (
    <ScrollableTable
      label="README 表格，可水平捲動"
      keyboardFallback
      className="max-w-full overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <table>{children}</table>
    </ScrollableTable>
  ),
  // An image-only link without alt still needs a visible destination if it fails to load.
  a: ({ node, href, children }) =>
    href && node?.children.some((child) => hasContent(child)) ? (
      <a href={href}>
        {children}
        {!node.children.some((child) => hasContent(child, true)) && (
          <span className="break-all">{href}</span>
        )}
      </a>
    ) : (
      <>{children}</>
    ),
  img: ({ src, alt }) =>
    typeof src === "string" && src ? (
      // External README images have unknown dimensions; preserve their intrinsic size.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={alt?.trim() ? alt : ""} className="h-auto max-w-full" />
    ) : null,
};

// Match this renderer's `prose` typography using the original heading rank.
// The semantic offset must not change the visual size of README sections.
const headingClasses = {
  h1: "mt-0 mb-[0.888889em] text-[2.25em] leading-[1.11111] font-extrabold",
  h2: "mt-[2em] mb-[1em] text-[1.5em] leading-[1.3333333] font-bold",
  h3: "mt-[1.6em] mb-[0.6em] text-[1.25em] leading-[1.6] font-semibold",
  h4: "mt-[1.5em] mb-[0.5em] text-[1em] leading-[1.5] font-semibold",
  h5: "m-0 text-[1em] leading-[inherit] font-normal",
  h6: "m-0 text-[1em] leading-[inherit] font-normal",
};

function rehypeEmbeddedHeadings() {
  return (tree: Root) => {
    for (const heading of embedHeadings(tree)) {
      const original = heading.properties
        .dataOriginalHeading as keyof typeof headingClasses;
      heading.properties.className = headingClasses[original].split(" ");
    }
  };
}

export function renderGitHubReadme(readme: GitHubReadme | null | undefined): ReactElement | null {
  if (!readme) return null;

  return (
    <ReactMarkdown
      skipHtml
      components={components}
      remarkPlugins={[remarkGfm]}
      rehypePlugins={[rehypeSlug, rehypeEmbeddedHeadings]}
      urlTransform={createGitHubReadmeUrlTransform(readme)}
    >
      {readme.markdown}
    </ReactMarkdown>
  );
}

export default function GitHubReadmeView({
  readme,
}: GitHubReadmeViewProps) {
  const content = renderGitHubReadme(readme);
  if (content === null) {
    return <p className="text-muted-foreground">無 README 資料</p>;
  }

  return <>{content}</>;
}
