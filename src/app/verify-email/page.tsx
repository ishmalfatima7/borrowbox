import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { verification } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth-server";
import { otpIdentifier } from "@/lib/otp";
import { isMailerConfigured } from "@/lib/mailer";
import { VerificationForm } from "./VerificationForm";

export const metadata = { title: "Verify Your UVAS Email | BorrowBox @ UVAS" };

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ delivery?: string }>;
}) {
  const student = await getCurrentUser();
  if (!student) redirect("/login?callbackUrl=/verify-email");
  if (student.role === "admin") redirect("/admin");
  if (student.isVerifiedStudent || student.isSuspended) redirect("/dashboard");

  const [record] = await db.select({ sentAt: verification.createdAt, expiry: verification.expiresAt })
    .from(verification).where(eq(verification.id, otpIdentifier(student.email)));
  const sent = !!record && record.expiry.getTime() > Date.now();
  const cooldown = sent ? Math.max(0, Math.ceil((record.sentAt.getTime() + 60000 - Date.now()) / 1000)) : 0;
  const error = !isMailerConfigured()
    ? "University email verification service is not configured yet. Please contact the BorrowBox admin."
    : !sent && (await searchParams).delivery === "failed" ? "We couldn’t send the code. Please try again." : "";

  return <VerificationForm email={student.email} sent={sent} cooldown={cooldown} initialError={error} />;
}
