import type { AdminBookingRow } from "@/lib/admin-data";
import { bookingRef, depositLabel, formatDay } from "@/lib/booking";
import { formatPkr } from "@/lib/pricing";
import { totals } from "@/lib/ledger";

export function PaymentSummary({ rows }: { rows: AdminBookingRow[] }) {
  const t = totals(rows);
  return (
    <div className="grid gap-3 md:grid-cols-3">
      {[
        ["Gross Rental Volume", formatPkr(t.gmvPkr)],
        ["Commission (Earned / Pending)", formatPkr(t.earnedPkr) + " / " + formatPkr(t.pendingPkr)],
        ["Tracked Deposits (Held / Released)", formatPkr(t.depositsHeldPkr) + " / " + formatPkr(t.depositsReleasedPkr)],
      ].map(([label, value]) => (
        <div className="rounded-2xl border bg-white p-4 shadow-sm" key={label}>
          <p className="text-xs font-medium text-slate-600">{label}</p>
          <p className="mt-2 font-extrabold tabular-nums text-emerald-900">{value}</p>
        </div>
      ))}
    </div>
  );
}

const bookingColumns = ["Booking Ref", "Requested (PKT)", "Rental Dates", "Item", "Renter", "Owner",
  "Booking Status", "Handover / PIN", "Inspect"];
const paymentColumns = ["Booking Ref", "Method & Ref", "Gross Rental", "12% Commission", "88% Owner Net",
  "Deposit & Status", "Inspect"];

function Person({ name, roll }: { name: string; roll: string }) {
  return (
    <td>
      <p className="font-semibold">{name}</p>
      <span className="whitespace-nowrap text-[11px] text-slate-500">{roll}</span>
    </td>
  );
}

export function BookingLedger({ rows, payments, inspect, reset }: {
  reset: () => void;
  rows: AdminBookingRow[];
  payments: boolean;
  inspect: (booking: AdminBookingRow) => void;
}) {
  if (!rows.length) return (
    <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border bg-white p-4 text-sm text-slate-600">
      No bookings match these filters.
      <button type="button" onClick={reset} className="min-h-11 font-semibold text-emerald-800 underline">Reset filters</button>
    </div>
  );
  const columns = payments ? paymentColumns : bookingColumns;
  return (
    <div className="w-full overflow-x-auto rounded-2xl border bg-white shadow-sm">
      <table className="w-full text-left text-xs">
        <thead className="bg-slate-100 text-slate-600">
          <tr>{columns.map(label => (
            <th key={label} scope="col" className={`whitespace-nowrap px-2 py-3 2xl:px-3 ${label === "Requested (PKT)" ? "hidden xl:table-cell" : ""}`}>
              {label}
            </th>
          ))}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-slate-800 [&_td]:px-2 2xl:[&_td]:px-3 [&_td]:py-4">
          {rows.map(b => (
            <tr key={b.id} className="hover:bg-slate-50">
              <td className="whitespace-nowrap font-mono font-semibold">{bookingRef(b.id)}</td>
              {payments ? (
                <>
                  <td className="min-w-40">
                    <p className="font-semibold">{b.paymentMethod}</p>
                    <span className="block break-all text-slate-500">{b.paymentReference || "No transaction reference"}</span>
                    <span className="capitalize text-slate-500">{b.paymentStatus.replaceAll("_", " ")}</span>
                  </td>
                  <td className="whitespace-nowrap font-semibold">{formatPkr(b.subtotalPkr)}</td>
                  <td className="whitespace-nowrap">
                    {formatPkr(b.commissionPkr)}
                    <span className="block text-slate-500">{b.status === "returned" ? "Earned"
                      : ["approved", "active"].includes(b.status) ? "Pending" : "Not earned"}</span>
                  </td>
                  <td className="whitespace-nowrap">{formatPkr(b.ownerPayoutPkr)}</td>
                  <td className="whitespace-nowrap">
                    {formatPkr(b.depositPkr)}
                    <span className="block font-semibold text-slate-600">{depositLabel(b)}</span>
                  </td>
                </>
              ) : (
                <>
                  <td className="hidden xl:table-cell">
                    {formatDay(b.createdAtDatePkt)}<br />{b.createdAtPkt.split(" ")[1]}
                  </td>
                  <td className="whitespace-nowrap">{formatDay(b.startDate)}<br />→ {formatDay(b.endDate)}</td>
                  <td className="min-w-44 max-w-xs 2xl:min-w-56 font-semibold">
                    <span className="line-clamp-2" title={b.itemTitle}>{b.itemTitle}</span>
                  </td>
                  <Person name={b.renterName} roll={b.renterRollNumber} />
                  <Person name={b.ownerName} roll={b.ownerRollNumber} />
                  <td><span className="rounded-full bg-slate-100 px-2 py-1 font-semibold capitalize">{b.status}</span></td>
                  <td>{b.pickupPin ? <span className="whitespace-nowrap">PIN ••••</span> : b.handedOverAt || "—"}</td>
                </>
              )}
              <td>
                <button type="button" onClick={() => inspect(b)}
                  className="rounded-lg border border-emerald-200 px-3 py-2 font-semibold text-emerald-800 hover:bg-emerald-50">
                  Inspect
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
