import { NextResponse } from "next/server";
import { and, eq, inArray, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { adminAuditLogs, bookings, items } from "@/db/schema";
import { requireAdmin } from "@/lib/auth-server";

const moderateItemSchema = z.object({
  isAvailable: z.boolean(),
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
    const [existing] = await db
      .select()
      .from(items)
      .where(eq(items.id, id))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Item not found." }, { status: 404 });
    }

    const body = await request.json();
    const parsed = moderateItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message ?? "Invalid item moderation." },
        { status: 400 }
      );
    }

    const { isAvailable, reason } = parsed.data;
    const [updated] = await db
      .update(items)
      .set({ isAvailable })
      .where(eq(items.id, id))
      .returning();

    await db.insert(adminAuditLogs).values({
      id: crypto.randomUUID(),
      adminId: admin.id,
      action: isAvailable ? "RESTORE_ITEM" : "PAUSE_ITEM",
      targetType: "item",
      targetId: id,
      details:
        reason ||
        `${isAvailable ? "Restored" : "Paused"} listing "${existing.title}"`,
    });

    return NextResponse.json({ item: updated }, { status: 200 });
  } catch (error) {
    console.error("PATCH /api/admin/items/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to moderate listing." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    const { id } = await params;
    const [existing] = await db
      .select()
      .from(items)
      .where(eq(items.id, id))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Item not found." }, { status: 404 });
    }

    const activeBookings = await db
      .select({ id: bookings.id })
      .from(bookings)
      .where(
        and(
          eq(bookings.itemId, id),
          or(
            inArray(bookings.status, ["approved", "active"]),
            and(eq(bookings.status, "disputed"), eq(bookings.depositStatus, "held"))
          )
        )
      )
      .limit(1);

    if (activeBookings.length > 0) {
      return NextResponse.json(
        {
          error:
            "Cannot remove listing while it has active or approved rentals. Pause the listing instead.",
        },
        { status: 400 }
      );
    }

    await db.delete(items).where(eq(items.id, id));

    await db.insert(adminAuditLogs).values({
      id: crypto.randomUUID(),
      adminId: admin.id,
      action: "DELETE_ITEM",
      targetType: "item",
      targetId: id,
      details: `Removed listing "${existing.title}"`,
    });

    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    console.error("DELETE /api/admin/items/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to remove listing." },
      { status: 500 }
    );
  }
}
