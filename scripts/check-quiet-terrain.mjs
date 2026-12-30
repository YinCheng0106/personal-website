// Run with the same external Playwright and local build as check-hero-interaction.mjs.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";

const pw = createRequire(import.meta.url)(
  process.env.PROJECT_PLAYWRIGHT_MODULE ?? "playwright",
);
const { origin } = new URL(
  process.env.PROJECT_TEST_BASE_URL ?? "http://127.0.0.1:3000",
);
assert.match(origin, /^http:\/\/127\.0\.0\.1(:\d+)?$/);

async function check(browser) {
  const page = await browser.newPage({
    colorScheme: "light",
    reducedMotion: "no-preference",
    timezoneId: "America/Los_Angeles",
    serviceWorkers: "block",
    viewport: { width: 1280, height: 900 },
  });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" || /hydration/i.test(m.text()))
      errors.push(m.text());
  });
  await page.routeWebSocket("**/*", (ws) => ws.close());
  await page.route("**/*", (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (
      url.origin === origin &&
      req.method() === "GET" &&
      !/^\/(api|_vercel)\//.test(url.pathname)
    )
      return route.continue();
    return route.fulfill({
      json: {},
      headers: { "Access-Control-Allow-Origin": "*" },
    });
  });

  // Record even short animations that could finish before the assertion.
  await page.addInitScript(() => {
    window.fades = [];
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      const animation = animate.apply(this, args);
      if (this.closest("[data-terrain]"))
        window.fades.push(animation.effect.getTiming().duration);
      return animation;
    };
  });
  const layer = page.locator("[data-terrain]");
  const geometry = async () =>
    createHash("sha256")
      .update(
        await layer.evaluate((el) =>
          [...el.querySelectorAll("path")]
            .map((p) => p.getAttribute("d"))
            .join("|"),
        ),
      )
      .digest("hex");
  const toggle = page.getByRole("button", { name: "切換主題" });
  const choose = async (name) => {
    await toggle.click();
    await page.getByRole("menuitem", { name }).click();
    await page.locator('[role="menu"]').waitFor({ state: "detached" });
  };
  const theme = async (value) =>
    page.waitForFunction(
      (v) => document.documentElement.classList.contains(v),
      value,
    );
  const fades = () => page.evaluate(() => window.fades);
  await page.clock.setFixedTime(new Date("2026-12-30T15:59:59Z"));
  await page.goto(origin);
  await layer.waitFor();
  const original = await geometry();
  assert.equal(
    original,
    "0e981ae43734edc02f8b4baa8b566882f0213685b9bf1481dd113c26481b4e81",
  );
  assert(
    await layer.evaluate(
      (e) =>
        e.inert &&
        e.getAttribute("aria-hidden") === "true" &&
        e.querySelector("svg").getAttribute("focusable") === "false" &&
        [e, ...e.querySelectorAll("*")].every(
          (x) => x.tabIndex < 0 && getComputedStyle(x).pointerEvents === "none",
        ),
    ),
  );
  const first = await layer.locator("path").first().elementHandle();
  await page.clock.setFixedTime(new Date("2026-12-30T16:00:00Z"));
  for (const width of [
    320, 359, 360, 390, 639, 640, 768, 1100, 1101, 1280, 1440,
  ]) {
    await page.setViewportSize({ width, height: 900 });
    assert.equal(await layer.isVisible(), width >= 360);
    if (width < 360) continue;
    const mobile = width < 640,
      compact = width <= 1100;
    const ink = mobile ? 0.61 : compact ? 0.8 : 1;
    const [opacity, paths, center, overflow] = await layer.evaluate((e) => {
      const svg = e.querySelector("svg"),
        r = svg.getBoundingClientRect();
      return [
        Number(getComputedStyle(svg).opacity),
        [...svg.children].filter((p) => getComputedStyle(p).display !== "none")
          .length,
        (r.left + r.width / 2) / innerWidth,
        document.documentElement.scrollWidth - innerWidth,
      ];
    });
    assert(Math.abs(opacity - 0.19 * ink) < 0.00001);
    assert.equal(paths, mobile ? 9 : 18);
    assert(Math.abs(center - (compact ? 0.82 : 0.84)) < 0.001);
    assert.equal(overflow, 0);
  }
  await page.setViewportSize({ width: 1280, height: 579 });
  assert.equal(await layer.isVisible(), false);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ forcedColors: "active" });
  const forced = await page.evaluate(
    () => matchMedia("(forced-colors: active)").matches,
  );
  if (forced) assert.equal(await layer.isVisible(), false);
  await page.emulateMedia({ forcedColors: "none" });
  await choose("深色");
  await theme("dark");
  assert.deepEqual(await fades(), [185]);
  assert.equal(
    await layer.locator("svg").evaluate((s) => getComputedStyle(s).opacity),
    "0.25",
  );

  await toggle.focus();
  await page.keyboard.press("ArrowDown");
  await page.getByRole("menuitem", { name: "淺色" }).waitFor();
  await page.keyboard.press("Home");
  await page.keyboard.press("Enter");
  await theme("light");
  await page.locator('[role="menu"]').waitFor({ state: "detached" });
  assert.deepEqual(await fades(), [185]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await choose("深色");
  await theme("dark");
  assert.deepEqual(await fades(), [185]);
  await choose("系統");
  await theme("light");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  for (const colorScheme of ["dark", "light", "dark", "light", "dark"]) {
    await page.emulateMedia({ colorScheme });
    await theme(colorScheme);
  }
  await page.waitForFunction(
    () => !document.querySelector("[data-terrain] svg").getAnimations().length,
  );
  assert.deepEqual(await fades(), Array(6).fill(185));
  assert.equal(await geometry(), original);
  assert(
    await first.evaluate(
      (el) => el === document.querySelector("[data-terrain] path"),
    ),
  );
  assert.equal(await layer.getAttribute("data-terrain"), "2026-12-30");

  await page.evaluate(() => {
    window.sameDocument = true;
  });
  await page.locator('.hero-actions a[href="/about"]').click();
  await page.waitForURL(origin + "/about");
  await layer.waitFor({ state: "detached" });
  await page.locator('header a[href="/"]').click();
  await page.locator('[data-terrain="2026-12-31"]').waitFor();
  assert(await page.evaluate(() => window.sameDocument));
  const next = await geometry();
  assert.notEqual(next, original);
  await choose("淺色");
  await page.reload();
  await layer.waitFor();
  assert.equal(await geometry(), next);
  await theme("light");
  assert.equal(
    await page.evaluate(() => localStorage.getItem("theme")),
    "light",
  );
  assert.deepEqual(errors, []);
  if (browser.browserType().name() === "chromium") {
    // Use the built filename to interrupt only the optional drawing request.
    const chunks = ".next/static/chunks/";
    const drawing = readdirSync(chunks).find(
      (file) =>
        file.endsWith(".js") &&
        readFileSync(chunks + file, "utf8").includes("data-terrain"),
    );
    assert(drawing);
    const url = origin + "/_next/static/chunks/" + drawing;
    let requests = 0;
    await page.route(url, (route) => {
      requests++;
      return route.abort();
    });
    await page.goto(origin + "/about");
    await page.waitForLoadState("networkidle");
    assert.equal(requests, 0, "homepage prefetch loaded the drawing");
    await page.goto(origin);
    await page.waitForLoadState("networkidle");
    assert(requests > 0);
    assert.equal(await layer.count(), 0);
    assert.equal(await page.locator("h1").innerText(), "YinCheng");
    await page.locator('.hero-actions a[href="/about"]').click();
    await page.waitForURL(origin + "/about");
  }
  console.log(browser.browserType().name(), browser.version(), "passed", {
    forced,
  });
}

for (const engine of ["chromium", "firefox", "webkit"]) {
  const browser = await pw[engine].launch();
  try {
    await check(browser);
  } finally {
    await browser.close();
  }
}
