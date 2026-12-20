import { ScrollableTable } from "@/components/scrollable-content";
import type { MDXComponents } from "mdx/types";

/** Minimal, server-rendered article typography; independent of blog behavior. */
export const caseStudyComponents: MDXComponents = {
  a: ({ children, ...props }) => (
    <a {...props} className="link break-words underline underline-offset-4">
      {children}
    </a>
  ),
  table: ({ children, ...props }) => (
    <ScrollableTable
      label="文章表格，可水平捲動"
      keyboardFallback
      className="focus-visible:outline-primary my-6 overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      <table {...props} className="my-0 min-w-80">
        {children}
      </table>
    </ScrollableTable>
  ),
  th: (props) => <th {...props} scope="col" />,
};
