// Use the same isolated production server and Playwright as check-project-focus.mjs.
// PROJECT_TEST_BASE_URL=http://127.0.0.1:3000 node scripts/check-progressive-enhancement.mjs
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const pw = createRequire(import.meta.url)(
  process.env.PROJECT_PLAYWRIGHT_MODULE ?? "playwright",
);
const { origin } = new URL(
  process.env.PROJECT_TEST_BASE_URL ?? "http://127.0.0.1:3000",
);
assert.match(origin, /^http:\/\/127\.0\.0\.1(:\d+)?$/);

const content = new Map([
  ["/", "h1, .hero-actions a, .project-link"],
  ["/projects", "h1, .project-link"],
  ["/projects/dpip", "h1, .prose"],
  ["/projects/dpip/case-study", "h1, .case-study table"],
  ["/about", "h1, [data-focus-entrance]"],
  ["/link", "h1, main.container a"],
  ["/blog", "h1, .blog-card"],
  ["/blog/first-post", "h1, article .prose"],
  ["/stars", ".not-found h2, .not-found a"],
]);

async function checkContent(page, path) {
  for (const selector of content.get(path).split(", ")) {
    const boxes = await page.locator(selector).evaluateAll((elements) =>
      elements.map((el) => {
        const { width, height } = el.getBoundingClientRect();
        let opacity = 1;
        for (let n = el; n; n = n.parentElement)
          opacity *= Number(getComputedStyle(n).opacity);
        return {
          width,
          height,
          opacity,
          visible: getComputedStyle(el).visibility,
          label: el.innerText.trim() || el.getAttribute("aria-label"),
        };
      }),
    );
    assert(boxes.length, path + " " + selector);
    for (const box of boxes) {
      assert(
        box.width &&
          box.height &&
          box.opacity === 1 &&
          box.visible === "visible" &&
          box.label,
        JSON.stringify({ path, selector, box }),
      );
    }
  }
}

// Check each expected destination, not just the subset with non-empty rectangles.
async function checkNav(page) {
  const nav = page.getByRole("navigation", { name: "主要導覽" });
  const destinations = [
    ["專案", "/projects"],
    ["部落格", "/blog"],
    ["關於我", "/about"],
    ["Threads", "https://www.threads.com/@_yincheng_"],
    ["Instagram", "https://www.instagram.com/_yincheng_"],
    ["GitHub", "https://github.com/YinCheng0106"],
  ];
  for (const [name, href] of destinations) {
    const link = nav.getByRole("link", { name, exact: true });
    assert.equal(await link.getAttribute("href"), href);
    const size = await link.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const graphic = el.querySelector("svg")?.getBBox();
      const hits = [0.1, 0.5, 0.9].every((x) =>
        [0.1, 0.5, 0.9].every((y) =>
          el.contains(
            document.elementFromPoint(
              box.x + x * box.width,
              box.y + y * box.height,
            ),
          ),
        ),
      );
      return {
        width: box.width,
        height: box.height,
        hits,
        identified: !!(
          el.innerText.trim() ||
          (graphic?.width && graphic.height)
        ),
      };
    });
    assert(
      size.identified && size.hits && size.width >= 24 && size.height >= 24,
      JSON.stringify({ name, size }),
    );
  }
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
}

async function checkProjectAnchor(page, engine) {
  const tab =
    engine === "webkit" && process.platform === "darwin" ? "Alt+Tab" : "Tab";
  const hero = page.locator('.hero-actions a[href="#projects"]');
  const arrow = page.getByRole("link", { name: "前往我的專案" });
  await page.goto(origin + "/");
  await page.locator('button[aria-haspopup="menu"]:enabled').waitFor();
  await page.locator('.fixed > a[href="#projects"]').waitFor();
  const entries = await page.evaluate(() => history.length);
  async function checkLanding() {
    await page.waitForURL(origin + "/#projects");
    // The header reserves 96px. Allow one pixel for scroll rounding.
    await page.waitForFunction(() => {
      const heading = document.querySelector("#projects h2");
      return (
        scrollY > 0 &&
        heading &&
        Math.abs(heading.getBoundingClientRect().top - 96) <= 1
      );
    });
    assert.equal(page.url(), origin + "/#projects");
    assert.equal(await page.evaluate(() => history.length), entries + 1);
  }

  await hero.click();
  await checkLanding();
  for (const keyboard of [false, true]) {
    await page.keyboard.press("Home");
    await page.waitForFunction(() => scrollY === 0);
    assert.equal(page.url(), origin + "/#projects");
    if (keyboard) {
      await arrow.waitFor();
      // Native navigation leaves the sequential focus start at #projects.
      await page.keyboard.press("Shift+" + tab);
      assert(await arrow.evaluate((e) => e === document.activeElement));
      await page.keyboard.press("Enter");
    } else {
      await hero.click();
    }
    await checkLanding();
  }
  await page.keyboard.press(tab);
  assert.equal(
    await page.evaluate(() => document.activeElement.getAttribute("href")),
    "/projects/dpip",
  );
}

async function run(browser, mode, width, query) {
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    serviceWorkers: "block",
    javaScriptEnabled: mode !== "disabled",
    colorScheme: width === 320 ? "dark" : "light",
    reducedMotion: width === 320 ? "reduce" : "no-preference",
  });
  let release,
    held = 0;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const errors = [];
  const marker = mode === "fragment" ? "page-transition" : "搜尋文章";
  await context.routeWebSocket("**/*", (s) => s.close());
  let closing = false;
  async function intercept(route) {
    const request = route.request(),
      url = new URL(request.url());
    const asset = /^\/_next\/static\/[\w./-]+\.(js|css|woff2)$/.test(
      url.pathname,
    );
    if (
      request.method() !== "GET" ||
      url.origin !== origin ||
      (!content.has(url.pathname) && !asset)
    )
      return route.abort();
    const response = await route.fetch({ maxRedirects: 0 });
    if (
      response.status() !== 200 &&
      !(url.pathname === "/stars" && response.status() === 404)
    ) {
      errors.push([url.pathname, response.status()]);
      return route.abort();
    }
    if (
      asset &&
      request.resourceType() === "script" &&
      mode !== "disabled" &&
      mode !== "repeat"
    ) {
      if (mode === "delay" || (await response.text()).includes(marker)) {
        held++;
        if (mode === "fail") return route.abort();
        await gate;
      }
    }
    await route.fulfill({ response });
  }

  // Keep one deny-by-default handler installed through context closure.
  // Navigations can still have outstanding prefetches at teardown.
  await context.route("**/*", async (route) => {
    try {
      if (closing) await route.abort();
      else await intercept(route);
    } catch (error) {
      if (!closing) throw error;
    }
  });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on("pageerror", (e) => errors.push(e.name));
    if (mode === "repeat") {
      await checkProjectAnchor(page, browser.browserType().name());
    } else if (mode === "disabled") {
      for (const path of content.keys()) {
        await page.goto(origin + path);
        await checkContent(page, path);
        if (path === "/") {
          await checkNav(page);
          assert(
            await page.getByRole("button", { name: "切換主題" }).isDisabled(),
          );
          await page.getByRole("link", { name: "前往我的專案" }).click();
          await page.waitForURL(origin + "/#projects");
          await page
            .getByRole("navigation")
            .getByRole("link", { name: "專案" })
            .click();
          await page.waitForURL(origin + "/projects");
        }
      }
      await page.getByRole("link", { name: "返回首頁" }).click();
      await page.waitForURL(origin + "/");
    } else if (mode === "fragment") {
      // Let the router start, but hold the template across a native jump.
      await page.goto(origin + "/blog/first-post", {
        waitUntil: "domcontentloaded",
      });
      const link = page.locator('aside a[href="#技術選型"]');
      await link.click();
      const hash = () => decodeURIComponent(new URL(page.url()).hash);
      assert.equal(hash(), "#技術選型");
      const entries = await page.evaluate(() => history.length);
      release();
      await page.waitForLoadState();
      assert(held > 0);
      await page
        .locator('aside a[aria-current="location"][href="#技術選型"]')
        .waitFor();
      await page.waitForFunction(
        () => decodeURIComponent(location.hash) === "#技術選型",
      );
      assert.equal(await page.evaluate(() => history.length), entries);
      await page.goBack();
      await page.waitForURL(origin + "/blog/first-post");
      await page.goForward();
      await page.waitForURL(
        (url) => decodeURIComponent(url.hash) === "#技術選型",
      );
    } else {
      await page.goto(origin + "/blog", { waitUntil: "domcontentloaded" });
      const input = page.getByRole("searchbox", { name: "搜尋文章" });
      await input.click();
      await page.keyboard.type(query);
      assert.equal(await input.inputValue(), query);
      await checkContent(page, "/blog");
      await checkNav(page);
      await page.locator("#search-pending").waitFor();
      release();
      await page.waitForLoadState();
      assert(held > 0, "No application script intercepted");
      if (mode === "fail") {
        await checkContent(page, "/blog");
        assert(await page.locator("#search-pending").isVisible());
        assert.equal(await input.inputValue(), query);
      } else {
        const count = query === "QAZXQZXQZX" ? 0 : 1;
        const status = page.getByRole("status");
        await page
          .getByText("找到 " + count + " 篇文章", { exact: true })
          .waitFor();
        assert.equal(await status.textContent(), "找到 " + count + " 篇文章");
        assert.equal(await input.inputValue(), query);
        assert.equal(await page.locator(".blog-card").count(), count);
        assert.equal(
          await page.locator('.blog-card a[href="/blog/first-post"]').count(),
          count,
        );
        const clear = page.getByRole("button", { name: "清除搜尋" });
        await clear.click();
        assert(await input.evaluate((e) => e === document.activeElement));
        assert.equal(await input.inputValue(), "");
        assert.equal(await status.textContent(), "");
        await page.keyboard.type(query);
        assert.equal(await status.textContent(), "找到 " + count + " 篇文章");
        await page.keyboard.press("Escape");
        assert.equal(await input.inputValue(), "");
        assert.equal(await page.locator(".blog-card").count(), 1);
      }
    }
    assert.deepEqual(errors, []);
    console.log(browser.browserType().name(), mode, width, query ?? "", {
      held,
      errors,
    });
  } finally {
    closing = true;
    release();
    await context.close();
  }
}

for (const engine of ["chromium", "firefox", "webkit"]) {
  const browser = await pw[engine].launch();
  try {
    for (const width of [390, 320, 1280]) await run(browser, "disabled", width);
    await run(browser, "repeat", 1280);
    await run(browser, "fragment", 1280);
    await run(browser, "delay", 320, "QAZXQZXQZX");
    await run(browser, "chunk", 390, "Next.js");
    await run(browser, "fail", 320, "QAZXQZXQZX");
  } finally {
    await browser.close();
  }
}
