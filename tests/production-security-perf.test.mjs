import { test } from "node:test";
import assert from "node:assert/strict";
import { loadTypeScript } from "./load-typescript.mjs";

test("production next.config enables compression, modern image formats, package optimization and security headers", async (t) => {
  const previousEnv = process.env.NODE_ENV;
  t.after(() => {
    if (previousEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousEnv;
  });

  process.env.NODE_ENV = "production";
  const nextConfig = loadTypeScript("../next.config.ts").default;

  assert.equal(nextConfig.poweredByHeader, false);
  assert.equal(nextConfig.compress, true);
  assert.deepEqual(nextConfig.images?.formats, ["image/avif", "image/webp"]);
  assert.equal(nextConfig.experimental?.inlineCss, true);
  assert.ok(nextConfig.experimental?.optimizePackageImports?.includes("lucide-react"));

  const headerRules = await nextConfig.headers();
  const rootRule = headerRules.find((rule) => rule.source === "/:path*");
  assert.ok(rootRule, "root security header rule must exist");

  const byKey = new Map(rootRule.headers.map((entry) => [entry.key, entry.value]));
  assert.equal(byKey.get("X-Content-Type-Options"), "nosniff");
  assert.equal(byKey.get("X-Frame-Options"), "DENY");
  assert.equal(byKey.get("Referrer-Policy"), "strict-origin-when-cross-origin");
  assert.equal(byKey.get("Cross-Origin-Opener-Policy"), "same-origin");
  assert.equal(byKey.get("X-DNS-Prefetch-Control"), "off");
  assert.equal(byKey.get("X-Permitted-Cross-Domain-Policies"), "none");
  assert.match(byKey.get("Permissions-Policy") ?? "", /camera=\(self\)/);
  assert.match(byKey.get("Strict-Transport-Security") ?? "", /max-age=31536000/);
  assert.match(byKey.get("Content-Security-Policy") ?? "", /frame-ancestors 'none'/);
  assert.match(byKey.get("Content-Security-Policy") ?? "", /object-src 'none'/);
});

test("rate limiter allows requests up to limit, blocks excess and resets after window", () => {
  const { checkRateLimit } = loadTypeScript("../lib/rate-limit.ts");
  const key = `test-rate-limit-${Date.now()}`;
  const start = 1_000_000;

  assert.deepEqual(checkRateLimit(key, 2, 10_000, start), {
    allowed: true,
    remaining: 1,
    retryAfterSeconds: 0,
  });
  assert.deepEqual(checkRateLimit(key, 2, 10_000, start + 1_000), {
    allowed: true,
    remaining: 0,
    retryAfterSeconds: 0,
  });
  assert.deepEqual(checkRateLimit(key, 2, 10_000, start + 2_000), {
    allowed: false,
    remaining: 0,
    retryAfterSeconds: 8,
  });
  assert.deepEqual(checkRateLimit(key, 2, 10_000, start + 10_000), {
    allowed: true,
    remaining: 1,
    retryAfterSeconds: 0,
  });
});
