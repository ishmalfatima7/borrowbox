import { isSmtpConfigured, localDemo } from "@/lib/mailer";
import { issueOtp, otpStudent } from "@/lib/otp";

export async function POST(request: Request) {
  const student = await otpStudent();
  if (!student) return Response.json({ error: "Sign in with a UVAS student account." }, { status: 403 });
  if (student.isVerifiedStudent) return Response.json({ verified: true });
  const demo = localDemo(request);
  if (!demo && !isSmtpConfigured()) {
    return Response.json({ error: "Email delivery is unavailable. Contact the BorrowBox admin." }, { status: 503 });
  }
  try {
    const delivery = await issueOtp(student, "verify", demo);
    if (!delivery) return Response.json({ error: "Please wait before requesting another code." },
      { status: 429, headers: { "Retry-After": "60" } });
    return Response.json({ sent: true, ...delivery }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Email delivery failed. Please try again." }, { status: 503 });
  }
}
