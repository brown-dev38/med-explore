import "server-only";
import { createHash, randomInt } from "node:crypto";

export function generateQrToken(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function hashQrToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
