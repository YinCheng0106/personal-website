// Run like check-project-focus.mjs against a loopback production build.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const pw = createRequire(import.meta.url)(
  process.env.PROJECT_PLAYWRIGHT_MODULE ?? "playwright",
);
const { origin } = new URL(
  process.env.PROJECT_TEST_BASE_URL ?? "http://127.0.0.1:3000",
);
assert.match(origin, /^http:\/\/127\.0\.0\.1(:\d+)?$/);
const selector = '.hero-actions a, a[aria-label="前往我的專案"]';

// Sample the whole 1.5s bounce, including the transparent part of the link.
function measure({ selector, animate }) {
  const links = [...document.querySelectorAll(selector)];
  const frame = () => {
    const [project, about, arrow] = links.map((link) =>
      link.getBoundingClientRect(),
    );
    return {
      gap: arrow.top - Math.max(project.bottom, about.bottom),
      offset: new DOMMatrix(getComputedStyle(links[2].parentElement).transform)
        .m42,
      overflow: document.documentElement.scrollWidth - innerWidth,
    };
  };
  const frames = [frame()];
  if (!animate) return frames;
  return new Promise((resolve) => {
    const start = performance.now();
    requestAnimationFrame(function tick(time) {
      frames.push(frame());
      if (time - start < 1600) requestAnimationFrame(tick);
      else resolve(frames);
    });
  });
}

// Radix restores focus after the exit animation. A link activated during
// that animation must keep its own navigation and sequential focus target.
async function checkThemeNavigation(page) {
  const toggle = page.getByRole("button", { name: "切換主題" });
  await toggle.click();
  await page.getByRole("menu").waitFor();
  await page.keyboard.press("Escape");
  await page.waitForFunction(() =>
    document.activeElement?.matches('button[aria-haspopup="menu"]'),
  );

  // Keep the race window open without changing native scroll behavior.
  await page.addStyleTag({
    content:
      '[role="menu"][data-state="closed"] { animation-duration: 600ms !important }',
  });
  await toggle.click();
  await page.getByRole("menuitem", { name: "深色" }).click();
  const link = page.locator('.hero-actions a[href="#projects"]');
  await link.evaluate((el) => {
    el.addEventListener("click", () => {
      window.clickedDuringExit = !!document.querySelector(
        '[role="menu"][data-state="closed"]',
      );
    });
  });
  await link.click();
  assert(await page.evaluate(() => window.clickedDuringExit));
  await page.locator('[role="menu"]').waitFor({ state: "detached" });
  await page.waitForURL(origin + "/#projects");
  await page.waitForFunction(
    () =>
      Math.abs(
        document.querySelector("#projects").getBoundingClientRect().top - 96,
      ) <= 1,
  );
  await page.evaluate(() => {
    document.addEventListener(
      "focusin",
      ({ target }) => {
        requestAnimationFrame(() => {
          const style = getComputedStyle(target);
          const box = target.getBoundingClientRect();
          window.nextStop = {
            href: target.getAttribute("href"),
            focused:
              target.matches(":focus-visible") && style.outlineStyle !== "none",
            exposed: target.contains(
              document.elementFromPoint(box.x + box.width / 2, box.y + 8),
            ),
          };
        });
      },
      { once: true, capture: true },
    );
  });
  await page.keyboard.press("Tab");
  await page.waitForFunction(() => window.nextStop);
  assert.deepEqual(await page.evaluate(() => window.nextStop), {
    href: "/projects/dpip",
    focused: true,
    exposed: true,
  });
}

async function check(browser, width, height, mode, index = 1) {
  const engine = browser.browserType().name();
  const enabled = mode !== "disabled";
  const context = await browser.newContext({
    viewport: { width, height },
    javaScriptEnabled: enabled,
    reducedMotion: "no-preference",
    serviceWorkers: "block",
  });
  let closing = false;
  await context.routeWebSocket("**/*", (socket) => socket.close());
  await context.route("**/*", async (route) => {
    const request = route.request(),
      url = new URL(request.url());
    try {
      if (
        closing ||
        request.method() !== "GET" ||
        url.origin !== origin ||
        !/^\/(?:about|_next\/static\/[\w./-]+\.(?:js|css|woff2))?$/.test(
          url.pathname,
        )
      )
        return await route.abort();
      const response = await route.fetch({ maxRedirects: 0 });
      if (response.status() !== 200) return await route.abort();
      await route.fulfill({ response });
    } catch (error) {
      if (!closing) throw error;
    }
  });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    await page.goto(origin + "/");
    if (enabled)
      await page.locator('button[aria-haspopup="menu"]:enabled').waitFor();
    if (mode === "theme") {
      await checkThemeNavigation(page);
      console.log(engine, "theme exit navigation passed");
      return;
    }
    const links = page.locator(selector),
      link = links.nth(index);
    assert.deepEqual(
      await links.evaluateAll((nodes) =>
        nodes.map((n) => n.getAttribute("href")),
      ),
      ["#projects", "/about", "#projects"],
    );
    const frames = await page.evaluate(measure, {
      selector,
      animate: enabled && mode === "pointer" && index === 1,
    });
    const gap = Math.min(...frames.map((f) => f.gap));
    const href = index === 1 ? "/about" : "/#projects";
    let hits;
    if (mode === "keyboard") {
      const tab =
        engine === "webkit" && process.platform === "darwin"
          ? "Alt+Tab"
          : "Tab";
      await page.keyboard.press(tab);
      assert.equal(
        await page.locator(":focus").getAttribute("href"),
        "#main-content",
      );
      for (
        let i = 0;
        i < 20 &&
        !(await links.first().evaluate((n) => n === document.activeElement));
        i++
      )
        await page.keyboard.press(tab);
      for (let i = 0; i <= index; i++) {
        if (i) await page.keyboard.press(tab);
        assert(
          await links.nth(i).evaluate((n) => n === document.activeElement),
        );
      }
      await page.keyboard.press("Enter");
    } else {
      // Keep the original scroll position whenever the control is in view.
      const { x, y, owners } = await link.evaluate((n) => {
        let box = n.getBoundingClientRect();
        if (box.bottom > innerHeight || box.top < 96) {
          n.scrollIntoView({ behavior: "instant", block: "center" });
          box = n.getBoundingClientRect();
        }
        const { left, top, width, height } = box;
        return {
          x: left + width / 2,
          y: top + height / 2,
          owners: [4, width / 2, width - 4].flatMap((dx) =>
            [4, height / 2, height - 4].map(
              (dy) =>
                document.elementFromPoint(left + dx, top + dy)?.closest("a") ===
                n,
            ),
          ),
        };
      });
      hits = owners;
      await page.mouse.click(x, y);
    }
    await page.waitForURL(
      (u) => u.pathname === "/about" || u.hash === "#projects",
      { waitUntil: "commit" },
    );
    console.log(engine, width, height, mode, index, {
      gap,
      hits,
      frames: frames.length,
      destination: page.url(),
    });
    assert.equal(page.url(), origin + href);
    assert(gap >= 0 && frames.every((f) => f.overflow <= 0));
    if (hits) assert(hits.every(Boolean));
    if (enabled && mode === "pointer" && index === 1) {
      const offsets = frames.map((f) => f.offset);
      assert(Math.min(...offsets) < 1 && Math.max(...offsets) > 9);
    }
  } finally {
    closing = true;
    await context.close();
  }
}

const failures = [];
for (const engine of ["chromium", "firefox", "webkit"]) {
  const browser = await pw[engine].launch();
  try {
    const cases = [
      [320, 568, "pointer"],
      [320, 650, "pointer"],
      [320, 568, "disabled"],
      [320, 568, "keyboard"],
    ];
    if (engine === "chromium") {
      for (const height of [719, 720, 721])
        cases.push([320, height, "pointer"]);
      cases.push(
        [568, 320, "pointer"],
        [375, 667, "pointer"],
        [390, 844, "pointer"],
        [1280, 900, "pointer"],
        [1280, 900, "theme"],
        [320, 568, "pointer", 0],
        [320, 568, "pointer", 2],
      );
    }
    for (const args of cases) {
      try {
        await check(browser, ...args);
      } catch (error) {
        console.error(engine, args, error);
        failures.push(error);
      }
    }
  } finally {
    await browser.close();
  }
}
assert.equal(failures.length, 0);
