import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import jsQR from "jsqr";
import { loadTypeScript } from "./load-typescript.mjs";

test("saved high-resolution check-in PNGs decode to the exact live scan URL", async () => {
  const qr = loadTypeScript("../lib/qr.ts", { "server-only": {} });
  for (const ttlMinutes of [15, null, undefined]) {
    const purpose = "CHECK_IN";
    let created;
    let scheduled;
    const { POST } = loadTypeScript("../app/api/qr-sessions/route.ts", {
      "@/lib/prisma": { prisma: {
        activity: { findUnique: async () => ({ id: 4n }) },
        qrSession: { create: async ({ data }) => { created = data; return { id: 9n, ...data }; } },
      } },
      "@/lib/dal": { getCurrentUser: async () => ({ id: "1", roles: ["ADMIN"], permissions: [] }) },
      "@/lib/permissions": loadTypeScript("../lib/permissions.ts"),
      "@/lib/validation": loadTypeScript("../lib/validation.ts"),
      "@/lib/api": loadTypeScript("../lib/api.ts"),
      "@/lib/audit": { recordAudit: async () => {} }, "@/lib/qr": qr,
      "@/lib/attendance-worker": { scheduleAttendanceReview: (expiresAt) => { scheduled = expiresAt; } },
    });
    const response = await POST(new Request("https://example.test/api/qr-sessions", {
      method: "POST", body: JSON.stringify({ activityId: "4", purpose, ttlMinutes }),
    }));
    assert.equal(response.status, 201);
    const { data } = await response.json();
    assert.equal(data.purpose, purpose);
    assert.ok(data.qrDataUrl.startsWith("data:image/png;base64,"));
    const png = Buffer.from(data.qrDataUrl.split(",")[1], "base64");
    const pixels = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.equal(pixels.info.width, 1024);
    assert.equal(pixels.info.height, 1024);
    const decoded = jsQR(new Uint8ClampedArray(pixels.data), pixels.info.width, pixels.info.height);
    assert.ok(decoded, `${purpose} PNG must remain scannable`);
    assert.equal(decoded.data, data.scanUrl);
    const url = new URL(decoded.data);
    assert.equal(url.origin, "https://example.test");
    assert.equal(url.pathname, "/scan");
    assert.equal(url.searchParams.get("token"), data.token);
    assert.equal(created.tokenHash, qr.hashQrToken(data.token));
    assert.equal(created.purpose, purpose);
    if (ttlMinutes === null) {
      assert.equal(created.expiresAt, null);
      assert.equal(data.expiresAt, null);
      assert.equal(scheduled, undefined, "unlimited QRs have no review timer");
    } else {
      assert.ok(created.expiresAt instanceof Date);
      assert.ok(Math.abs(created.expiresAt.getTime() - Date.now() - 15 * 60000) < 5000);
      assert.equal(scheduled, created.expiresAt);
    }
  }
});

test("QR expiry accepts explicit null while timed QRs keep the 1–240 minute validation", () => {
  const { qrSessionCreateSchema } = loadTypeScript("../lib/validation.ts");
  for (const ttlMinutes of [null, undefined, 1, 240]) {
    assert.equal(qrSessionCreateSchema.safeParse({ activityId: "4", ttlMinutes }).success, true);
  }
  for (const ttlMinutes of [0, -1, 241, 1.5, "bad", ""]) {
    assert.equal(qrSessionCreateSchema.safeParse({ activityId: "4", ttlMinutes }).success, false);
  }
});

test("production QR links use the configured public origin and fail before writing when it is missing", async (t) => {
  const previous = { NODE_ENV: process.env.NODE_ENV, NEXTAUTH_URL: process.env.NEXTAUTH_URL };
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  });
  process.env.NODE_ENV = "production";
  process.env.NEXTAUTH_URL = "https://medexplore.medicine.up.ac.th";
  let writes = 0;
  const { POST } = loadTypeScript("../app/api/qr-sessions/route.ts", {
    qrcode: { toDataURL: async (url) => `data:image/png;base64,${Buffer.from(url).toString("base64")}` },
    "@/lib/prisma": { prisma: {
      activity: { findUnique: async () => ({ id: 4n }) },
      qrSession: { create: async ({ data }) => { writes++; return { id: 9n, ...data }; } },
    } },
    "@/lib/dal": { getCurrentUser: async () => ({ id: "1", roles: ["ADMIN"], permissions: [] }) },
    "@/lib/permissions": loadTypeScript("../lib/permissions.ts"),
    "@/lib/validation": loadTypeScript("../lib/validation.ts"),
    "@/lib/api": loadTypeScript("../lib/api.ts"),
    "@/lib/audit": { recordAudit: async () => {} },
    "@/lib/qr": loadTypeScript("../lib/qr.ts", { "server-only": {} }),
    "@/lib/attendance-worker": { scheduleAttendanceReview() {} },
  });
  const request = () => new Request("http://127.0.0.1:3101/api/qr-sessions", {
    method: "POST", headers: { Referer: "https://untrusted.invalid", "X-Forwarded-Host": "untrusted.invalid" },
    body: JSON.stringify({ activityId: "4", purpose: "CHECK_IN", ttlMinutes: 15 }),
  });
  const response = await POST(request());
  assert.equal(response.status, 201);
  assert.equal(new URL((await response.json()).data.scanUrl).origin, process.env.NEXTAUTH_URL);
  delete process.env.NEXTAUTH_URL;
  assert.equal((await POST(request())).status, 503);
  assert.equal(writes, 1, "invalid production origin must not create an unusable QR session");
});

test("QR tokens default to 6 digits and allow custom 6-digit tokens while rejecting invalid or duplicate ones", async () => {
  const qr = loadTypeScript("../lib/qr.ts", { "server-only": {} });
  const seenHashes = new Set();
  const { POST } = loadTypeScript("../app/api/qr-sessions/route.ts", {
    qrcode: { toDataURL: async (url) => `data:image/png;base64,${Buffer.from(url).toString("base64")}` },
    "@/lib/prisma": { prisma: {
      activity: { findUnique: async () => ({ id: 4n }) },
      qrSession: { create: async ({ data }) => {
        if (seenHashes.has(data.tokenHash)) {
          const err = new Error("Duplicate");
          err.code = "P2002";
          throw err;
        }
        seenHashes.add(data.tokenHash);
        return { id: 9n, ...data };
      } },
    } },
    "@/lib/dal": { getCurrentUser: async () => ({ id: "1", roles: ["ADMIN"], permissions: [] }) },
    "@/lib/permissions": loadTypeScript("../lib/permissions.ts"),
    "@/lib/validation": loadTypeScript("../lib/validation.ts"),
    "@/lib/api": loadTypeScript("../lib/api.ts"),
    "@/lib/audit": { recordAudit: async () => {} },
    "@/lib/qr": qr,
    "@/lib/attendance-worker": { scheduleAttendanceReview() {} },
  });

  const autoRes = await POST(new Request("https://example.test/api/qr-sessions", {
    method: "POST", body: JSON.stringify({ activityId: "4", purpose: "CHECK_IN", ttlMinutes: 15, token: "" }),
  }));
  assert.equal(autoRes.status, 201);
  const autoData = (await autoRes.json()).data;
  assert.match(autoData.token, /^\d{6}$/);

  const customRes = await POST(new Request("https://example.test/api/qr-sessions", {
    method: "POST", body: JSON.stringify({ activityId: "4", purpose: "CHECK_IN", ttlMinutes: 15, token: "654321" }),
  }));
  assert.equal(customRes.status, 201);
  const customData = (await customRes.json()).data;
  assert.equal(customData.token, "654321");
  assert.equal(new URL(customData.scanUrl).searchParams.get("token"), "654321");

  const dupRes = await POST(new Request("https://example.test/api/qr-sessions", {
    method: "POST", body: JSON.stringify({ activityId: "4", purpose: "CHECK_IN", ttlMinutes: 15, token: "654321" }),
  }));
  assert.equal(dupRes.status, 409);

  for (const badToken of ["12345", "1234567", "abcdef", "12ab56"]) {
    const badRes = await POST(new Request("https://example.test/api/qr-sessions", {
      method: "POST", body: JSON.stringify({ activityId: "4", purpose: "CHECK_IN", ttlMinutes: 15, token: badToken }),
    }));
    assert.equal(badRes.status, 400);
  }
});
