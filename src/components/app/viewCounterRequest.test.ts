import { expect, test } from "bun:test";
import { createViewLoader } from "./viewCounterRequest";

function session() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
}

test("concurrent effects share the pending POST, remounts only read", async () => {
  const storage = session();
  const calls: [string, string | undefined][] = [];
  const load = createViewLoader(
    () => storage,
    async (url, init) => {
      calls.push([url, init.method]);
      return Response.json({ views: 12 });
    },
  );
  const first = load("one");
  expect(load("one")).toBe(first);
  expect(storage.getItem("viewed:one")).toBe("1");
  expect(await first).toBe(12);
  expect(await load("one")).toBe(12);
  await load("two");
  expect(calls).toEqual([
    ["/api/views/one", "POST"],
    ["/api/views/one", "GET"],
    ["/api/views/two", "POST"],
  ]);
});

test("session access, read and write failures degrade to GET including zero", async () => {
  function fail(): never {
    throw new Error("denied");
  }
  for (const storage of [
    fail,
    () => ({ ...session(), getItem: fail }),
    () => ({ ...session(), setItem: fail }),
  ]) {
    const methods: (string | undefined)[] = [];
    const load = createViewLoader(storage, async (_, init) => {
      methods.push(init.method);
      return Response.json({ views: 0 });
    });
    expect(await load("one")).toBe(0);
    expect(methods).toEqual(["GET"]);
  }
});

test("no invented values or POST replay after failed, malformed or ambiguous responses", async () => {
  const failures = [
    async () => {
      throw new Error("network");
    },
    async () => Response.json({ views: 123 }, { status: 429 }),
    async () => new Response("not-json"),
    ...[
      null,
      {},
      ...[null, "1", false, -1, 1.5, 2 ** 53].map((views) => ({ views })),
    ].map((body) => async () => Response.json(body)),
  ];
  for (const fail of failures) {
    const storage = session();
    const methods: (string | undefined)[] = [];
    const load = createViewLoader(
      () => storage,
      async (_, init) => {
        methods.push(init.method);
        return methods.length === 1 ? fail() : Response.json({ views: 7 });
      },
    );
    expect(await load("one")).toBeNull();
    expect(await load("one")).toBe(7);
    expect(methods).toEqual(["POST", "GET"]);
  }
});
