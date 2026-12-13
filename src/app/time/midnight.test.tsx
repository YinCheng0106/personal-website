import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Midnight } from "./midnight";

test("renders an accessible and deterministic clock shell without a browser", () => {
  const shell = renderToStaticMarkup(<Midnight />);
  expect(shell).toContain('data-phase="INITIALIZING"');
  expect(shell.match(/<h1\b/g)).toHaveLength(1);
  expect(shell).toContain('aria-label="YinCheng 首頁"');
  expect(shell).toContain("2027.01.01");
  expect(shell).not.toMatch(/<canvas|<main|role="timer"|Asia\/Taipei/);
  expect(renderToStaticMarkup(<Midnight />)).toBe(shell);
});
