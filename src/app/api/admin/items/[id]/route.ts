import { NextResponse } from "next/server";
import { removeListing } from "@/lib/remove-listing";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { adminAuditLogs, items } from "@/db/schema";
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
    if (!isAvailable && (!reason || reason.length < 3)) {
      return NextResponse.json({ error: "Give a short reason for pausing this listing." }, { status: 400 });
    }
    const [[updated]] = await db.batch([
      db.update(items).set({ isAvailable }).where(eq(items.id, id)).returning(),
      db.insert(adminAuditLogs).values({
        id: crypto.randomUUID(), adminId: admin.id, action: isAvailable ? "RESTORE_ITEM" : "PAUSE_ITEM",
        targetType: "item", targetId: id, details: reason || "Restored " + existing.title,
      }),
    ]);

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

    const reason = z.string().trim().min(3).max(300).safeParse(
      (await _request.json().catch(() => null))?.reason
    );
    if (!reason.success) return NextResponse.json({ error: "Give a short reason for removal." }, { status: 400 });
    if (!await removeListing(id, admin.id, reason.data)) {
      return NextResponse.json({
        error: "Cannot delete a listing with an approved or active booking or an unresolved deposit dispute.",
      }, { status: 409 });
    }

    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    console.error("DELETE /api/admin/items/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to remove listing." },
      { status: 500 }
    );
  }
}
