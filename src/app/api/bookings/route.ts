import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { bookings, items } from "@/db/schema";
import { getCurrentUser, getStudentMutationError } from "@/lib/auth-server";
import { getKarachiToday } from "@/lib/date";
import { receiptSource } from "@/lib/receipts";
import { createBookingSchema } from "@/lib/validations";
import {
  calculateBookingPricing,
  calculateDaysCount,
  datesOverlap,
} from "@/lib/pricing";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    const accessErr = getStudentMutationError(
      user,
      "Please sign in to request a rental."
    );
    if (accessErr || !user) {
      return NextResponse.json(
        { error: accessErr?.error ?? "Authentication required." },
        { status: accessErr?.status ?? 401 }
      );
    }

    const body = await request.json();
    const parsed = createBookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.errors[0]?.message ?? "Invalid booking details.",
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const {
      itemId,
      startDate,
      endDate,
      pickupPoint,
      paymentMethod,
      paymentReference,
      paymentReceiptUrl,
    } = parsed.data;

    if (paymentReceiptUrl && !receiptSource(paymentReceiptUrl, user.id)) {
      return NextResponse.json({ error: "Upload a valid payment receipt." }, { status: 400 });
    }

    if (startDate < getKarachiToday()) {
      return NextResponse.json(
        { error: "Pickup date cannot be in the past." },
        { status: 400 }
      );
    }

    const [item] = await db
      .select()
      .from(items)
      .where(eq(items.id, itemId))
      .limit(1);

    if (!item) {
      return NextResponse.json({ error: "Item not found." }, { status: 404 });
    }

    if (!item.isAvailable) {
      return NextResponse.json(
        { error: "This item is currently paused by the owner." },
        { status: 400 }
      );
    }

    if (item.ownerId === user.id) {
      return NextResponse.json(
        { error: "You cannot borrow your own listed item." },
        { status: 400 }
      );
    }

    const conflictingBookings = await db
      .select({
        id: bookings.id,
        startDate: bookings.startDate,
        endDate: bookings.endDate,
      })
      .from(bookings)
      .where(
        and(
          eq(bookings.itemId, itemId),
          inArray(bookings.status, ["approved", "active"])
        )
      );

    const hasConflict = conflictingBookings.some((b) =>
      datesOverlap(b.startDate, b.endDate, startDate, endDate)
    );

    if (hasConflict) {
      return NextResponse.json(
        {
          error:
            "Those dates overlap with an existing confirmed rental. Please pick different dates.",
        },
        { status: 409 }
      );
    }

    const daysCount = calculateDaysCount(startDate, endDate);
    if (daysCount > 30) {
      return NextResponse.json(
        { error: "Maximum rental duration is 30 days per request." },
        { status: 400 }
      );
    }

    const pricing = calculateBookingPricing(
      item.dailyPricePkr,
      item.depositPkr,
      daysCount
    );

    const isCash = paymentMethod === "Cash on Campus Handover";
    const paymentStatus = isCash ? "pending_handover" : "paid_simulated";
    const cleanRef =
      !isCash && paymentReference && paymentReference.trim().length > 0
        ? paymentReference.trim()
        : null;

    const [created] = await db
      .insert(bookings)
      .values({
        id: crypto.randomUUID(),
        itemId,
        renterId: user.id,
        startDate,
        endDate,
        daysCount: pricing.daysCount,
        subtotalPkr: pricing.subtotalPkr,
        commissionPkr: pricing.commissionPkr,
        ownerPayoutPkr: pricing.ownerPayoutPkr,
        depositPkr: pricing.depositPkr,
        pickupPoint,
        paymentMethod,
        paymentReference: cleanRef,
        paymentReceiptUrl: isCash ? null : paymentReceiptUrl,
        paymentStatus,
        depositStatus: "unpaid",
        status: "requested",
        conditionConfirmed: false,
      })
      .returning({
        id: bookings.id, status: bookings.status, subtotalPkr: bookings.subtotalPkr,
        depositPkr: bookings.depositPkr, paymentReceiptUrl: bookings.paymentReceiptUrl,
      });

    return NextResponse.json({ booking: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/bookings error:", error);
    return NextResponse.json(
      { error: "Failed to submit rental request." },
      { status: 500 }
    );
  }
}
