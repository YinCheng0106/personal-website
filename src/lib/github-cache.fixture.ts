import { mock } from "bun:test";

// Share one mock across suites. Bun imports next/cache once per test process.
export const testCache = {
  entries: undefined as Map<string, unknown> | undefined,
  ttls: [] as number[],
  stale: false,
};

mock.module("next/cache", () => ({
  unstable_cache:
    (
      read: () => Promise<unknown>,
      [key]: string[],
      options: { revalidate: number },
    ) =>
    async () => {
      testCache.ttls.push(options.revalidate);
      if (testCache.entries?.has(key)) {
        if (!testCache.stale) return testCache.entries.get(key);
        return read().catch(() => testCache.entries?.get(key));
      }
      const value = await read();
      testCache.entries?.set(key, value);
      return value;
    },
}));
