import { codeToHtml } from "shiki";

type CodeProps = React.ComponentProps<"code">;

export async function Code({ children, className, ...props }: CodeProps) {
  const hasLang = className && className.includes("language-");

  if (!hasLang) {
    return (
      <code
        className="rounded bg-accent px-1.5 py-0.5"
        {...props}
      >
        {children}
      </code>
    );
  }

  const lang = className ? className.replace("language-", "") : "text";
  const codeString = String(children).trim();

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
    defaultColor: "light-dark()",
    cssVariablePrefix: "--shiki-",
  });

  return <code className="!bg-transparent !p-0" dangerouslySetInnerHTML={{ __html: html }} {...props} />;
}
