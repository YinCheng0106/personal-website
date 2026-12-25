# Markdown authoring checklist

Review the rendered page at a narrow width and with a keyboard. Compilation can
check structure, but the author must verify the meaning of a description or label.

## Choose the right source

- **Blog** — Keep reviewed MDX in `src/contents/posts`. Use the existing YAML
  frontmatter and draft rules. The page supplies the article H1 from metadata.
  Start the body with H2 sections and use H3 for their subsections. Check the
  generated table of contents and heading permalinks, including repeated titles.
- **Case Studies** — Follow [the local approval and registry process](case-study-content.md).
  Use one H1 for the article title, followed by H2 sections. Omit frontmatter.
  Check the project return link and any table headers in the published layout.
- **GitHub README** — This is external Markdown. Keep it in the dedicated
  `react-markdown` renderer with `skipHtml`, safe URL handling, embedded heading
  levels and existing size limits. Keep safe content readable even when its
  descriptions are incomplete. Retain the visible destination fallback for
  unnamed image links and omit anchors with no usable content. Suggest missing
  descriptions to the upstream author. Never compile a remote README as MDX.

## Review the content

- Choose headings by document level. Use emphasis for styling and avoid skipping
  levels. Check that the heading list still makes sense without the body text.
- Describe what an informative image conveys in this context. Include essential
  results from diagrams in nearby text. Use an empty alternative (`![](…)`) for
  purely decorative images. Ask the author when meaning is unclear.
- Name a link by its destination or action, such as “Read the DPIP development
  notes”. An image-only link needs an alternative naming the destination.
  Prefer visible link text if an image may fail. Check the resulting link name.
- Use GFM tables for data. Provide accurate, nonempty column headings with
  units where needed. If labels are unknown, verify them with the author.
  For layout, use paragraphs or lists. Test local table scrolling with arrow keys.
- Put code in matching fences on separate lines. Use a supported Shiki language,
  `text`, or an untagged fence for plain text. Use a longer outer fence around
  examples containing fences. Keep indentation and significant whitespace.
  Check the first and last lines and blank lines after copying.

## Blog copy contract

Copy the parsed code value with LF line endings. Markdown removes fence syntax,
structural indentation and the delimiter line ending before the closing fence.
The HTML conversion adds one LF to nonempty blocks. Rendering removes only that
added LF, keeping intentional terminal blank lines, spaces and tabs. Inline code
has no copy control. Case Studies and README blocks use separate renderers.

Run `bun test` for content and renderer checks. Against an isolated production
build with public fixtures, use the same loopback `PROJECT_TEST_BASE_URL` and
external `PROJECT_PLAYWRIGHT_MODULE` as the focus checks. With Bun on PATH,
run `node scripts/check-content-quality.mjs`. It intercepts clipboard writes and
renders extra test fences in memory. No article or project is added.
