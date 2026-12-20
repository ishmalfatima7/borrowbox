import { sql } from "drizzle-orm";
import { db } from "@/db";
import { user, verification } from "@/db/schema";
import { isSmtpConfigured, localDemo } from "@/lib/mailer";
import { allowCodeAttempt } from "@/lib/code-attempts";
import { otpDigest, otpIdentifier, otpStudent } from "@/lib/otp";

export async function POST(request: Request) {
  if (!isSmtpConfigured() && !localDemo(request)) return Response.json({ error: "Verification unavailable." }, { status: 503 });
  const student = await otpStudent();
  if (!student) return Response.json({ error: "Sign in with a UVAS student account." }, { status: 403 });
  const body = await request.json().catch(() => null);
  if (typeof body?.code !== "string" || !/^\d{6}$/.test(body.code)) {
    return Response.json({ error: "Enter the six-digit code." }, { status: 400 });
  }
  const identifier = otpIdentifier(student.email);
  try {
    if (!await allowCodeAttempt("otp:" + student.id)) {
      return Response.json({ error: "Too many attempts. Wait 10 minutes and request a new code." }, { status: 429 });
    }
    const digest = otpDigest(student.id, body.code);
    // Consume the unexpired challenge and update the same student atomically.
    const result = await db.execute(sql`
      WITH consumed AS (
        DELETE FROM ${verification}
        WHERE id = ${identifier} AND identifier = ${identifier}
          AND value = ${digest} AND expires_at > now()
        RETURNING id
      )
      UPDATE ${user}
      SET is_verified_student = true, email_verified = true, updated_at = now()
      WHERE id = ${student.id} AND email = ${student.email}
        AND role = 'student' AND NOT is_suspended AND EXISTS (SELECT 1 FROM consumed)
      RETURNING id
    `);
    if (!result.rows.length) {
      return Response.json({ error: "Invalid or expired code. Please try again." }, { status: 400 });
    }
    return Response.json({ verified: true });
  } catch {
    return Response.json({ error: "Verification is temporarily unavailable." }, { status: 503 });
  }
}
