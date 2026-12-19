import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { bookings, items, reviews } from "@/db/schema";
import { getCurrentUser, getStudentMutationError } from "@/lib/auth-server";
import { createReviewSchema } from "@/lib/validations";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    const accessErr = getStudentMutationError(user);
    if (accessErr || !user) {
      return NextResponse.json(
        { error: accessErr?.error ?? "Authentication required." },
        { status: accessErr?.status ?? 401 }
      );
    }

    const body = await request.json();
    const parsed = createReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.errors[0]?.message ?? "Invalid review details.",
        },
        { status: 400 }
      );
    }

    const { bookingId, rating, comment, tags } = parsed.data;

    const [row] = await db
      .select({
        booking: bookings,
        ownerId: items.ownerId,
      })
      .from(bookings)
      .innerJoin(items, eq(bookings.itemId, items.id))
      .where(eq(bookings.id, bookingId))
      .limit(1);

    if (!row) {
      return NextResponse.json(
        { error: "Booking not found." },
        { status: 404 }
      );
    }

    if (row.booking.status !== "returned") {
      return NextResponse.json(
        { error: "Reviews can only be submitted after the item is returned." },
        { status: 400 }
      );
    }

    let revieweeId: string;
    if (user.id === row.booking.renterId) {
      revieweeId = row.ownerId;
    } else if (user.id === row.ownerId) {
      revieweeId = row.booking.renterId;
    } else {
      return NextResponse.json(
        { error: "You are not a participant in this booking." },
        { status: 403 }
      );
    }

    const [existing] = await db
      .select({ id: reviews.id })
      .from(reviews)
      .where(
        and(
          eq(reviews.bookingId, bookingId),
          eq(reviews.reviewerId, user.id)
        )
      )
      .limit(1);

    if (existing) {
      return NextResponse.json(
        { error: "You have already submitted a review for this rental." },
        { status: 409 }
      );
    }

    const [created] = await db
      .insert(reviews)
      .values({
        id: crypto.randomUUID(),
        bookingId,
        reviewerId: user.id,
        revieweeId,
        rating,
        comment,
        tags,
      })
      .returning();

    return NextResponse.json({ review: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/reviews error:", error);
    return NextResponse.json(
      { error: "Failed to submit review." },
      { status: 500 }
    );
  }
}
