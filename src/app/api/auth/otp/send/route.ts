import { randomInt } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { verification } from "@/db/schema";
import { isMailerConfigured, sendUvasOtpEmail } from "@/lib/mailer";
import { otpDigest, otpIdentifier, otpStudent } from "@/lib/otp";

export async function POST() {
  const student = await otpStudent();
  if (!student) return Response.json({ error: "Sign in with a UVAS student account." }, { status: 403 });
  if (student.isVerifiedStudent) return Response.json({ verified: true });
  if (!isMailerConfigured()) {
    return Response.json({
      error: "University email verification service is not configured yet. Please contact the BorrowBox admin.",
    }, { status: 503 });
  }

  const identifier = otpIdentifier(student.email);
  try {
    const code = randomInt(100000, 1000000).toString();
    const value = otpDigest(student.id, code);
    const times = {
      createdAt: sql`now()`, updatedAt: sql`now()`,
      expiresAt: sql`now() + interval '10 minutes'`,
    };
    // The deterministic primary key serializes simultaneous resend requests.
    const [reserved] = await db.insert(verification)
      .values({ id: identifier, identifier, value, ...times })
      .onConflictDoUpdate({
        target: verification.id, set: { value, ...times },
        setWhere: sql`${verification.createdAt} <= now() - interval '60 seconds'`,
      }).returning({ id: verification.id });

    if (!reserved) {
      return Response.json({ error: "Please wait before requesting another code." },
        { status: 429, headers: { "Retry-After": "60" } });
    }
    try {
      await sendUvasOtpEmail(student.email, code, student.name);
    } catch {
      await db.delete(verification).where(and(eq(verification.id, identifier), eq(verification.value, value)));
      return Response.json({ error: "Email delivery failed. Please try again." }, { status: 503 });
    }
    return Response.json({ sent: true });
  } catch {
    return Response.json({ error: "Verification is temporarily unavailable." }, { status: 503 });
  }
}
