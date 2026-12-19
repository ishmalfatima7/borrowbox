import { randomInt } from "node:crypto";
import { cancellationDeadline, DAY_MS } from "@/lib/booking";
import { and, eq, gte, inArray, isNull, lte, ne, notExists, sql } from "drizzle-orm";
import { db } from "@/db";
import { bookings, items, user as students } from "@/db/schema";
import { getCurrentUser, getStudentMutationError } from "@/lib/auth-server";
import { allowCodeAttempt } from "@/lib/code-attempts";
import { bookingActionSchema } from "@/lib/validations";

const fail = (error: string, status = 400) => Response.json({ error }, { status });
const resultFields = {
  id: bookings.id, status: bookings.status, depositStatus: bookings.depositStatus,
  handedOverAt: bookings.handedOverAt, returnedAt: bookings.returnedAt,
  paymentStatus: bookings.paymentStatus, conditionConfirmed: bookings.conditionConfirmed,
};

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    const access = getStudentMutationError(user);
    if (!user || access) return fail(access?.error ?? "Authentication required.", access?.status ?? 401);

    const { id } = await params;
    const parsed = bookingActionSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return fail(parsed.error.errors[0]?.message ?? "Invalid booking action.");
    const data = parsed.data;
    const [row] = await db.select({ booking: bookings, ownerId: items.ownerId })
      .from(bookings).innerJoin(items, eq(bookings.itemId, items.id))
      .where(eq(bookings.id, id)).limit(1);
    if (!row) return fail("Booking not found.", 404);

    const current = row.booking;
    const renterAction = ["cancel", "report-return", "escalate-return"].includes(data.action);
    if (renterAction ? current.renterId !== user.id : row.ownerId !== user.id) {
      return fail("You cannot perform this booking action.", 403);
    }
    const cancellingApproved = data.action === "cancel" && current.status === "approved";
    const expected = data.action === "handover" || cancellingApproved ? "approved"
      : ["return", "dispute", "report-return", "escalate-return"].includes(data.action) ? "active" : "requested";
    if (cancellingApproved && Date.now() > cancellationDeadline(current.startDate)) {
      return fail("Pickup is less than 24 hours away. Contact the owner for agreement.", 409);
    }
    if (current.status !== expected) return fail("This action requires a " + expected + " booking.");

    // Compare the status again on write so cancellation, approval and return
    // cannot overwrite a simultaneous transition.
    const unchanged = and(eq(bookings.id, id), eq(bookings.status, expected),
      cancellingApproved ? sql`now() <= ${new Date(cancellationDeadline(current.startDate)).toISOString()}::timestamptz` : undefined,
      data.action === "report-return" ? isNull(bookings.returnedAt) : undefined
    );
    if (data.action === "approve") {
      const overlap = db.select({ id: bookings.id }).from(bookings).where(and(
        eq(bookings.itemId, current.itemId), ne(bookings.id, id),
        inArray(bookings.status, ["approved", "active"]),
        lte(bookings.startDate, current.endDate), gte(bookings.endDate, current.startDate)
      ));
      // Separate statements in one Neon transaction. Competing approvals lock
      // the same listing before taking a fresh snapshot for the overlap check.
      const parties = [row.ownerId, current.renterId];
      const suspended = db.select({ id: students.id }).from(students)
        .where(and(inArray(students.id, parties), eq(students.isSuspended, true)));
      const [, , [booking]] = await db.batch([
        db.select({ id: students.id }).from(students).where(inArray(students.id, parties))
          .orderBy(students.id).for("update"),
        db.select({ id: items.id }).from(items).where(eq(items.id, current.itemId)).for("update"),
        db.update(bookings).set({
          status: "approved", depositStatus: "unpaid", pickupPin: randomInt(1000, 10000).toString(),
        }).where(and(unchanged, notExists(overlap), notExists(suspended))).returning(resultFields),
      ]);
      if (!booking) return fail("The request changed, a participant is suspended, or the dates overlap a confirmed rental.", 409);
      return Response.json({ booking });
    }

    let changes: Partial<typeof bookings.$inferInsert>;
    switch (data.action) {
      case "decline":
        changes = { status: "declined", depositStatus: "unpaid" };
        break;
      case "cancel":
        changes = { status: "cancelled", depositStatus: "unpaid", pickupPin: null,
          paymentStatus: current.paymentStatus === "paid_simulated" ? "refunded_simulated" : "cancelled" };
        break;
      case "report-return":
        if (current.returnedAt) return fail("Return already reported.", 409);
        // A renter report starts inspection only. It cannot release funds or mark the rental returned.
        changes = { returnedAt: new Date() };
        break;
      case "escalate-return":
        if (!current.returnedAt || current.returnedAt.getTime() + DAY_MS > Date.now()) {
          return fail("Allow 24 hours from the reported handback for inspection.", 409);
        }
        changes = { status: "disputed", depositStatus: "held",
          disputeNote: "Renter reported return more than 24 hours ago. Owner confirmation outstanding." };
        break;
      case "handover":
        if (!await allowCodeAttempt("handover:" + id)) {
          return fail("Too many PIN attempts. Try again in 10 minutes.", 429);
        }
        if (data.pickupPin !== current.pickupPin) return fail("Incorrect Meetup PIN.");
        changes = { status: "active", paymentStatus: "paid_simulated", depositStatus: "held", handedOverAt: new Date(), pickupPin: null };
        break;
      case "return":
        changes = { status: "returned", depositStatus: "released", conditionConfirmed: true, returnedAt: current.returnedAt ?? new Date() };
        break;
      case "dispute":
        changes = { status: "disputed", depositStatus: "held", disputeNote: data.disputeNote };
        break;
    }
    const [booking] = await db.update(bookings).set(changes)
      .where(and(unchanged, data.action === "handover" ? eq(bookings.pickupPin, data.pickupPin) : undefined))
      .returning(resultFields);
    if (!booking) return fail("Booking changed. Refresh and try again.", 409);
    return Response.json({ booking });
  } catch {
    return fail("Failed to update booking.", 500);
  }
}
