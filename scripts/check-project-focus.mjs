// Run against a production-mode loopback server with the public GitHub fixtures.
// PROJECT_TEST_BASE_URL=http://127.0.0.1:3000 node scripts/check-project-focus.mjs
// Set PROJECT_PLAYWRIGHT_MODULE to an external Playwright installation if needed.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const playwright = createRequire(import.meta.url)(
  process.env.PROJECT_PLAYWRIGHT_MODULE ?? "playwright",
);
const { origin } = new URL(
  process.env.PROJECT_TEST_BASE_URL ?? "http://127.0.0.1:3000",
);
assert.equal(new URL(origin).hostname, "127.0.0.1");

// Capture the first frame inside the page. Waiting for a locator or taking a
// screenshot before sampling can mask a whole entrance animation.
async function tab(page, key) {
  await page.evaluate(() => {
    window.focusFrame = null;
    document.addEventListener(
      "focusin",
      ({ target }) => {
        requestAnimationFrame(() => {
          const style = getComputedStyle(target);
          const rect = target.getBoundingClientRect();
          let opacity = 1;
          for (let el = target; el; el = el.parentElement) {
            opacity *= Number(getComputedStyle(el).opacity);
          }
          const exposed = [...target.getClientRects()].some((box) => {
            const left = Math.max(0, box.left);
            const right = Math.min(innerWidth, box.right);
            const top = Math.max(0, box.top);
            const bottom = Math.min(innerHeight, box.bottom);
            return (
              right > left &&
              bottom > top &&
              [0.1, 0.5, 0.9].some((y) =>
                target.contains(
                  document.elementFromPoint(
                    (left + right) / 2,
                    top + y * (bottom - top),
                  ),
                ),
              )
            );
          });
          window.focusFrame = {
            tag: target.tagName,
            role: target.getAttribute("role"),
            arrow: target.matches('a[aria-label="前往我的專案"]'),
            card: target.closest("#projects") !== null,
            readme: target.closest(".project-detail .prose") !== null,
            index: [
              ...document.querySelectorAll(
                "#projects a, .project-detail .prose a",
              ),
            ].indexOf(target),
            size: [rect.width, rect.height],
            opacity,
            exposed,
            outline:
              target.matches(":focus-visible") &&
              parseFloat(style.outlineWidth) > 0 &&
              style.outlineStyle !== "none" &&
              style.outlineColor !== "rgba(0, 0, 0, 0)",
          };
        });
      },
      { once: true, capture: true },
    );
  });
  await page.keyboard.press(key);
  const result = await page.waitForFunction(() => window.focusFrame, null, {
    timeout: 3000,
  });
  const frame = await result.jsonValue();
  await result.dispose();
  if (frame.card || frame.readme) {
    assert(
      frame.size.every((n) => n > 0) &&
        frame.exposed &&
        frame.outline &&
        frame.opacity === 1,
      JSON.stringify(frame),
    );
    if (frame.tag === "A" || frame.role === "region") {
      const named = page.getByRole(frame.tag === "A" ? "link" : "region", {
        name: /\S/,
      });
      assert.equal(
        await page.locator(":focus").and(named).count(),
        1,
        "Unnamed keyboard stop",
      );
    }
  }
  return frame;
}

async function checkCards(page, key, partial) {
  await page.goto(origin);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  const cards = await page.locator("#projects a").count();
  assert(cards > 1);
  let current;
  for (let i = 0; i < 40 && !current?.arrow; i++)
    current = await tab(page, key);
  assert(current.arrow);
  if (partial) {
    await page.evaluate(() =>
      window.scrollTo({ top: 275, behavior: "instant" }),
    );
  }
  assert(
    await page
      .locator("#projects a")
      .first()
      .evaluate((card) => card.getBoundingClientRect().top >= innerHeight),
    "Start with the first card below the viewport",
  );
  for (let i = 0; i < cards; i++) assert.equal((await tab(page, key)).index, i);
  for (let i = cards - 2; i >= 0; i--)
    assert.equal((await tab(page, "Shift+" + key)).index, i);
}

async function checkReadme(page, key) {
  await page.goto(origin + "/projects/dpip");
  const readme = page.locator(".project-detail .prose");
  for (const name of [
    "巨科資訊有限公司",
    "台灣數位串流有限公司",
    "興創知能股份有限公司",
  ]) {
    const row = readme.getByRole("row").filter({ hasText: name });
    assert.equal(await row.locator("a").count(), 1);
    assert.equal(await row.getByRole("link", { name, exact: true }).count(), 1);
  }
  // Include unnamed and zero-area anchors. Native focusable scroll containers
  // vary between engines, so inspect them without treating them as links.
  const count = await readme.locator("a").count();
  let visited = 0;
  for (let i = 0; i < count + 100 && visited < count; i++) {
    const stop = await tab(page, key);
    if (stop.readme && stop.tag === "A") assert.equal(stop.index, visited++);
  }
  assert.equal(visited, count);
}

const codePages = [
  "/projects/dpip",
  "/projects/iso-countries-utils",
  "/projects/personai-api",
  "/projects/quotamew",
  "/projects/yinla-bot",
  "/blog/first-post",
];

async function checkCode(page, path) {
  await page.goto(origin + path);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() =>
    [...document.querySelectorAll(".prose pre")].every(
      (box) => box.scrollWidth > box.clientWidth === (box.tabIndex === 0),
    ),
  );
  const pre = page.locator(".prose pre").first();
  await pre.waitFor();
  if (page.context().browser().browserType().name() === "chromium") {
    // Include punctuation-only tokens. Resolve transparent layers against the
    // first opaque surface and fail if a new composition needs manual review.
    await page.waitForFunction(() =>
      [...document.querySelectorAll(".page-transition")].every(
        (el) => getComputedStyle(el).opacity === "1",
      ),
    );
    const ratios = await page.locator(".prose code").evaluateAll((blocks) => {
      const ctx = document.createElement("canvas").getContext("2d", {
        willReadFrequently: true,
      });
      function luminance(color) {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
        if (a !== 255) throw Error("Review translucent code colors");
        function linear(channel) {
          const n = channel / 255;
          return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
        }
        return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
      }
      const results = [];
      for (const code of blocks) {
        const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          if (!walker.currentNode.data.trim()) continue;
          const el = walker.currentNode.parentElement;
          let background;
          for (let e = el; e; e = e.parentElement) {
            const style = getComputedStyle(e);
            if (style.opacity !== "1") throw Error("Review code opacity");
            if (background === undefined) {
              if (style.backgroundImage !== "none")
                throw Error("Review code surface");
              if (style.backgroundColor !== "rgba(0, 0, 0, 0)")
                background = luminance(style.backgroundColor);
            }
          }
          const selection = getComputedStyle(el, "::selection");
          const selectedInk = luminance(selection.color);
          const selectedSurface = luminance(selection.backgroundColor);
          results.push(
            (Math.max(selectedInk, selectedSurface) + 0.05) /
              (Math.min(selectedInk, selectedSurface) + 0.05),
          );
          const ink = luminance(getComputedStyle(el).color);
          results.push(
            (Math.max(ink, background) + 0.05) /
              (Math.min(ink, background) + 0.05),
          );
        }
      }
      return results;
    });
    assert(ratios.length && ratios.every((ratio) => ratio >= 4.5), path);
    if (path.startsWith("/blog/")) assert(new Set(ratios).size > 3);
  }
  if (path === "/blog/first-post") {
    // Reproduce a delayed change in glyph metrics without resizing the pre.
    await pre.evaluate((box) => {
      box.style.height = "140px";
      box.querySelector("code").textContent = "x";
    });
    await page.waitForFunction(
      () => document.querySelector(".prose pre").tabIndex === -1,
    );
    await pre.evaluate((box) => {
      box.querySelector("code").textContent = "x".repeat(300);
    });
    await page.waitForFunction(
      () => document.querySelector(".prose pre").tabIndex === 0,
    );
  }
}

for (const engine of ["chromium", "firefox", "webkit"]) {
  const browser = await playwright[engine].launch();
  try {
    for (const width of [390, 1280]) {
      const page = await browser.newPage({
        viewport: { width, height: 900 },
        reducedMotion: width === 390 ? "reduce" : "no-preference",
        colorScheme: width === 390 ? "dark" : "light",
        serviceWorkers: "block",
      });
      await page.routeWebSocket("**/*", (socket) => socket.close());
      await page.route("**/*", async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        if (
          request.method() !== "GET" ||
          url.origin !== origin ||
          (!["/", ...codePages].includes(url.pathname) &&
            !url.pathname.startsWith("/_next/static/"))
        ) {
          return route.abort();
        }
        const response = await route.fetch({ maxRedirects: 0 });
        if (response.status() !== 200) return route.abort();
        await route.fulfill({ response });
      });
      const option = engine === "webkit" && process.platform === "darwin";
      const key = option ? "Alt+Tab" : "Tab";
      await checkCards(page, key, false);
      await checkCards(page, key, true);
      await checkReadme(page, key);
      console.log(engine, width, "project keyboard focus passed");
      for (const path of engine === "chromium"
        ? codePages
        : ["/blog/first-post"]) {
        await checkCode(page, path);
      }
      console.log(engine, width, "code checks passed");
      // Keep the network closed while draining pending loopback prefetches.
      await page.context().route("**/*", (route) => route.abort());
      await page.unrouteAll({ behavior: "wait" });
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
