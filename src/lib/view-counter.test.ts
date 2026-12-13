import { expect, mock, spyOn, test } from "bun:test";
import { getAllPostsMeta } from "./posts";
import { articleManifest, parseArticleManifest } from "./article-manifest.mjs";

mock.module("server-only", () => ({}));
const { createRedis } = await import("./redis");
const { createViewHandler } = await import("./view-counter");

const slug = "first-post";
const get = new Request("https://example.org/");
const post = new Request(get, { method: "POST" });
function fixture(value: unknown) {
  return {
    get: mock(async () => value),
    eval: mock(async () => value),
  };
}

async function check(res: Response, status: number, body: unknown) {
  expect(res.status).toBe(status);
  expect(res.headers.get("cache-control")).toBe("private, no-store");
  expect(await res.json()).toEqual(body);
}

test("the canonical inventory supports every published slug and excludes drafts even outside production", async () => {
  const store = fixture(null);
  const handle = createViewHandler(() => store);
  for (const article of parseArticleManifest(
    articleManifest(getAllPostsMeta()),
  )) {
    await check(await handle(get, article), 200, { views: 0 });
    expect(store.get).toHaveBeenCalledWith(`views:${article}`);
  }
  const inventory = parseArticleManifest(
    articleManifest([
      { slug, draft: false },
      { slug: "draft", draft: true },
    ]),
  );
  expect([...inventory]).toEqual([slug]);
  const connect = mock(() => store);
  const allowed = mock((key: string) => inventory.has(key));
  const route = createViewHandler(connect, allowed);
  for (const request of [get, post]) {
    for (const key of [
      "",
      "a".repeat(97),
      "First-post",
      "x.y",
      "x/y",
      "../x",
      "%2f",
      "a--b",
      "first-post\n",
      "x:y",
      "a\\b",
      "中文",
    ]) {
      await check(await route(request, key), 404, { error: "not_found" });
    }
  }
  expect(allowed).not.toHaveBeenCalled();
  for (const key of ["draft", "unknown", "first", "first-post-2"]) {
    for (const request of [get, post]) {
      await check(await route(request, key), 404, { error: "not_found" });
    }
  }
  expect(connect).not.toHaveBeenCalled();
});

test("foreign browser writes are rejected before storage, missing headers still require the limiter", async () => {
  const store = fixture([1, 42]);
  const connect = mock(() => store);
  const handle = createViewHandler(connect);
  for (const headers of [
    new Headers({ origin: "null" }),
    new Headers({ origin: "https://other.example" }),
    new Headers({ "sec-fetch-site": "same-site" }),
  ]) {
    await check(await handle(new Request(post, { headers }), slug), 403, {
      error: "forbidden",
    });
  }
  expect(connect).not.toHaveBeenCalled();
  await check(await handle(post, slug), 200, { views: 42 });
  expect(store.eval).toHaveBeenCalledTimes(1);
  expect(store.eval).toHaveBeenCalledWith(
    expect.any(String),
    expect.arrayContaining(["views:first-post"]),
    expect.any(Array),
  );
});

test("uses the browser host when Next normalizes loopback in the request URL", async () => {
  const store = fixture([1, 1]);
  const handle = createViewHandler(() => store);
  const request = (origin: string) =>
    new Request("http://localhost:3000/", {
      method: "POST",
      headers: {
        host: "127.0.0.1:3000",
        origin,
        "sec-fetch-site": "same-origin",
      },
    });
  expect((await handle(request("http://127.0.0.1:3000"), slug)).status).toBe(
    200,
  );
  expect((await handle(request("http://127.0.0.1:3001"), slug)).status).toBe(
    403,
  );
  expect(store.eval).toHaveBeenCalledTimes(1);
});

test("missing and zero counters are distinct from a disabled or unavailable store", async () => {
  for (const raw of [null, "0", "43", "9007199254740991"]) {
    await check(await createViewHandler(() => fixture(raw))(get, slug), 200, {
      views: Number(raw),
    });
  }
  for (const request of [get, post]) {
    await check(await createViewHandler(() => null)(request, slug), 503, {
      error: "disabled",
    });
    await check(
      await createViewHandler(() => {
        throw Error("secret");
      })(request, slug),
      503,
      { error: "unavailable" },
    );
  }
});

test("malformed backend values never become counts or retry intervals", async () => {
  for (const value of [
    undefined,
    false,
    {},
    [],
    "null",
    "-1",
    "01",
    "1.5",
    "1e2",
    "9007199254740992",
    NaN,
  ]) {
    await check(await createViewHandler(() => fixture(value))(get, slug), 502, {
      error: "invalid_response",
    });
  }
  for (const value of [
    null,
    "7",
    [1],
    [1, 0],
    [1, -1],
    [1, 2.1],
    [1, "2"],
    [1, 2 ** 53],
    [0, 0],
    [0, 60001],
    [-1, 0],
    [2, 1],
    [1, 2, 3],
  ]) {
    await check(
      await createViewHandler(() => fixture(value))(post, slug),
      502,
      { error: "invalid_response" },
    );
  }
  const res = await createViewHandler(() => fixture([0, 1001]))(post, slug);
  await check(res, 429, { error: "rate_limited" });
  expect(res.headers.get("retry-after")).toBe("2");
});

test("per-instance request budgets shed reads and writes separately without caching", async () => {
  let now = 0;
  const store = { get: fixture("0").get, eval: fixture([1, 1]).eval };
  const handle = createViewHandler(
    () => store,
    undefined,
    () => now,
  );
  for (const [request, limit] of [
    [get, 60],
    [post, 30],
  ] as const) {
    for (let i = 0; i < limit; i++)
      expect((await handle(request, slug)).status).toBe(200);
    const res = await handle(request, slug);
    expect(res.headers.get("retry-after")).toBe("10");
    expect(res.status).toBe(429);
  }
  expect(store.get).toHaveBeenCalledTimes(60);
  expect(store.eval).toHaveBeenCalledTimes(30);
  now = 10000;
  expect((await handle(get, slug)).status).toBe(200);
  expect((await handle(post, slug)).status).toBe(200);
});

test("the installed SDK makes one attempt even on an ambiguous write", async () => {
  const store = createRedis("http://127.0.0.1:1", "test-only");
  const handle = createViewHandler(() => store);
  const transport = spyOn(globalThis, "fetch");
  try {
    transport.mockRejectedValue(new Error("sensitive"));
    await check(await handle(post, slug), 503, { error: "unavailable" });
    expect(transport).toHaveBeenCalledTimes(1);
    expect(transport.mock.calls[0][1]?.signal).toBeDefined();
    transport.mockRejectedValue(new DOMException("sensitive", "TimeoutError"));
    await check(await handle(get, slug), 504, { error: "timeout" });
    await check(await handle(post, slug), 504, { error: "timeout" });
    expect(transport).toHaveBeenCalledTimes(3);
    transport.mockResolvedValueOnce(new Response("not json"));
    await check(await handle(post, slug), 502, { error: "invalid_response" });
    transport.mockResolvedValueOnce(Response.json({ result: "null" }));
    await check(await handle(get, slug), 502, { error: "invalid_response" });
    transport.mockResolvedValueOnce(Response.json({ result: "0" }));
    await check(await handle(get, slug), 200, { views: 0 });
  } finally {
    transport.mockRestore();
  }
});
