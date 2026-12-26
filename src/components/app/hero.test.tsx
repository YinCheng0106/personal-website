import { expect, mock, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";

mock.module("@/app/fonts", () => ({
  notoSerifTC: { className: "test-serif" },
  playfairDisplay: { className: "test-display" },
}));

const { Hero } = await import("./hero");

test("renders a complete slogan and navigation without a browser media preference", () => {
  // SSR cannot know the media preference. CSS can expose this complete
  // fallback before hydration, while the typewriter remains unmounted.
  const html = renderToStaticMarkup(<Hero />);
  expect(html).toContain("我寫網站，也做 iOS 小工具");
  expect(html).toContain("Software Engineering");
  expect(html).toContain("Product Development");
  expect(html.match(/href="#projects"/g)).toHaveLength(2);
  expect(html.match(/<h1\b/g)).toHaveLength(1);
  expect(html).toContain("YinCheng");
  expect(html).toMatch(/href="#projects"[^>]*>我的專案<\/a>/);
  expect(html).toMatch(/href="\/about"[^>]*>關於我<\/a>/);
  expect(html).toContain('aria-label="前往我的專案"');
  expect(renderToStaticMarkup(<Hero />)).toBe(html);
});
