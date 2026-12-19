import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { user as userTable } from "@/db/schema";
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
    if (isSuspended && (!reason || reason.length < 3)) {
      return NextResponse.json({ error: "Give a short reason for suspension." }, { status: 400 });
    }
    const sql = db.$client;
    const [, changed] = await sql.transaction([
      sql`SELECT id FROM "user" WHERE id = ${id} FOR UPDATE`,
      sql`WITH changed AS (
        UPDATE "user" SET is_suspended = ${isSuspended}, updated_at = now()
        WHERE id = ${id} AND role = 'student' AND (
          NOT ${isSuspended} OR NOT EXISTS (
            SELECT 1 FROM bookings b JOIN items i ON i.id = b.item_id
            WHERE (b.renter_id = ${id} OR i.owner_id = ${id})
              AND (b.status IN ('approved','active') OR (b.status = 'disputed' AND b.deposit_status = 'held'))
          )
        ) RETURNING id
      )
      INSERT INTO admin_audit_logs (id, admin_id, action, target_type, target_id, details)
      SELECT ${crypto.randomUUID()}, ${admin.id}, ${isSuspended ? "SUSPEND_USER" : "UNSUSPEND_USER"},
        'user', id, ${reason || "Restored student account"} FROM changed RETURNING id`,
    ]);
    if (!changed.length) {
      return NextResponse.json({ error: "Resolve approved or active bookings and open disputes before suspension." }, { status: 409 });
    }
    return NextResponse.json({ user: { id, isSuspended } });
  } catch (error) {
    console.error("PATCH /api/admin/users/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update user status." },
      { status: 500 }
    );
  }
}
