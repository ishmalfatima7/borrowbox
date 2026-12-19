import type { AdminBookingRow, AdminListingRow, AdminUserRow } from "./admin-data";
import { bookingRef, depositLabel } from "./booking";

export function totals(rows: AdminBookingRow[]) {
  const result = {
    gmvPkr: 0, earnedPkr: 0, pendingPkr: 0, ownerPayoutsPkr: 0,
    depositsHeldPkr: 0, depositsReleasedPkr: 0,
  };
  for (const b of rows) {
    const pending = b.status === "approved" || b.status === "active";
    if (pending || b.status === "returned" || b.status === "disputed") result.gmvPkr += b.subtotalPkr;
    if (b.status === "returned") {
      result.earnedPkr += b.commissionPkr;
      result.ownerPayoutsPkr += b.ownerPayoutPkr;
    }
    if (pending) result.pendingPkr += b.commissionPkr;
    if (b.depositStatus === "held") result.depositsHeldPkr += b.depositPkr;
    if (b.depositStatus === "released") result.depositsReleasedPkr += b.depositPkr;
  }
  return result;
}

export function countLabel(n: number, noun: string) {
  return n + " " + noun + (n === 1 ? "" : "s");
}

export type LedgerFilters = { search: string; status: string; method: string; deposit: string };

function matches(query: string, ...fields: string[]) {
  return fields.some(field => field.toLowerCase().includes(query.trim().toLowerCase()));
}

export function filterLedger(rows: AdminBookingRow[], filters: LedgerFilters) {
  return rows.filter(b =>
    (filters.status === "all" || b.status === filters.status) &&
    (filters.method === "all" || b.paymentMethod === filters.method) &&
    (filters.deposit === "all" || depositLabel(b) === filters.deposit) &&
    matches(filters.search, b.id, bookingRef(b.id), b.itemTitle, b.renterName, b.renterRollNumber,
      b.ownerName, b.ownerRollNumber, b.paymentReference ?? "")
  );
}

export function filterUsers(rows: AdminUserRow[], search: string) {
  return rows.filter(u => matches(search, u.name, u.email, u.rollNumber, u.department));
}

export function filterListings(rows: AdminListingRow[], search: string) {
  return rows.filter(l => matches(search, l.title, l.category, l.ownerName, l.ownerRollNumber, l.campusPickupPoint));
}

export const LEDGER_MODE = "SIMULATED_LEDGER_NO_REAL_MONEY";

export const reportNames = ["bookings", "payments", "monthly", "users", "listings", "audit"] as const;
export type ReportName = typeof reportNames[number];
