import { expect, test } from "bun:test";
import { fitTitle, shortDescription } from "./og-text";
import { projectArt } from "./og-art";
import { projects } from "./projects";

test("keeps bilingual titles intact and respects deliberate line breaks", () => {
  const intentional = "從零打造一個\nMDX 技術部落格";
  expect(fitTitle(intentional, 1040, 132).lines).toEqual(
    intentional.split("\n"),
  );
  for (const title of [
    "從 Flutter 到 WidgetKit：如何在天氣資料過期時保留可信的資訊，並處理裝置離線和背景更新失敗？",
    "Engineering a Reliable Offline Reading Experience with Next.js, TypeScript and Incremental Static Regeneration",
    "當使用者持續切換應用程式時，要怎麼找出資料重複送出的原因？",
    "從零打造一個 MDX 技術部落格",
  ]) {
    const { lines, size } = fitTitle(title, 1040, 132);
    expect(lines.length).toBeLessThanOrEqual(4);
    expect(lines.length * size * 1.22).toBeLessThanOrEqual(262);
    expect(lines.join("").replaceAll(" ", "")).toBe(title.replaceAll(" ", ""));
    for (const line of lines) {
      expect(line.trim().length).toBeGreaterThan(1);
      expect(line).not.toMatch(/^[，。！：、？）》,.!?:]/);
    }
    if (title.startsWith("Engineering")) expect(lines.join(" ")).toBe(title);
  }
});

test("bounds extreme inputs and shortens the caption at a clause or grapheme", () => {
  const { lines } = fitTitle("W".repeat(180), 1040, 132);
  expect(lines).toHaveLength(4);
  expect(lines.at(-1)).toEndWith("…");
  expect(
    shortDescription("討論程式設計與自動測試，接下來介紹其他內容", 14),
  ).toBe("討論程式設計與自動測試");
  expect(shortDescription("e\u0301cole", 4)).toBe("e\u0301co…");
});

test("gives each public project a distinct local illustration and concise caption", () => {
  const artwork = projects.map(({ slug }) => projectArt(slug)!);
  expect(new Set(artwork.map(({ src }) => src)).size).toBe(6);
  for (const { src, caption } of artwork) {
    expect(src).toStartWith("data:image/svg+xml;base64,");
    expect(shortDescription(caption, 17)).toBe(caption);
  }
  expect(projectArt("dpip")?.category).toBe("團隊協作");
  expect(projectArt("__proto__")).toBeUndefined();
  expect(projectArt("unlisted-example")).toBeUndefined();
});
