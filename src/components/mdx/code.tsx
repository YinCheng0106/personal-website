import { codeToHtml } from "shiki";

type CodeProps = React.ComponentProps<"code">;

export async function Code({ children, className, ...props }: CodeProps) {
  const hasLang = className && className.includes("language-");

  // mdast-util-to-hast adds one LF to nonempty blocks. Keep authored
  // blank lines and whitespace. Inline Markdown code has no line endings.
  const source =
    typeof children === "string"
      ? children.replace(/\n$/, "").replace(/\r\n?/g, "\n")
      : children;

  if (!hasLang) {
    return (
      <code
        className="rounded bg-accent px-1.5 py-0.5"
        {...props}
      >
        {source}
      </code>
    );
  }

  const lang = className ? className.replace("language-", "") : "text";
  const codeString = String(source ?? "");

  const html = await codeToHtml(codeString, {
    lang,
    themes: {
      light: "github-light",
      dark: "github-dark",
    },
    // Match the article's rendered code surfaces, including both comment colors.
    colorReplacements: {
      "github-light": {
        "#d73a49": "#bd2739",
        "#e36209": "#ae4906",
        "#6a737d": "#59636e",
      },
      "github-dark": { "#6a737d": "#8b949e" },
    },
    structure: "inline",
    // Inline Shiki emits <br> between lines. In a pre, literal line feeds
    // preserve both rendering and textContent without a second RSC string.
    transformers: [
      {
        root(root) {
          root.children = root.children.map((node) =>
            node.type === "element" && node.tagName === "br"
              ? { type: "text", value: "\n" }
              : node,
          );
        },
      },
    ],
    defaultColor: "light-dark()",
    cssVariablePrefix: "--shiki-",
  });

  return <code className="!bg-transparent !p-0" dangerouslySetInnerHTML={{ __html: html }} {...props} />;
}
