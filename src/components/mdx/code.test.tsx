import { expect, test } from "bun:test";
import { compileMDX } from "next-mdx-remote/rsc";
import { renderToReadableStream } from "react-dom/server";
import { MDXComponents } from "./mdx-components";

test.each(["ts", "text", ""])(
  "Blog fence %s retains text nodes including boundary whitespace",
  async (language) => {
    const text = "\n  const a = 1;  \n\n\t// 臺灣\t\n";
    const { content } = await compileMDX({
      source: ("```" + language + "\n" + text + "\n```").replaceAll(
        "\n",
        "\r\n",
      ),
      components: MDXComponents(),
      options: { blockJS: true },
    });
    const stream = await renderToReadableStream(content);
    await stream.allReady;
    const html = await new Response(stream).text();
    const block = html.match(
      /<pre\b[^>]*><code\b[^>]*>([\s\S]*?)<\/code><\/pre>/,
    )?.[1];
    expect(block).toBeDefined();
    // Strip only Shiki token wrappers. A <br> would not contribute to textContent.
    expect(block?.replace(/<\/?span\b[^>]*>/g, "")).toBe(text);
  },
);
