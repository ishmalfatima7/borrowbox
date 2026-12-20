import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { verification } from "@/db/schema";
import { isSmtpConfigured, sendOtpEmail, type OtpPurpose } from "./mailer";
import { createHmac, randomInt } from "node:crypto";
import { getCurrentUser } from "./auth-server";
import { uvasEmailSchema } from "./validations";

export async function otpStudent() {
  const student = await getCurrentUser();
  if (!student || student.role !== "student" || student.isSuspended ||
      !uvasEmailSchema.safeParse(student.email).success) return null;
  return student;
}

export function otpIdentifier(email: string) {
  return "uvas-otp:" + email.toLowerCase();
}

export function otpDigest(userId: string, code: string, purpose: OtpPurpose = "verify") {
  // A local demo challenge cannot be replayed once live delivery is enabled.
  return createHmac("sha256", process.env.BETTER_AUTH_SECRET!)
    .update([purpose, isSmtpConfigured() ? "smtp" : "local", userId, code].join(":")).digest("hex");
}

export async function issueOtp(student: { id: string; email: string; role: string }, purpose: OtpPurpose, demo: boolean) {
  if (!isSmtpConfigured() && (!demo || student.role !== "student")) return null;
  const identifier = purpose === "verify" ? otpIdentifier(student.email) : "pwd-reset:" + student.email;
  const code = randomInt(100000, 1000000).toString();
  const value = otpDigest(student.id, code, purpose);
  const times = {
    createdAt: sql`now()`, updatedAt: sql`now()`,
    expiresAt: sql`now() + interval '15 minutes'`,
  };
  const [reserved] = await db.insert(verification)
    .values({ id: identifier, identifier, value, ...times })
    .onConflictDoUpdate({
      target: verification.id, set: { value, ...times },
      setWhere: sql`${verification.createdAt} <= now() - interval '60 seconds'`,
    }).returning({ id: verification.id });
  if (!reserved) return null;
  if (demo && !isSmtpConfigured() && student.role === "student") return { demoCode: code };
  try {
    await sendOtpEmail({ to: student.email, code, purpose });
    return {};
  } catch {
    await db.delete(verification).where(and(eq(verification.id, identifier), eq(verification.value, value)));
    throw new Error("Delivery unavailable");
  }
}
