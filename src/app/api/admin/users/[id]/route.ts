import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { adminAuditLogs, user as userTable } from "@/db/schema";
import { requireAdmin } from "@/lib/auth-server";

const updateUserStatusSchema = z.object({
  isSuspended: z.boolean(),
  reason: z.string().trim().max(300).optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    const { id } = await params;
    const [target] = await db
      .select()
      .from(userTable)
      .where(eq(userTable.id, id))
      .limit(1);

    if (!target) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    if (target.id === admin.id || target.role === "admin") {
      return NextResponse.json(
        { error: "Cannot suspend yourself or another admin account." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = updateUserStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message ?? "Invalid user update." },
        { status: 400 }
      );
    }

    const { isSuspended, reason } = parsed.data;
    const [updated] = await db
      .update(userTable)
      .set({ isSuspended })
      .where(eq(userTable.id, id))
      .returning();

    await db.insert(adminAuditLogs).values({
      id: crypto.randomUUID(),
      adminId: admin.id,
      action: isSuspended ? "SUSPEND_USER" : "UNSUSPEND_USER",
      targetType: "user",
      targetId: id,
      details:
        reason ||
        `${isSuspended ? "Suspended" : "Restored"} student account ${target.email}`,
    });

    return NextResponse.json({ user: updated }, { status: 200 });
  } catch (error) {
    console.error("PATCH /api/admin/users/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update user status." },
      { status: 500 }
    );
  }
}
