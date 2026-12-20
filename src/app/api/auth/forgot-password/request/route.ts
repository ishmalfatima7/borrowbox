import { after } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { user } from "@/db/schema";
import { uvasEmailSchema } from "@/lib/validations";
import { isSmtpConfigured, localDemo } from "@/lib/mailer";
import { issueOtp } from "@/lib/otp";

const schema = z.object({ email: uvasEmailSchema });
const message = "If an account exists for that email, a 6-digit reset code has been sent.";

async function deliver(email: string, demo: boolean) {
  try {
    const [person] = await db.select({ id: user.id, email: user.email, role: user.role })
      .from(user).where(eq(user.email, email)).limit(1);
    if (person) return await issueOtp(person, "reset", demo);
  } catch {
    console.error("Password reset delivery unavailable.");
  }
}

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Enter a valid UVAS email address." }, { status: 400 });
  const email = parsed.data.email.toLowerCase();
  const demo = localDemo(request);
  // Keep both lookup and SMTP timing out of the public response.
  if (isSmtpConfigured()) after(async () => { await deliver(email, false); });
  const helper = demo ? await deliver(email, true) : null;
  return Response.json({ message, ...helper }, { headers: { "Cache-Control": "no-store" } });
}
