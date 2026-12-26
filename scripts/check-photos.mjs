// Run against PHOTOS_FIXTURES=sample in a local production build.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const pw = require(process.env.PROJECT_PLAYWRIGHT_MODULE ?? "playwright");
const base = process.env.PROJECT_TEST_BASE_URL ?? "http://127.0.0.1:3000";
assert.match(base, /^http:\/\/127\.0\.0\.1:\d+$/);
const photos = base + "/photos";
const output = process.env.PHOTO_EVIDENCE;
const widths = [320, 375, 390, 768, 1280, 1440];
let failed = 0;
async function pageFor(browser, width, options = {}) {
  const page = await browser.newPage({
    viewport: {
      width,
      height:
        width <= 375 ? 667 : width === 390 ? 844 : width === 768 ? 1024 : 900,
    },
    reducedMotion: "reduce",
    colorScheme: "light",
    serviceWorkers: "block",
    ...options,
  });
  page.setDefaultTimeout(8000);
  await page.routeWebSocket("**/*", (ws) => ws.close());
  await page.route("**/*", async (route) => {
    const req = route.request(),
      u = new URL(req.url());
    if (
      u.origin !== base ||
      req.method() !== "GET" ||
      !/^\/(?:$|photos(?:\/sample\/[\w-]+\.webp)?$|blog$|about$|_next\/static\/)/.test(
        u.pathname,
      )
    )
      return route.abort();
    return route.continue();
  });
  return page;
}
async function ready(page) {
  await page.locator('main a[href^="#p-"]').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}
async function modal(page, name) {
  await page.waitForFunction(
    (n) =>
      location.hash === "#p-sample-" + n &&
      document.querySelector("dialog[open] img")?.currentSrc.includes(n + "-"),
    name,
  );
  await page.locator("dialog img").evaluate((i) => i.decode());
  assert(
    await page.evaluate(() => {
      const r = document.querySelector("dialog img").getBoundingClientRect();
      return (
        r.width > 20 &&
        r.height > 20 &&
        r.left >= 0 &&
        r.top >= 0 &&
        r.right <= innerWidth + 1 &&
        r.bottom <= innerHeight + 1 &&
        document.activeElement.closest("dialog") !== null &&
        document.documentElement.style.overflow === "hidden"
      );
    }),
  );
}
async function audit(page) {
  await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
  const result = await page.evaluate(async () =>
    (await window.axe.run()).violations.map((v) => [
      v.id,
      v.nodes.map((n) => n.target),
    ]),
  );
  assert.deepEqual(result, []);
}
async function check(page, width, engine) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(photos);
  await ready(page);
  const shot = async (name) => {
    if (output && engine === "chromium")
      await page.screenshot({
        path: join(output, `${name}-${width}.jpg`),
        quality: 90,
      });
  };
  const gallery = page.locator("main a[data-photo]");
  assert.equal(await gallery.count(), 9);
  assert.equal(
    await page
      .locator('nav a[aria-current="page"]:visible')
      .getAttribute("href"),
    "/photos",
  );
  const boxes = await gallery.evaluateAll((items) =>
    items.map((a) => {
      const r = a.getBoundingClientRect(),
        img = a.querySelector("img");
      return {
        x: r.x,
        y: r.y,
        w: r.width,
        h: r.height,
        ratio: img.width / img.height,
        aspect: +img.getAttribute("width") / +img.getAttribute("height"),
        fit: getComputedStyle(img).objectFit,
      };
    }),
  );
  for (const [i, r] of boxes.entries()) {
    assert.equal(r.fit, "contain");
    assert(
      Math.abs(r.w - r.aspect * r.h) < 1 &&
        Math.abs(r.ratio - r.aspect) < 0.025,
    );
    assert(r.x >= 0 && r.x + r.w <= width + 0.1);
    const prev = boxes[i - 1];
    if (!prev) continue;
    if (Math.abs(r.y - prev.y) < 0.1) {
      assert(
        width >= 768 &&
          Math.abs(r.h - prev.h) < 1 &&
          Math.abs(r.x - prev.x - prev.w - 12) < 1,
      );
    } else
      assert(Math.abs(r.y - prev.y - prev.h - (width < 768 ? 14 : 12)) < 1);
  }
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    width,
  );
  await page.evaluate(() =>
    Promise.all(
      [...document.querySelectorAll("main img")]
        .filter((i) => i.getBoundingClientRect().top < innerHeight)
        .map((i) => i.decode()),
    ),
  );
  await shot("light");
  if (width === 390 || width === 1280) await audit(page);
  const key =
    engine === "webkit" && process.platform === "darwin" ? "Alt+Tab" : "Tab";
  await page.evaluate(() => document.getElementById("main-content").focus());
  await page.evaluate(() =>
    document.addEventListener(
      "focusin",
      (e) =>
        requestAnimationFrame(() => {
          window.firstOutline = getComputedStyle(e.target).outlineWidth;
        }),
      { once: true },
    ),
  );
  await page.keyboard.press(key);
  await page.waitForFunction(() => !!window.firstOutline);
  assert.deepEqual(
    await page.evaluate(() => [
      document.activeElement.dataset.photo,
      parseFloat(window.firstOutline) >= 2,
    ]),
    ["sample-sound", true],
  );
  await page.keyboard.press(key);
  assert(await gallery.nth(1).evaluate((a) => a === document.activeElement));
  const before = await page.evaluate(() => [scrollY, history.length]);
  await page.keyboard.press("Enter");
  await modal(page, "tower");
  assert.equal(
    await page.evaluate(() => document.activeElement.ariaLabel),
    "關閉照片",
  );
  await shot("viewer");
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press(key);
    assert(
      await page.evaluate(() => !!document.activeElement.closest("dialog")),
    );
  }
  await page.keyboard.press("ArrowRight");
  await modal(page, "ridge");
  await shot("step");
  await page.keyboard.press("ArrowLeft");
  await modal(page, "tower");
  await page.getByRole("button", { name: "下一張照片" }).click();
  await modal(page, "ridge");
  assert.equal(await page.evaluate(() => history.length), before[1] + 1);
  if (width === 390) await audit(page);
  await page.goBack();
  await page.locator("dialog").waitFor({ state: "detached" });
  assert.equal(page.url(), photos);
  assert(
    await gallery.nth(1).evaluate((a) => a === document.activeElement),
    "opener focus",
  );
  assert(
    Math.abs((await page.evaluate(() => scrollY)) - before[0]) <= 1,
    "scroll restoration",
  );
  await page.goForward();
  await modal(page, "ridge");
  await page.keyboard.press("Escape");
  await page.waitForURL(photos);
  await page.locator("dialog").waitFor({ state: "detached" });
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await page.locator('header [aria-haspopup="menu"]').click();
  await page.getByRole("menuitem", { name: "深色" }).click();
  await page.waitForFunction(() =>
    document.documentElement.classList.contains("dark"),
  );
  await page.waitForTimeout(250);
  await shot("dark");
  assert.deepEqual(errors, []);
  return boxes;
}
async function extras(browser, engine) {
  const p = await pageFor(browser, 390);
  await p.goto(photos + "#p-sample-pass");
  await modal(p, "pass");
  await p.reload();
  await modal(p, "pass");
  await p.locator('button[aria-label="關閉照片"]').click();
  await p.waitForURL(photos);
  await p.goto(photos + "#p-removed");
  await p.getByText(/這張照片未開放/).waitFor();
  await p.goto(base + "/blog");
  await p.getByRole("searchbox").fill("zzzzzz");
  await p.getByRole("button", { name: "清除搜尋" }).click();
  await p.locator('nav a[href="/photos"]:visible').click();
  await ready(p);
  await p.locator("main a").first().click();
  await modal(p, "sound");
  await p.keyboard.press("ArrowLeft");
  await modal(p, "sound");
  assert(await p.locator('button[aria-label="上一張照片"]').isDisabled());
  await p.evaluate(() => {
    const stage = document.querySelector("dialog img");
    for (const [event, x] of [
      ["pointerdown", 250],
      ["pointerup", 50],
    ])
      stage.dispatchEvent(
        new PointerEvent(event, {
          pointerType: "touch",
          isPrimary: true,
          pointerId: 2,
          clientX: x,
          clientY: 80,
          bubbles: true,
        }),
      );
  });
  await modal(p, "tower");
  await p.keyboard.press("Escape");
  await p.waitForURL(photos);
  await p.goBack();
  await p.waitForURL(base + "/blog");
  await p.goto(photos + "#p-sample-city");
  await modal(p, "city");
  assert(await p.locator('button[aria-label="下一張照片"]').isDisabled());
  await p
    .locator("dialog img")
    .locator("..")
    .click({ position: { x: 1, y: 1 } });
  await p.waitForURL(photos);
  await p.context().close();
  const failure = await pageFor(browser, 390);
  let blocked = 0;
  await failure.route("**/photos/sample/sound-*", (r) => {
    blocked++;
    return r.fulfill({ status: 404, body: "missing" });
  });
  await failure.goto(photos);
  await failure.getByRole("button", { name: "重試" }).waitFor();
  assert(blocked > 0);
  await failure.unroute("**/photos/sample/sound-*");
  await failure.getByRole("button", { name: "重試" }).click();
  await failure
    .locator('[data-photo="sample-sound"] img')
    .evaluate((i) => i.decode());
  if (engine === "chromium") {
    await failure.emulateMedia({ forcedColors: "active" });
    await failure.locator('[data-photo="sample-sound"]').focus();
    await failure.keyboard.press("Enter");
    await modal(failure, "sound");
    if (output) await failure.screenshot({ path: join(output, "forced.png") });
  }
  await failure.context().close();
  const bare = await pageFor(browser, 390, { javaScriptEnabled: false });
  await bare.goto(photos);
  assert.equal(await bare.locator("main img").count(), 9);
  await bare.locator("main a").first().click();
  await bare.waitForURL(/sound-2400.webp$/);
  await bare.goBack();
  await bare.waitForURL(photos);
  await bare.context().close();
}
for (const engine of ["chromium", "firefox", "webkit"]) {
  const browser = await pw[engine].launch();
  console.log(engine, browser.version());
  try {
    for (const width of widths) {
      const page = await pageFor(browser, width);
      try {
        const boxes = await check(page, width, engine);
        console.log(
          "PASS",
          engine,
          width,
          JSON.stringify(boxes.map((r) => [r.x, r.y, r.w, r.h])),
        );
      } catch (e) {
        failed++;
        console.error("FAIL", engine, width, e.stack);
      } finally {
        await page.context().close();
      }
    }
    try {
      await extras(browser, engine);
      console.log("PASS", engine, "extras");
    } catch (e) {
      failed++;
      console.error("FAIL", engine, "extras", e.stack);
    }
  } finally {
    await browser.close();
  }
}
if (failed) process.exitCode = 1;
