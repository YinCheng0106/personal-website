// Use the loopback production server and Playwright from check-project-focus.mjs.
// Bun on PATH renders additional trusted fences in memory, never into a route.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const pw = createRequire(import.meta.url)(
  process.env.PROJECT_PLAYWRIGHT_MODULE ?? "playwright",
);
const { origin } = new URL(
  process.env.PROJECT_TEST_BASE_URL ?? "http://127.0.0.1:3000",
);
assert.match(origin, /^http:\/\/127\.0\.0\.1(:\d+)?$/);
const paths = [
  "/",
  "/projects",
  "/projects/dpip",
  "/projects/dpip/case-study",
  "/blog",
  "/blog/first-post",
  "/about",
  "/link",
  "/blog/tag",
  "/blog/category",
  "/stars",
  "/time",
];
const article = readFileSync(
  "src/contents/posts/first-post.mdx",
  "utf8",
).replaceAll("\r\n", "\n");
const published = [...article.matchAll(/^```\w*\n([\s\S]*?)\n```$/gm)].map(
  (m) => m[1],
);
assert.equal(published.length, 6);
const fixtures = JSON.parse(
  execFileSync("bun", ["--no-env-file", "scripts/render-code-fixtures.tsx"], {
    encoding: "utf8",
  }),
);

async function checkCopy(page) {
  await page.goto(origin + "/blog/first-post");
  const buttons = page.getByRole("button", { name: "複製程式碼" });
  await buttons.first().waitFor();
  assert(
    await page.evaluate(() => navigator.clipboard === window.clipboardStub),
  );
  for (const [label, expected] of [
    ["article", published],
    ["fixture", fixtures.expected],
  ]) {
    if (label === "fixture") {
      // Keep the hydrated buttons and pre refs. Replace only server-rendered code.
      await page.locator("article pre code").evaluateAll((nodes, html) => {
        const doc = new DOMParser().parseFromString(html, "text/html");
        const blocks = doc.querySelectorAll("pre code");
        if (nodes.length !== blocks.length) throw Error("fixture count");
        nodes.forEach((n, i) => n.replaceWith(blocks[i]));
      }, fixtures.html);
    }
    assert.equal(await buttons.count(), expected.length);
    for (const [i, text] of expected.entries()) {
      const btn = buttons.nth(i);
      await btn.click();
      await btn.press("Enter");
      assert.deepEqual(
        await page.evaluate(() => window.writes.splice(0)),
        [text, text],
        label + " " + i,
      );
      await btn.locator(".lucide-check").waitFor();
    }
  }
  const first = buttons.first();
  await page.evaluate(() => {
    window.pending = new Promise((resolve) => {
      window.accept = resolve;
    });
  });
  await first.press("Enter");
  await first.locator(".lucide-copy").waitFor();
  await page.evaluate(() => window.accept());
  await first.locator(".lucide-check").waitFor();
  await page.evaluate(() => {
    window.deny = true;
  });
  await first.press("Space");
  await first.locator(".lucide-copy").waitFor();
  assert.deepEqual(await page.evaluate(() => window.writes), [
    fixtures.expected[0],
    fixtures.expected[0],
  ]);
}

async function checkLink(page) {
  await page.goto(origin + "/link", { waitUntil: "domcontentloaded" });
  await page.locator('button[aria-haspopup="menu"]:enabled').waitFor();
  const links = page.locator("main.container a");
  assert.equal(await links.count(), 4);
  // Cover the cold entrance and the entire hover/press/release animation.
  await page.waitForTimeout(1400);
  await links.first().hover();
  await page.waitForTimeout(500);
  await page.mouse.down();
  await page.waitForTimeout(350);
  await page.mouse.move(1, 1);
  await page.mouse.up();
  await page.waitForTimeout(500);
  const { count, overflow, hover, press } = await page.evaluate(
    () => window.animation,
  );
  assert(count > 2 && hover && press);
  assert.equal(overflow, 0);
}

async function checkProjects(page, path, js) {
  await page.goto(origin + path);
  if (js) await page.evaluate(() => document.fonts.ready);
  const cards = page.locator(".project-link");
  assert(await cards.count());
  for (const synthetic of [false, true]) {
    const failures = await cards.evaluateAll((links, stress) => {
      const failed = [];
      for (const link of links) {
        const title = link.querySelector("h2,h3,[data-slot=card-title]");
        const summary = link.querySelector("p,[data-slot=card-description]");
        if (stress) {
          title.textContent = "台灣" + "LongName".repeat(7);
          summary.textContent = "摘要 " + "LongDescription".repeat(30);
        }
        const box = link.getBoundingClientRect();
        for (const el of [
          title,
          summary,
          link.querySelector("[data-slot=badge]"),
        ]) {
          const rect = el.getBoundingClientRect();
          if (
            !rect.width ||
            !rect.height ||
            rect.left < box.left ||
            rect.right > box.right + 1 ||
            el.scrollWidth > el.clientWidth + 1 ||
            ((el === title || el === summary) && el.scrollHeight > el.clientHeight + 1)
          )
            failed.push([link.pathname, el.tagName, "clipped"]);
        }
        if (box.right > innerWidth || link.scrollWidth > link.clientWidth + 1)
          failed.push([link.pathname, "card"]);
        if (
          innerWidth <= 390 &&
          summary.scrollHeight > summary.clientHeight + 1 &&
          summary.clientHeight <
            2 * parseFloat(getComputedStyle(summary).lineHeight) - 1
        )
          failed.push([link.pathname, "summary"]);
      }
      return failed;
    }, synthetic);
    assert.deepEqual(failures, []);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth === innerWidth,
      ),
    );
  }
}

async function checkSkip(page, key, js) {
  await page.goto(origin + "/projects", { waitUntil: "domcontentloaded" });
  // Without page JS use load for stylesheet readiness and sample synchronously.
  await page.locator('a[href="#main-content"]').waitFor({ state: "attached" });
  if (!js) await page.waitForLoadState("load");
  await page.evaluate((enabled) => {
    window.sampleSkip = (target) => {
      const r = target.getBoundingClientRect();
      const style = getComputedStyle(target);
      return {
        href: target.getAttribute("href"),
        visible:
          target === document.activeElement &&
          target.matches(":focus-visible") &&
          r.width >= 24 &&
          r.height >= 24 &&
          style.opacity === "1" &&
          parseFloat(style.outlineWidth) >= 2 &&
          target.contains(
            document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
          ),
      };
    };
    if (enabled)
      document.addEventListener(
        "focusin",
        ({ target }) => {
          requestAnimationFrame(() => {
            window.skipFrame = window.sampleSkip(target);
          });
        },
        { once: true },
      );
  }, js);
  await page.keyboard.press(key);
  // Without page JS, inspect the active element directly after the key.
  const result = js
    ? await (await page.waitForFunction(() => window.skipFrame)).jsonValue()
    : await page.evaluate(() => window.sampleSkip(document.activeElement));
  assert.deepEqual(result, { href: "#main-content", visible: true });
  const focused = page.locator(":focus");
  await page.keyboard.press("Enter");
  await page.waitForURL(origin + "/projects#main-content");
  assert(
    await focused.evaluate(
      (el) =>
        el.matches("main#main-content") && el.getBoundingClientRect().top >= 95,
    ),
  );
  await page.keyboard.press(key);
  assert(
    await page
      .locator(".project-link")
      .first()
      .evaluate((el) => el === document.activeElement),
  );
}

for (const engine of ["chromium", "firefox", "webkit"]) {
  const browser = await pw[engine].launch();
  const key =
    engine === "webkit" && process.platform === "darwin" ? "Alt+Tab" : "Tab";
  try {
    for (const [width, js] of [
      [1280, true],
      [390, true],
      [320, true],
      [320, false],
    ]) {
      const ctx = await browser.newContext({
        viewport: { width, height: 900 },
        serviceWorkers: "block",
        colorScheme: width === 390 ? "dark" : "light",
        reducedMotion: width === 320 ? "reduce" : "no-preference",
        javaScriptEnabled: js,
      });
      const errors = [];
      await ctx.routeWebSocket("**/*", (socket) => socket.close());
      let closing = false;
      async function intercept(route) {
        const req = route.request(),
          u = new URL(req.url());
        if (
          req.method() !== "GET" ||
          u.origin !== origin ||
          (!paths.includes(u.pathname) &&
            !/^\/_next\/static\/[\w./-]+\.(js|css|woff2)$/.test(u.pathname))
        )
          return route.abort();
        const res = await route.fetch({ maxRedirects: 0 });
        if (
          res.status() !== 200 &&
          !(u.pathname === "/stars" && res.status() === 404)
        ) {
          errors.push([u.pathname, res.status()]);
          return route.abort();
        }
        await route.fulfill({ response: res });
      }
      await ctx.route("**/*", async (route) => {
        try {
          if (closing) await route.abort();
          else await intercept(route);
        } catch (error) {
          if (!closing) throw error;
        }
      });
      try {
        const page = await ctx.newPage();
        page.setDefaultTimeout(6000);
        page.on("pageerror", (e) => errors.push(e.message));
        await page.addInitScript(() => {
          window.writes = [];
          Object.defineProperty(navigator, "clipboard", {
            value: (window.clipboardStub = {
              writeText: async (text) => {
                window.writes.push(text);
                if (window.deny) throw Error("clipboard denied");
                await window.pending;
              },
            }),
          });
          if (location.pathname !== "/link") return;
          const sample = (window.animation = {
            count: 0,
            overflow: 0,
            hover: false,
            press: false,
          });
          requestAnimationFrame(function frame() {
            const el = document.querySelector("main [data-focus-entrance]");
            if (el) {
              sample.count++;
              sample.overflow = Math.max(
                sample.overflow,
                document.documentElement.scrollWidth - innerWidth,
              );
              const scale = new DOMMatrix(
                getComputedStyle(el).transform === "none"
                  ? undefined
                  : getComputedStyle(el).transform,
              ).a;
              sample.hover ||= scale > 1;
              sample.press ||= scale < 1;
            }
            requestAnimationFrame(frame);
          });
        });
        // Keep cross-document checks independent of rapid navigation. WebKit
        // can report canceled prefetches as page errors during replacement.
        async function settle() {
          if (engine === "webkit" && js)
            await page.waitForLoadState("networkidle");
        }
        await checkSkip(page, key, js);
        await settle();
        if (js) {
          await checkCopy(page);
          await settle();
          await checkLink(page);
          await settle();
        }
        for (const path of ["/", "/projects"]) {
          await checkProjects(page, path, js);
          await settle();
        }
        if (width === 1280)
          for (const path of paths) {
            await page.goto(origin + path);
            assert.equal(await page.locator("main").count(), 1, path);
            assert.equal(await page.getByRole("main").count(), 1, path);
            await settle();
          }
      } finally {
        closing = true;
        await ctx.close();
      }
      assert.deepEqual(errors, []);
      console.log(engine, width, js ? "JS" : "no JS", "content quality passed");
    }
  } finally {
    await browser.close();
  }
}
