import { z } from "zod";
import { db } from "@/db";
import { adminAuditLogs } from "@/db/schema";
import { requireAdmin } from "@/lib/auth-server";
import { getAdminOverviewData } from "@/lib/admin-data";
import { bookingRef, depositLabel } from "@/lib/booking";
import { buildSafeCsv, type CsvCell } from "@/lib/csv";
import { countLabel, filterLedger, filterListings, filterUsers, LEDGER_MODE, reportNames } from "@/lib/ledger";

const requestSchema = z.object({
  name: z.enum(reportNames),
  range: z.enum(["today", "7d", "30d", "all"]).default("all"),
  search: z.string().max(500).default(""),
  status: z.string().max(40).default("all"),
  method: z.string().max(60).default("all"),
  deposit: z.string().max(40).default("all"),
});

export async function POST(request: Request) {
  const admin = await requireAdmin();
  if (!admin) return Response.json({ error: "Not found" }, { status: 404 });
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid export scope." }, { status: 400 });
  const filters = parsed.data;
  const { name } = filters;
  const data = await getAdminOverviewData(filters.range);
  let headers: string[];
  let rows: CsvCell[][];
  switch (name) {
    case "bookings":
    case "payments":
      headers = ["booking_ref", "requested_pkt", "item", "category", "renter_name", "renter_roll_number",
        "owner_name", "owner_roll_number", "start_date", "end_date", "days", "gross_rental_pkr",
        "owner_commission_12pct", "owner_net_88pct", "deposit_pkr", "pickup_point", "payment_method",
        "payment_reference", "payment_status", "deposit_status", "booking_status", "handover_pkt", "return_pkt"];
      rows = filterLedger(data.bookings, filters).map(b => [
        bookingRef(b.id), b.createdAtPkt, b.itemTitle, b.itemCategory, b.renterName, b.renterRollNumber,
        b.ownerName, b.ownerRollNumber, b.startDate, b.endDate, b.daysCount, b.subtotalPkr,
        b.commissionPkr, b.ownerPayoutPkr, b.depositPkr, b.pickupPoint, b.paymentMethod,
        b.paymentReference, b.paymentStatus, depositLabel(b), b.status, b.handedOverAt, b.returnedAt,
      ]);
      break;
    case "monthly":
      headers = ["request_month_pkt", "bookings", "gross_rental_volume_pkr", "commission_earned_12pct",
        "commission_pending_12pct", "owner_net_earnings_88pct", "deposits_held_pkr", "deposits_released_pkr", "ledger_mode"];
      rows = data.monthlyFinancials.map(m => [m.month, m.bookingsCount, m.gmvPkr, m.earnedPkr,
        m.pendingPkr, m.ownerPayoutsPkr, m.depositsHeldPkr, m.depositsReleasedPkr, LEDGER_MODE]);
      break;
    case "users":
      headers = ["id", "name", "email", "role", "roll_number", "department", "uvas_verification",
        "suspended", "listings", "rentals", "created_pkt"];
      rows = filterUsers(data.users, filters.search).map(u => [u.id, u.name, u.email, u.role,
        u.rollNumber, u.department, u.role === "admin" ? "N/A (Admin)" : u.isVerifiedStudent,
        u.isSuspended, u.listingsCount, u.rentalsCount, u.createdAtPkt]);
      break;
    case "listings":
      headers = ["id", "title", "category", "condition", "daily_price_pkr", "deposit_pkr",
        "pickup_point", "available", "owner_name", "owner_roll_number", "owner_email",
        "bookings", "last_booked_pkt", "created_pkt"];
      rows = filterListings(data.listings, filters.search).map(l => [l.id, l.title, l.category,
        l.condition, l.dailyPricePkr, l.depositPkr, l.campusPickupPoint, l.isAvailable,
        l.ownerName, l.ownerRollNumber, l.ownerEmail, l.bookingsCount, l.lastBookedDate, l.createdAtPkt]);
      break;
    case "audit":
      headers = ["timestamp_pkt", "admin_email", "action", "target", "details"];
      rows = data.auditLogs.map(l => [l.createdAtPkt, l.adminEmail, l.action,
        l.targetType + ":" + (l.targetType === "booking" ? bookingRef(l.targetId) : l.targetId), l.details]);
      break;
  }

  // Log the actual server-side snapshot before returning any CSV bytes.
  const csv = buildSafeCsv(headers, rows);
  await db.insert(adminAuditLogs).values({
    id: crypto.randomUUID(), adminId: admin.id, action: "EXPORT_CSV", targetType: "export",
    targetId: name, details: name + " CSV · " + countLabel(rows.length, "row"),
  });
  return new Response(csv, { headers: {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="borrowbox-${name}_${data.todayPkt}.csv"`,
    "Cache-Control": "private, no-store",
  } });
}
