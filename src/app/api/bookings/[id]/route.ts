import { NextResponse } from "next/server";
import { and, eq, inArray, ne } from "drizzle-orm";
import { db } from "@/db";
import { bookings, items } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth-server";
import { bookingActionSchema } from "@/lib/validations";
import { datesOverlap } from "@/lib/pricing";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const { id } = await params;
    const [row] = await db
      .select({
        booking: bookings,
        ownerId: items.ownerId,
      })
      .from(bookings)
      .innerJoin(items, eq(bookings.itemId, items.id))
      .where(eq(bookings.id, id))
      .limit(1);

    if (!row) {
      return NextResponse.json(
        { error: "Booking not found." },
        { status: 404 }
      );
    }

    if (row.ownerId !== user.id) {
      return NextResponse.json(
        { error: "Only the item owner can manage this booking." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = bookingActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.errors[0]?.message ?? "Invalid booking action.",
        },
        { status: 400 }
      );
    }

    const current = row.booking;
    const actionData = parsed.data;

    if (actionData.action === "approve") {
      if (current.status !== "requested") {
        return NextResponse.json(
          { error: "Only pending requests can be approved." },
          { status: 400 }
        );
      }

      const otherActive = await db
        .select({
          id: bookings.id,
          startDate: bookings.startDate,
          endDate: bookings.endDate,
        })
        .from(bookings)
        .where(
          and(
            eq(bookings.itemId, current.itemId),
            ne(bookings.id, current.id),
            inArray(bookings.status, ["approved", "active"])
          )
        );

      const conflict = otherActive.some((b) =>
        datesOverlap(b.startDate, b.endDate, current.startDate, current.endDate)
      );

      if (conflict) {
        return NextResponse.json(
          {
            error:
              "Cannot approve: these dates now overlap with another active rental.",
          },
          { status: 409 }
        );
      }

      const [updated] = await db
        .update(bookings)
        .set({
          status: "active",
          depositStatus: "held",
        })
        .where(eq(bookings.id, current.id))
        .returning();

      return NextResponse.json({ booking: updated }, { status: 200 });
    }

    if (actionData.action === "decline") {
      if (current.status !== "requested") {
        return NextResponse.json(
          { error: "Only pending requests can be declined." },
          { status: 400 }
        );
      }

      const [updated] = await db
        .update(bookings)
        .set({
          status: "declined",
        })
        .where(eq(bookings.id, current.id))
        .returning();

      return NextResponse.json({ booking: updated }, { status: 200 });
    }

    if (actionData.action === "return") {
      if (current.status !== "active" && current.status !== "approved") {
        return NextResponse.json(
          { error: "Only active rentals can be marked as returned." },
          { status: 400 }
        );
      }

      const [updated] = await db
        .update(bookings)
        .set({
          status: "returned",
          conditionConfirmed: true,
          depositStatus: "released",
        })
        .where(eq(bookings.id, current.id))
        .returning();

      return NextResponse.json({ booking: updated }, { status: 200 });
    }

    if (actionData.action === "dispute") {
      if (current.status !== "active" && current.status !== "approved") {
        return NextResponse.json(
          { error: "Only active rentals can be marked as disputed." },
          { status: 400 }
        );
      }

      const [updated] = await db
        .update(bookings)
        .set({
          status: "disputed",
          depositStatus: "deducted",
          disputeNote: actionData.disputeNote,
        })
        .where(eq(bookings.id, current.id))
        .returning();

      return NextResponse.json({ booking: updated }, { status: 200 });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (error) {
    console.error("PATCH /api/bookings/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update booking." },
      { status: 500 }
    );
  }
}
