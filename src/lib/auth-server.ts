import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { user as userTable } from "@/db/schema";
import { auth } from "./auth";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  rollNumber: string;
  department: string;
  image: string | null;
  degreeProgram: string | null;
  isVerifiedStudent: boolean;
  role: "student" | "admin";
  isSuspended: boolean;
  createdAt: Date;
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });
    if (!session?.user?.id) return null;

    const [freshUser] = await db
      .select({
        id: userTable.id,
        name: userTable.name,
        email: userTable.email,
        rollNumber: userTable.rollNumber,
        department: userTable.department,
        degreeProgram: userTable.degreeProgram,
        image: userTable.image,
        isVerifiedStudent: userTable.isVerifiedStudent,
        role: userTable.role,
        isSuspended: userTable.isSuspended,
        createdAt: userTable.createdAt,
      })
      .from(userTable)
      .where(eq(userTable.id, session.user.id))
      .limit(1);

    if (!freshUser || (freshUser.role !== "student" && freshUser.role !== "admin")) return null;

    return {
      id: freshUser.id,
      name: freshUser.name,
      email: freshUser.email,
      rollNumber: freshUser.rollNumber ?? "",
      department: freshUser.department,
      degreeProgram: freshUser.degreeProgram,
      image: freshUser.image,
      isVerifiedStudent: Boolean(freshUser.isVerifiedStudent),
      role: freshUser.role,
      isSuspended: Boolean(freshUser.isSuspended),
      createdAt: freshUser.createdAt,
    };
  } catch {
    return null;
  }
}

export async function requireAdmin(): Promise<SessionUser | null> {
  const current = await getCurrentUser();
  if (!current || current.role !== "admin" || current.isSuspended) {
    return null;
  }
  return current;
}

export async function requireStudent(): Promise<SessionUser | null> {
  const current = await getCurrentUser();
  if (!current || current.role !== "student" || current.isSuspended) {
    return null;
  }
  return current;
}

export function getStudentMutationError(
  current: SessionUser | null,
  unauthenticatedMessage = "Authentication required."
): { error: string; status: number } | null {
  if (!current) {
    return { error: unauthenticatedMessage, status: 401 };
  }
  if (current.isSuspended) {
    return { error: "This account is currently suspended", status: 403 };
  }
  if (current.role === "admin") {
    return {
      error:
        "Admin accounts supervise the platform and cannot list or borrow items",
      status: 403,
    };
  }
  if (!current.isVerifiedStudent) {
    return { error: "Verify your UVAS email before using the marketplace.", status: 403 };
  }
  return null;
}
