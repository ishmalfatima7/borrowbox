import { headers } from "next/headers";
import { auth } from "./auth";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  rollNumber: string;
  department: string;
  isVerifiedStudent: boolean;
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });
    if (!session?.user) return null;

    const raw = session.user as Record<string, unknown>;
    return {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      rollNumber: typeof raw.rollNumber === "string" ? raw.rollNumber : "",
      department:
        typeof raw.department === "string"
          ? raw.department
          : "BBA / Business School",
      isVerifiedStudent:
        typeof raw.isVerifiedStudent === "boolean"
          ? raw.isVerifiedStudent
          : true,
    };
  } catch {
    return null;
  }
}
