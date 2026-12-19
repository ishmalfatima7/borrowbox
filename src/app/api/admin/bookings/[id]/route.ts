import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { adminAuditLogs, bookings } from "@/db/schema";
import { requireAdmin } from "@/lib/auth-server";

const resolveDisputeSchema = z.object({
  resolution: z.enum(["release", "deduct"]),
  note: z.string().trim().max(500).optional(),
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
      .from(bookings)
      .where(eq(bookings.id, id))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    if (existing.status !== "disputed" || existing.depositStatus !== "held") {
      return NextResponse.json(
        { error: "Only disputed bookings can be resolved by admin." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const parsed = resolveDisputeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message ?? "Invalid dispute action." },
        { status: 400 }
      );
    }

    const { resolution, note } = parsed.data;
    const isRelease = resolution === "release";

    const updatedNote = note
      ? `${existing.disputeNote ? `${existing.disputeNote} | ` : ""}Admin (${isRelease ? "Released" : "Deducted"}): ${note}`
      : existing.disputeNote;

    const [updated] = await db
      .update(bookings)
      .set({
        status: isRelease ? "returned" : "disputed",
        depositStatus: isRelease ? "released" : "deducted",
        conditionConfirmed: isRelease ? true : existing.conditionConfirmed,
        returnedAt: isRelease ? new Date() : existing.returnedAt,
        disputeNote: updatedNote,
      })
      .where(and(eq(bookings.id, id), eq(bookings.status, "disputed"), eq(bookings.depositStatus, "held")))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Dispute already resolved." }, { status: 409 });
    }

    await db.insert(adminAuditLogs).values({
      id: crypto.randomUUID(),
      adminId: admin.id,
      action: isRelease ? "RESOLVE_DISPUTE_RELEASE" : "RESOLVE_DISPUTE_DEDUCT",
      targetType: "booking",
      targetId: id,
      details:
        note ||
        (isRelease
          ? "Released security deposit to renter."
          : "Deducted security deposit for owner."),
    });

    return NextResponse.json({ booking: updated }, { status: 200 });
  } catch (error) {
    console.error("PATCH /api/admin/bookings/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to resolve booking dispute." },
      { status: 500 }
    );
  }
}
