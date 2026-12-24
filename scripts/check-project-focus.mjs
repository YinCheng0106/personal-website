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
    let pressed;
    const onTab = (event) => {
      if (event.key === "Tab") pressed = performance.now();
    };
    document.addEventListener("keydown", onTab, true);
    document.addEventListener(
      "focusin",
      ({ target }) => {
        document.removeEventListener("keydown", onTab, true);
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
            elapsed: pressed === undefined ? null : performance.now() - pressed,
            tag: target.tagName,
            main: !!target.closest("main.container"),
            contact: target.matches("a[data-focus-entrance]:has(iconify-icon)"),
            href: target.getAttribute("href"),
            button: target.matches('[data-slot="button"]'),
            listing:
              location.pathname === "/projects" &&
              !!target.closest("main.container"),
            active: document.activeElement === target,
            solid:
              !style.transitionProperty
                .split(", ")
                .some((prop) => prop === "all" || prop.startsWith("outline")) &&
              style.outlineStyle === "solid" &&
              parseFloat(style.outlineWidth) >= 2 &&
              parseFloat(style.outlineOffset) >= 2,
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
  if (frame.size.includes(0)) {
    // Keep missing icon stops visible in the report, including the Hero arrow.
    console.warn("Zero-area keyboard stop", page.url(), JSON.stringify(frame));
  }
  if (frame.card || frame.readme || frame.listing || frame.button) {
    assert(
      frame.active &&
        (!(frame.listing || frame.button) || frame.solid) &&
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

async function checkListing(page, key) {
  await page.goto(origin + "/projects", { waitUntil: "domcontentloaded" });
  const cards = await page
    .locator("main.container a.project-link")
    .evaluateAll((links) =>
      links.map((link) => ({
        href: link.getAttribute("href"),
        top: link.getBoundingClientRect().top,
      })),
    );
  assert(cards.length);
  const viewport = page.viewportSize();
  // Retain an offscreen case even when a shorter inventory fits at 900px.
  const last = cards.at(-1);
  if (viewport.width === 320 && last.top < viewport.height) {
    await page.setViewportSize({
      width: viewport.width,
      height: Math.floor(last.top),
    });
  }
  if (viewport.width === 320) {
    assert(
      await page
        .locator("main.container a.project-link")
        .last()
        .evaluate((link) => link.getBoundingClientRect().top >= innerHeight),
      "Start with the final listing card below the viewport",
    );
  }
  console.log("Listing", cards.length, "cards", page.viewportSize());
  let current;
  for (let i = 0; i < 40 && !current?.listing; i++)
    current = await tab(page, key);
  assert(current.listing);
  assert.equal(current.href, cards[0].href);
  for (const card of cards.slice(1)) {
    assert.equal((await tab(page, key)).href, card.href);
  }
  for (const card of cards.slice(0, -1).reverse()) {
    assert.equal((await tab(page, "Shift+" + key)).href, card.href);
  }
  assert(!(await tab(page, "Shift+" + key)).listing);
  await page.setViewportSize(viewport);
}

// Sample the painted outline outside the border, after recording the first
// frame. The 2px gap separates it from the button fill in both themes.
async function checkButtonContrast(page) {
  const image = await page.screenshot({ scale: "css" });
  const ratio = await page.evaluate(async (png) => {
    const img = new Image();
    img.src = "data:image/png;base64," + png;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const rect = document.activeElement.getBoundingClientRect();
    function luminance(distance) {
      const [r, g, b] = ctx.getImageData(
        Math.floor(rect.x + rect.width / 2),
        Math.round(rect.y) - distance,
        1,
        1,
      ).data;
      function linear(value) {
        const n = value / 255;
        return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
      }
      return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
    }
    const background = luminance(7);
    const ink = luminance(3);
    return (
      (Math.max(ink, background) + 0.05) / (Math.min(ink, background) + 0.05)
    );
  }, image.toString("base64"));
  assert(
    Number.isFinite(ratio) && ratio >= 3,
    "Button outline contrast " + ratio,
  );
}

async function checkActions(page, key, path, names) {
  await page.goto(origin + path, { waitUntil: "domcontentloaded" });
  let current;
  for (let i = 0; i < 40 && !current?.button; i++)
    current = await tab(page, key);
  for (const [i, name] of names.entries()) {
    if (i) current = await tab(page, key);
    assert(current.button);
    assert.equal(
      await page
        .getByRole("link", { name, exact: true })
        .and(page.locator(":focus"))
        .count(),
      1,
    );
  }
  // Capture both forward stops before any screenshot, then test the return trip.
  await checkButtonContrast(page);
  for (const name of names.slice(0, -1).reverse()) {
    assert((await tab(page, "Shift+" + key)).button);
    assert.equal(await page.locator(":focus").innerText(), name);
    await checkButtonContrast(page);
  }
}

async function checkRelatedLinks(page, key, path, names) {
  const response = await page.goto(origin + path, {
    waitUntil: "domcontentloaded",
  });
  assert.equal(response.status(), path === "/stars" ? 404 : 200);
  const scope = page.locator(path === "/stars" ? "body" : "main.container");
  const links = scope.locator("a[href]");
  assert.equal(await links.count(), names.length);
  if (path === "/about") {
    if (page.viewportSize().width === 320) {
      for (const index of [1, 2]) {
        assert(
          await links
            .nth(index)
            .evaluate(
              (link) => link.getBoundingClientRect().top >= innerHeight,
            ),
        );
      }
    }
  }
  const check = async (frame, name) => {
    // Iconify is blocked on loopback. Traverse and report the five icon-only
    // contacts too, so the return trip crosses the entire Roadmap.
    const missingIcon =
      path === "/about" && frame.contact && frame.size.includes(0);
    assert(
      frame.tag === "A" &&
        frame.elapsed !== null &&
        frame.active &&
        (frame.exposed || missingIcon) &&
        frame.opacity === 1 &&
        frame.outline &&
        frame.solid,
      JSON.stringify(frame),
    );
    assert.equal(
      await scope
        .getByRole("link", { name, exact: true })
        .and(page.locator(":focus"))
        .count(),
      1,
    );
  };
  let first = await tab(page, key);
  assert.equal(first.opacity, 1, JSON.stringify(first));
  // A focusable wrapper is a real stop. Only skip the shared site header.
  for (let i = 0; path !== "/stars" && !first.main && i < 40; i++) {
    first = await tab(page, key);
  }
  await check(first, names[0]);
  for (const name of names.slice(1)) await check(await tab(page, key), name);
  for (const name of names.slice(0, -1).reverse()) {
    await check(await tab(page, "Shift+" + key), name);
  }
  if (path === "/stars") {
    await page.goto(origin + path, { waitUntil: "domcontentloaded" });
    await check(await tab(page, "Shift+" + key), names[0]);
    // The hover/tap wrapper must retain transforms during keyboard focus.
    assert(
      await page.locator(":focus").evaluate((link) => {
        const wrapper = link.parentElement;
        const original = wrapper.style.transform;
        // Use an exactly representable scale, including in Firefox.
        wrapper.style.transform = "scale(1.125)";
        const transform = getComputedStyle(wrapper).transform;
        wrapper.style.transform = original;
        return new DOMMatrix(transform).a === 1.125;
      }),
    );
    await page.keyboard.press("Enter");
    await page.waitForURL(origin + "/");
  } else {
    assert(!(await tab(page, "Shift+" + key)).main);
  }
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
    for (const width of [320, 390, 1280]) {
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
          (![
            "/",
            "/projects",
            "/about",
            "/link",
            "/stars",
            ...codePages,
          ].includes(url.pathname) &&
            !url.pathname.startsWith("/_next/static/"))
        ) {
          return route.abort();
        }
        const response = await route.fetch({ maxRedirects: 0 });
        if (
          response.status() !== 200 &&
          !(url.pathname === "/stars" && response.status() === 404)
        )
          return route.abort();
        await route.fulfill({ response });
      });
      const option = engine === "webkit" && process.platform === "darwin";
      const key = option ? "Alt+Tab" : "Tab";
      await checkListing(page, key);
      await checkActions(page, key, "/", ["我的專案", "關於我"]);
      await checkActions(page, key, "/about", ["GitHub"]);
      await checkActions(page, key, "/stars", ["返回首頁"]);
      await checkRelatedLinks(page, key, "/about", [
        "GitHub",
        "YINLA",
        "前往 Exptech Studio",
        "Instagram",
        "Threads",
        "X",
        "LinkedIn",
        "GitHub",
      ]);
      await checkRelatedLinks(page, key, "/link", [
        "GitHub",
        "Instagram",
        "Threads",
        "LinkedIn",
      ]);
      await checkRelatedLinks(page, key, "/stars", ["返回首頁"]);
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
