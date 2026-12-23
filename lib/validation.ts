import { z } from "zod";

// Touched to trigger Turbopack re-evaluation
const dateString = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "รูปแบบวันที่ไม่ถูกต้อง (YYYY-MM-DD)");

const statusEnum = z.enum(["DRAFT", "ACTIVE", "CLOSED"]);
const positiveDatabaseId = z.string().regex(/^[1-9]\d{0,18}$/, "รหัสไม่ถูกต้อง")
  .refine((value) => /^[1-9]\d{0,18}$/.test(value) && BigInt(value) <= BigInt("9223372036854775807"), "รหัสไม่ถูกต้อง");

export const academicYearCreateSchema = z
  .object({
    code: z.string().trim().min(1, "กรุณาระบุรหัสปีการศึกษา").max(20),
    startsOn: dateString,
    endsOn: dateString,
    status: statusEnum.optional(),
  })
  .refine((value) => value.startsOn < value.endsOn, {
    message: "วันเริ่มต้นต้องอยู่ก่อนวันสิ้นสุด",
    path: ["endsOn"],
  });

export const academicYearUpdateSchema = z.object({
  code: z.string().trim().min(1).max(20).optional(),
  startsOn: dateString.optional(),
  endsOn: dateString.optional(),
  status: statusEnum.optional(),
});

const singleUserRoleSchema = z.array(z.enum(["ADMIN", "ORGANIZER", "STUDENT"]))
  .length(1, "กรุณาเลือกบทบาทเพียงหนึ่งบทบาท");

export const userUpdateSchema = z.object({
  firstname: z.string().trim().nullable().optional(),
  lastname: z.string().trim().nullable().optional(),
  studentCode: z.string().trim().max(50).nullable().optional(),
  isActive: z.boolean().optional(),
  roles: singleUserRoleSchema.optional(),
});

export const userCreateSchema = z.object({
  username: z.string().trim().min(1, "กรุณาระบุชื่อผู้ใช้").max(191),
  email: z.string().trim().email("รูปแบบอีเมลไม่ถูกต้อง").max(191).transform((value) => value.toLowerCase()),
  password: z.string().min(6, "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร")
    .refine((value) => new TextEncoder().encode(value).length <= 72, "รหัสผ่านยาวเกินไป"),
  firstname: z.string().trim().max(191).nullable().optional(),
  lastname: z.string().trim().max(191).nullable().optional(),
  studentCode: z.string().trim().max(50).nullable().optional(),
  isActive: z.boolean().default(true),
  roles: singleUserRoleSchema.default(["STUDENT"]),
});

export const studentRegisterSchema = userCreateSchema.pick({
  username: true,
  email: true,
  password: true,
  firstname: true,
  lastname: true,
}).extend({
  firstname: z.string({ error: "กรุณาระบุชื่อจริง" }).trim().min(1, "กรุณาระบุชื่อจริง").max(191),
  lastname: z.string({ error: "กรุณาระบุนามสกุล" }).trim().min(1, "กรุณาระบุนามสกุล").max(191),
  studentCode: z.string({ error: "กรุณาระบุรหัสนิสิต" }).trim()
    .min(1, "กรุณาระบุรหัสนิสิต").max(50, "รหัสนิสิตต้องไม่เกิน 50 ตัวอักษร"),
});

const dateTime = z
  .string()
  .trim()
  .refine((value) => !Number.isNaN(Date.parse(value)), "รูปแบบวันเวลาไม่ถูกต้อง");

const activityStatusEnum = z.enum([
  "DRAFT",
  "PUBLISHED",
  "COMPLETED",
  "CANCELLED",
]);

export const activityCreateSchema = z
  .object({
    title: z.string().trim().min(1, "กรุณาระบุชื่อกิจกรรม").max(191),
    description: z.string().trim().max(5000).nullable().optional(),
    location: z.string().trim().max(191).nullable().optional(),
    startsAt: dateTime,
    endsAt: dateTime,
    minMinutes: z.never().optional(),
    academicYearId: z.string().trim().min(1).optional(),
  })
  .refine((value) => new Date(value.startsAt) < new Date(value.endsAt), {
    message: "เวลาสิ้นสุดต้องอยู่หลังเวลาเริ่มต้น",
    path: ["endsAt"],
  });

export const activityUpdateSchema = z.object({
  title: z.string().trim().min(1).max(191).optional(),
  description: z.string().trim().max(5000).nullable().optional(),
  location: z.string().trim().max(191).nullable().optional(),
  startsAt: dateTime.optional(),
  endsAt: dateTime.optional(),
  minMinutes: z.never().optional(),
  status: activityStatusEnum.optional(),
});

export const qrSessionCreateSchema = z.object({
  activityId: z.string().trim().min(1, "ไม่พบกิจกรรม"),
  purpose: z.literal("CHECK_IN").default("CHECK_IN"),
  ttlMinutes: z.coerce.number().int().min(1).max(240).nullable().optional(),
  token: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().trim().regex(/^\d{6}$/, "รหัส QR Token ต้องเป็นตัวเลข 6 หลัก").optional(),
  ),
});

export const attendanceScanSchema = z.object({
  token: z.string().trim().min(1, "ไม่พบรหัส QR"),
  academicYearId: positiveDatabaseId.optional(),
});

export const attendanceManualSchema = z.object({
  participationId: z.string().trim().min(1, "ไม่พบผู้เข้าร่วม"),
  eventType: z.literal("CHECK_IN"),
  occurredAt: dateTime.optional(),
});

export const bulkParticipantSchema = z.object({
  userIds: z
    .array(positiveDatabaseId)
    .min(1, "กรุณาเลือกรายชื่ออย่างน้อย 1 คน").max(500, "เพิ่มผู้เข้าร่วมได้สูงสุด 500 คนต่อครั้ง"),
  requestId: z.uuid().optional(),
});

export const bulkAttendanceSchema = z
  .object({
    checkInAt: dateTime.optional(),
  })
  .refine((value) => Boolean(value.checkInAt), {
    message: "กรุณาระบุเวลาอย่างน้อยหนึ่งรายการ",
  });

export const helperAssignSchema = z.object({
  userId: z.string().trim().min(1, "กรุณาเลือกนิสิต"),
  description: z.string().trim().max(1000).nullable().optional(),
});

export const helperBulkAssignSchema = z.object({
  userIds: z
    .array(z.string().trim().min(1))
    .min(1, "กรุณาเลือกนิสิตอย่างน้อย 1 คน")
    .max(500, "เลือกนิสิตได้สูงสุด 500 คนต่อครั้ง"),
  description: z.string().trim().max(1000).nullable().optional(),
});

export const helperUpdateSchema = z.object({
  status: z.enum(["ASSIGNED", "COMPLETED", "CANCELLED"]),
  description: z.string().trim().max(1000).nullable().optional(),
});

export const greenWorkAwardSchema = z.object({
  userId: positiveDatabaseId,
  academicYearId: positiveDatabaseId,
  description: z.string().trim().min(1, "กรุณาระบุงานที่นิสิตช่วยเหลือ").max(1000),
  requestId: z.uuid(),
});

export const greenWorkBulkAwardSchema = greenWorkAwardSchema.omit({ userId: true }).extend({
  userIds: z.array(positiveDatabaseId).min(1, "กรุณาเลือกนิสิตอย่างน้อย 1 คน").max(500, "เลือกนิสิตได้สูงสุด 500 คนต่อครั้ง")
    .transform((ids) => [...new Set(ids)]),
});

