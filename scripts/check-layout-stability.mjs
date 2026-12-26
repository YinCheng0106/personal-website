// Run against the loopback production build with the same Playwright module
// and public fixtures as check-progressive-enhancement.mjs.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const pw = createRequire(import.meta.url)(
  process.env.PROJECT_PLAYWRIGHT_MODULE ?? "playwright",
);
const { origin } = new URL(
  process.env.PROJECT_TEST_BASE_URL ?? "http://127.0.0.1:3000",
);
assert.match(origin, /^http:\/\/127\.0\.0\.1(:\d+)?$/);

async function geometry(page, selector) {
  // WebKit can defer fonts.ready until load, which waits on our held scripts.
  await page.waitForFunction(() => document.fonts.status === "loaded");
  return page.locator(selector).evaluateAll((elements) => {
    return elements.map((el) => el.getBoundingClientRect().top);
  });
}

async function check(browser, width, height, path, reduced) {
  const context = await browser.newContext({
    serviceWorkers: "block",
    timezoneId: "Asia/Taipei",
    viewport: { width, height },
    reducedMotion: reduced ? "reduce" : "no-preference",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.name));
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  let held = 0;
  await context.routeWebSocket("**/*", (socket) => socket.close());
  await context.route("**/*", (route) => route.abort());
  await page.route("**/*", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const asset = /^\/_next\/static\/[\w./-]+\.(js|css|woff2)$/.test(
      url.pathname,
    );
    if (
      req.method() !== "GET" ||
      url.origin !== origin ||
      url.search ||
      (url.pathname !== path && !asset)
    )
      return route.abort();
    const response = await route.fetch({ maxRedirects: 0 });
    if (response.status() !== (url.pathname === "/stars" ? 404 : 200)) {
      errors.push([url.pathname, response.status()]);
      return route.abort();
    }
    if (url.pathname.endsWith(".js")) {
      held++;
      await gate;
    }
    await route.fulfill({ response });
  });
  try {
    const clock = path === "/time";
    const selector = clock
      ? "main h1, main h1 ~ p, main footer"
      : ".not-found a";
    const target = Date.parse("2027-01-01T00:00:00+08:00");
    if (clock) await page.clock.setFixedTime(target - 86400000);
    await page.goto(origin + path, { waitUntil: "commit" });
    await page.locator(selector).first().waitFor();
    if (clock) {
      assert.match(await page.locator("time").innerText(), /2027\.01\.01/);
      assert.equal(await page.locator('[role="timer"]').count(), 0);
    } else {
      assert.equal(await page.locator(".not-found h2").innerText(), "404");
      assert.equal(await page.locator(selector).getAttribute("href"), "/");
    }
    const before = await geometry(page, selector);
    assert.equal(before.length, clock ? 3 : 1);
    release();
    await page.waitForLoadState("load");
    assert(held > 0);
    await page
      .locator(clock ? '[role="timer"]' : "number-flow-react")
      .waitFor();
    const after = await geometry(page, selector);
    assert.equal(after.length, before.length);
    after.forEach((y, i) => assert(Math.abs(y - before[i]) <= 1, selector));
    if (clock) {
      const timer = page.getByRole("timer");
      assert.deepEqual(await timer.locator(":scope > span").allTextContents(), [
        "01天",
        "00時",
        "00分",
        "00秒",
      ]);
      assert(
        await timer.evaluate((el) =>
          Array.from(el.children).every(
            (unit) => unit.scrollWidth <= unit.clientWidth + 1,
          ),
        ),
      );
      for (const [offset, phase] of [
        [-10000, "FINAL_COUNTDOWN"],
        [0, "CELEBRATING"],
        [459000, "COMPLETED"],
      ]) {
        await page.clock.setFixedTime(target + offset);
        await page.evaluate(() => window.dispatchEvent(new Event("focus")));
        await page.locator(`[data-phase="${phase}"]`).waitFor();
        if (offset === -10000) assert.match(await timer.innerText(), /^10/);
        if (offset === 0)
          assert.equal(await page.locator("canvas").count(), reduced ? 0 : 1);
      }
      const replay = page.getByRole("button", {
        name: reduced ? "顯示靜態煙火" : "重播煙火",
      });
      await replay.click();
      await page.locator("canvas").waitFor();
      await page.getByRole("button").press("Enter");
      await page.locator("canvas").waitFor({ state: "detached" });
    }
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    assert.deepEqual(errors, []);
    console.log(browser.browserType().name(), path, width, height, "stable");
  } finally {
    release();
    try {
      await page.unrouteAll({ behavior: "wait" });
    } finally {
      await context.close();
    }
  }
}

for (const engine of ["chromium", "firefox", "webkit"]) {
  const browser = await pw[engine].launch();
  try {
    await check(browser, 320, 568, "/time", true);
    await check(browser, 1280, 900, "/time", false);
    await check(browser, 320, 568, "/stars", true);
    if (engine === "chromium") {
      await check(browser, 568, 320, "/time", false);
      await check(browser, 300, 740, "/time", true);
    }
  } finally {
    await browser.close();
  }
}
