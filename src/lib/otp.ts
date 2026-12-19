import { createHmac } from "node:crypto";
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

// Bind the SHA-256 digest to this account and a server-only key.
export function otpDigest(userId: string, code: string) {
  return createHmac("sha256", process.env.BETTER_AUTH_SECRET!)
    .update(userId + ":" + code).digest("hex");
}
