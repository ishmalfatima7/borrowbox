import { hashPassword } from "better-auth/crypto";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { account, session, user, verification } from "@/db/schema";
import { allowCodeAttempt } from "@/lib/code-attempts";
import { isSmtpConfigured, localDemo } from "@/lib/mailer";
import { otpDigest } from "@/lib/otp";
import { uvasEmailSchema } from "@/lib/validations";

const schema = z.object({
  email: uvasEmailSchema,
  code: z.string().regex(/^\d{6}$/),
  newPassword: z.string().min(8).max(100),
}).strict();
const invalid = () => Response.json({ error: "Invalid or expired reset code." }, { status: 400 });

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({
    error: "Enter a UVAS email, a six-digit code and a password of 8–100 characters.",
  }, { status: 400 });
  const { code, newPassword } = parsed.data;
  const email = parsed.data.email.toLowerCase();
  const key = "pwd-reset:" + email;
  const live = isSmtpConfigured();
  if (!live && !localDemo(request)) return invalid();
  try {
    const [person] = await db.select({ id: user.id, role: user.role }).from(user)
      .innerJoin(verification, eq(verification.identifier, key))
      .where(and(eq(user.email, email), eq(verification.id, key), sql`${verification.expiresAt} > now()`));
    if (!person || (!live && person.role !== "student")) return invalid();
    if (!await allowCodeAttempt("reset:" + person.id)) {
      return Response.json({ error: "Too many attempts. Try again in 10 minutes." }, { status: 429 });
    }
    const digest = otpDigest(person.id, code, "reset");
    const [match] = await db.select({ id: verification.id }).from(verification)
      .where(and(eq(verification.id, key), eq(verification.value, digest)));
    if (!match) return invalid();
    const password = await hashPassword(newPassword);
    // Recheck the digest on consumption. Only one submission can win a resend or replay race.
    const result = await db.execute(sql`
      WITH consumed AS (
        DELETE FROM ${verification}
        WHERE id = ${key} AND identifier = ${key} AND value = ${digest} AND expires_at > now()
        RETURNING id
      ), changed AS (
        UPDATE ${account} SET password = ${password}, updated_at = now()
        WHERE provider_id = 'credential' AND user_id = ${person.id}
          AND EXISTS (SELECT 1 FROM consumed)
          AND EXISTS (SELECT 1 FROM ${user} WHERE id = ${person.id} AND email = ${email}
            AND (${live} OR role = 'student'))
        RETURNING user_id
      ), revoked AS (
        DELETE FROM ${session} WHERE user_id IN (SELECT user_id FROM changed)
      )
      SELECT user_id FROM changed
    `);
    return result.rows.length ? Response.json({ ok: true }) : invalid();
  } catch {
    return Response.json({ error: "Password reset is temporarily unavailable." }, { status: 503 });
  }
}
