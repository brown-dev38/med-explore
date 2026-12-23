import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/dal";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { qrSessionCreateSchema } from "@/lib/validation";
import { errorResponse, parseId, successResponse } from "@/lib/api";
import { recordAudit } from "@/lib/audit";
import { generateQrToken, hashQrToken } from "@/lib/qr";
import { scheduleAttendanceReview } from "@/lib/attendance-worker";

const DEFAULT_TTL_MINUTES = 15;

function getRequestOrigin(req: Request): string {
  // In production QR links always use the configured public HTTPS origin,
  // never Referer or a caller-supplied forwarded host.
  if (process.env.NODE_ENV === "production") {
    const configured = new URL(process.env.NEXTAUTH_URL ?? "");
    if (configured.protocol !== "https:" || configured.username || configured.password || configured.pathname !== "/" || configured.search || configured.hash) throw new Error("Invalid production origin");
    return configured.origin;
  }
  const referer = req.headers.get("referer");
  if (referer) {
    try {
      const url = new URL(referer);
      if (url.host) return url.origin;
    } catch {
      // ignore malformed referer
    }
  }
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const proto = req.headers.get("x-forwarded-proto") ?? "http";
  if (host) return `${proto}://${host}`;
  return new URL(req.url).origin;
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return errorResponse("กรุณาเข้าสู่ระบบ", 401);
  if (!hasPermission(user, PERMISSIONS.ACTIVITY_MANAGE)) {
    return errorResponse("ไม่มีสิทธิ์สร้าง QR", 403);
  }

  const body = await req.json().catch(() => null);
  const parsed = qrSessionCreateSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(
      parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง",
      400,
    );
  }

  const activityId = parseId(parsed.data.activityId);
  if (!activityId) return errorResponse("ไม่พบกิจกรรม", 404);

  let origin: string;
  try { origin = getRequestOrigin(req); }
  catch { return errorResponse("ยังไม่ได้ตั้งค่า URL ระบบสำหรับสร้าง QR กรุณาติดต่อผู้ดูแล", 503); }

  const activity = await prisma.activity.findUnique({ where: { id: activityId } });
  if (!activity) return errorResponse("ไม่พบกิจกรรม", 404);

  const ttlMinutes = parsed.data.ttlMinutes ?? DEFAULT_TTL_MINUTES;
  const customToken = parsed.data.token;
  const expiresAt = parsed.data.ttlMinutes === null ? null : new Date(Date.now() + ttlMinutes * 60 * 1000);

  let token = customToken ?? generateQrToken();
  let session;
  const maxAttempts = customToken ? 1 : 5;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      session = await prisma.qrSession.create({
        data: {
          activityId,
          createdBy: BigInt(user.id),
          purpose: parsed.data.purpose,
          tokenHash: hashQrToken(token),
          expiresAt,
        },
      });
      break;
    } catch (error) {
      const code = (error as { code?: string } | null)?.code;
      if (code !== "P2002") throw error;
      if (customToken) {
        return errorResponse("รหัส QR 6 หลักนี้ถูกใช้งานแล้ว กรุณาใช้รหัสอื่น", 409);
      }
      token = generateQrToken();
    }
  }
  if (!session) {
    return errorResponse("ไม่สามารถสุ่มรหัส QR ใหม่ได้ กรุณาลองอีกครั้ง", 409);
  }

  const scanUrl = `${origin}/scan?token=${encodeURIComponent(token)}`;
  const qrDataUrl = await QRCode.toDataURL(scanUrl, { width: 1024, margin: 4 });

  await recordAudit({
    actorId: BigInt(user.id),
    action: "qr_session.create",
    entityType: "QrSession",
    entityId: session.id,
    details: {
      activityId: String(activityId),
      purpose: parsed.data.purpose,
      expiresAt: expiresAt?.toISOString() ?? null,
    },
  });
  if (expiresAt) scheduleAttendanceReview(expiresAt);

  return successResponse(
    {
      id: String(session.id),
      activityId: String(activityId),
      purpose: session.purpose,
      expiresAt: expiresAt?.toISOString() ?? null,
      token,
      scanUrl,
      qrDataUrl,
    },
    201,
  );
}
