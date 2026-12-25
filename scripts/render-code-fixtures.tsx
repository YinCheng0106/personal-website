// Local test input only. Render through the Blog mapping without adding a route.
import { compileMDX } from "next-mdx-remote/rsc";
import { renderToReadableStream } from "react-dom/server";
import remarkGfm from "remark-gfm";
import { MDXComponents } from "@/components/mdx/mdx-components";

const sample =
  '  const 台灣 = "<br> & </code> \\\\";  \n\n\t// 一行\t\n' +
  "x".repeat(512) +
  "  ";
const cases = [
  ["ts", sample],
  ["text", "\n" + sample + "\n"],
  ["", sample + "\n\n"],
  ["", "  plain\ttext  "],
  ["js", "  f('🙂')  "],
  ["ts", ""],
];
const source = cases
  .map(([lang, text]) => "```" + lang + "\n" + text + "\n```")
  .join("\n\n")
  .replaceAll("\n", "\r\n");
const { content } = await compileMDX({
  source,
  components: MDXComponents(),
  options: { blockJS: true, mdxOptions: { remarkPlugins: [remarkGfm] } },
});
const stream = await renderToReadableStream(<article>{content}</article>);
await stream.allReady;
console.log(
  JSON.stringify({
    expected: cases.map(([, text]) => text),
    html: await new Response(stream).text(),
  }),
);
