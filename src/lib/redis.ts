import "server-only";
import { Redis } from "@upstash/redis";

export function createRedis(url: string, token: string) {
  return new Redis({
    url,
    token,
    // In 1.38.0 retry: false still allows a second transport attempt.
    retry: { retries: 0 },
    signal: () => AbortSignal.timeout(2000),
    enableAutoPipelining: false,
    automaticDeserialization: false,
    responseEncoding: false,
    cache: "no-store",
  });
}

let client: Redis | undefined;

export function getRedis() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return (client ??= createRedis(url, token));
}
