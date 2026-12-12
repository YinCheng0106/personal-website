import { execFileSync } from "node:child_process";
import { hash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";

// Do not bootstrap through the build image's bunx. Pin the SHA-512 from
// each official @oven package's signed npm dist.integrity before extraction.
const version = "1.4.5";
const targets = {
  "linux-x64": [
    "linux-x64-baseline",
    "s8yMwYcFnnrA178gji0gZbkE2WVDej/Ti1x770oPfihxyRxSMNhGhiAQNXV53aDeraZxksdvKV/RAdQBCd0qPA==",
  ],
  "linux-arm64": [
    "linux-aarch64",
    "4BXmsSKnjOrlGWqZV4x/oWa7AVoR+B6lCXddMzOAXBIm3t50eslg9wb66gmtW1AamEQ1l1CDvmmruysEhqOWMg==",
  ],
  "darwin-arm64": [
    "darwin-aarch64",
    "4MIFXHmctH2EhAxLXm2/qxNtv17dFtLJylvaOCsrgq6KSqHTs6eW5YSrJjRbJxYUJaR901fsN8JfZOa+CsWpWQ==",
  ],
};

const target = targets[`${process.platform}-${process.arch}`];
if (!target) throw new Error("Unsupported Bun bootstrap platform");
if (process.env.NODE_TLS_REJECT_UNAUTHORIZED === "0") {
  throw new Error("Bun bootstrap requires TLS verification");
}

const [platform, digest] = target;
const name = `bun-${platform}`;
console.log(`Bootstrapping ${name}@${version} with Node ${process.version}`);
const response = await fetch(
  `https://registry.npmjs.org/@oven/${name}/-/${name}-${version}.tgz`,
  { redirect: "error", signal: AbortSignal.timeout(120_000) },
);
if (!response.ok) throw new Error(`Bun download failed (${response.status})`);
const archive = Buffer.from(await response.arrayBuffer());
if (hash("sha512", archive, "base64") !== digest) {
  throw new Error("Bun archive integrity mismatch");
}

const dir = mkdtempSync(join(tmpdir(), "vercel-bun-"));
try {
  execFileSync(
    "tar",
    ["-xzf", "-", "-C", dir, "--strip-components=2", "package/bin/bun"],
    {
      input: archive,
    },
  );
  const bun = join(dir, "bun");
  const actual = execFileSync(bun, ["--version"], { encoding: "utf8" }).trim();
  if (actual !== version) throw new Error("Unexpected Bun version");
  console.log(`Verified Bun ${actual} (SHA-512) before frozen install`);
  execFileSync(bun, ["install", "--frozen-lockfile"], {
    stdio: "inherit",
    env: { ...process.env, PATH: dir + delimiter + process.env.PATH },
  });
} finally {
  rmSync(dir, { recursive: true, force: true });
}
