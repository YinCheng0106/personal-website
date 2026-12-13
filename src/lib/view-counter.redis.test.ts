import { expect, mock, test } from "bun:test";
import { existsSync, mkdtempSync, rmdirSync } from "node:fs";

mock.module("server-only", () => ({}));
const { createViewHandler } = await import("./view-counter");

const server = Bun.which("redis-server");
const cli = Bun.which("redis-cli");

// Never use an existing database. Run with Redis 7 binaries on PATH.
test.skipIf(!server || !cli || process.platform === "win32")(
  "real Redis serializes shared budgets, expires only limiter keys and fails closed",
  async () => {
    const dir = mkdtempSync("/tmp/view-counter-");
    const socket = dir + "/redis.sock";
    const redis = Bun.spawn(
      [
        server!,
        "--port",
        "0",
        "--unixsocket",
        socket,
        "--unixsocketperm",
        "700",
        "--save",
        "",
        "--appendonly",
        "no",
      ],
      {
        cwd: dir,
        env: {},
        stdout: "ignore",
      },
    );
    async function command(...args: string[]) {
      const child = Bun.spawn([cli!, "-s", socket, "--json", ...args], {
        cwd: dir,
        env: {},
        stdout: "pipe",
      });
      const output = await new Response(child.stdout).text();
      expect(await child.exited).toBe(0);
      return JSON.parse(output);
    }
    try {
      for (let i = 0; i < 100 && !existsSync(socket); i++) await Bun.sleep(10);
      expect(await command("PING")).toBe("PONG");
      const store = {
        get: (key: string) => command("GET", key),
        eval: (script: string, keys: string[], args: number[]) =>
          command(
            "EVAL",
            script,
            String(keys.length),
            ...keys,
            ...args.map(String),
          ),
      };
      // Separate handlers represent independent function instances.
      const post = (slug = "article") =>
        createViewHandler(
          () => store,
          () => true,
        )(new Request("http://localhost/", { method: "POST" }), slug);
      const counter = "views:article";
      const global = "view-limit:global";
      const minute = "view-limit:minute:" + counter;
      const burst = "view-limit:burst:" + counter;
      await command("SET", counter, "42");
      const results = await Promise.all(
        Array.from({ length: 16 }, () => post()),
      );
      const successes = results.filter((r) => r.status === 200);
      expect(results.filter((r) => r.status === 429)).toHaveLength(11);
      expect(
        (await Promise.all(successes.map((r) => r.json())))
          .map((r) => r.views)
          .sort(),
      ).toEqual([43, 44, 45, 46, 47]);
      expect(await command("DBSIZE")).toBe(4);
      expect(await command("MGET", counter, global, minute, burst)).toEqual([
        "47",
        "5",
        "5",
        "5",
      ]);
      expect(await command("PTTL", counter)).toBe(-1);
      for (const key of [global, minute, burst]) {
        const ttl = await command("PTTL", key);
        expect(ttl).toBeGreaterThan(0);
        expect(ttl).toBeLessThanOrEqual(key === burst ? 10000 : 60000);
      }
      await command("SET", minute, "20", "PX", "58000");
      const limited = await post();
      expect(limited.status).toBe(429);
      expect(Number(limited.headers.get("retry-after"))).toBeGreaterThan(10);
      expect(await command("GET", global)).toBe("5");
      await command("SET", global, "59", "PX", "50000");
      const race = await Promise.all(
        ["two", "three", "four", "five"].map(post),
      );
      expect(race.filter((r) => r.status === 200)).toHaveLength(1);
      expect(race.filter((r) => r.status === 429)).toHaveLength(3);
      expect(await command("GET", global)).toBe("60");
      expect(await command("DBSIZE")).toBe(7);
      expect(await command("GET", counter)).toBe("47");
      for (const key of await command("KEYS", "view-limit:*"))
        await command("PEXPIRE", key, "20");
      await Bun.sleep(60);
      expect(await command("KEYS", "view-limit:*")).toEqual([]);
      expect((await (await post()).json()).views).toBe(48);
      await command("SET", global, "1"); // A limiter without expiry is unsafe.
      expect((await post()).status).toBe(502);
      expect(await command("GET", counter)).toBe("48");
      await command("SET", global, "1", "PX", "60000");
      for (const raw of ["-1", "not-a-count", "9007199254740991"]) {
        await command("SET", counter, raw);
        expect((await post()).status).toBe(502);
        expect(await command("GET", counter)).toBe(raw);
        expect(await command("GET", global)).toBe("1");
      }
    } finally {
      redis.kill("SIGTERM");
      await redis.exited;
      rmdirSync(dir);
    }
  },
  15000,
);
