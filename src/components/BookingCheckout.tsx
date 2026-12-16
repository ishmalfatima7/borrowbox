"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  MapPin,
  Wallet,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { CAMPUS_PICKUP_POINTS, PAYMENT_METHODS } from "@/lib/constants";
import {
  addDaysIsoDate,
  calculateBookingPricing,
  calculateDaysCount,
  datesOverlap,
  formatPkr,
  getTodayIsoDate,
} from "@/lib/pricing";

interface BlockedRange {
  id: string;
  startDate: string;
  endDate: string;
  status: string;
}

interface BookingCheckoutProps {
  itemId: string;
  dailyPricePkr: number;
  depositPkr: number;
  defaultPickupPoint: string;
  isAvailable: boolean;
  isOwner: boolean;
  isLoggedIn: boolean;
  blockedBookings: BlockedRange[];
}

export function BookingCheckout({
  itemId,
  dailyPricePkr,
  depositPkr,
  defaultPickupPoint,
  isAvailable,
  isOwner,
  isLoggedIn,
  blockedBookings,
}: BookingCheckoutProps) {
  const router = useRouter();
  const today = useMemo(() => getTodayIsoDate(), []);

  // Pick a clean default date that avoids blocked ranges if possible
  const initialStart = useMemo(() => {
    let candidate = addDaysIsoDate(today, 1);
    for (let i = 0; i < 30; i++) {
      const hasHit = blockedBookings.some((b) =>
        datesOverlap(b.startDate, b.endDate, candidate, candidate)
      );
      if (!hasHit) return candidate;
      candidate = addDaysIsoDate(candidate, 1);
    }
    return addDaysIsoDate(today, 1);
  }, [today, blockedBookings]);

  const [startDate, setStartDate] = useState(initialStart);
  const [endDate, setEndDate] = useState(initialStart);
  const [pickupPoint, setPickupPoint] = useState(defaultPickupPoint);
  const [paymentMethod, setPaymentMethod] = useState<string>(
    PAYMENT_METHODS[0]
  );
  const [paymentReference, setPaymentReference] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successId, setSuccessId] = useState<string | null>(null);

  // Upcoming 28-day visual availability strip
  const upcomingDays = useMemo(() => {
    const list: Array<{ date: string; label: string; isBlocked: boolean }> = [];
    for (let i = 0; i < 21; i++) {
      const dateStr = addDaysIsoDate(today, i);
      const isBlocked = blockedBookings.some((b) =>
        datesOverlap(b.startDate, b.endDate, dateStr, dateStr)
      );
      const [, m, d] = dateStr.split("-");
      list.push({ date: dateStr, label: `${d}/${m}`, isBlocked });
    }
    return list;
  }, [today, blockedBookings]);

  const dateError = useMemo(() => {
    if (!startDate || !endDate) return "Select both pickup and return dates.";
    if (startDate < today) return "Pickup date cannot be in the past.";
    if (endDate < startDate)
      return "Return date must be on or after the pickup date.";
    const conflict = blockedBookings.find((b) =>
      datesOverlap(b.startDate, b.endDate, startDate, endDate)
    );
    if (conflict) {
      return `Dates overlap an existing confirmed booking (${conflict.startDate} to ${conflict.endDate}).`;
    }
    const days = calculateDaysCount(startDate, endDate);
    if (days > 30) return "Maximum rental duration is 30 days.";
    return null;
  }, [startDate, endDate, today, blockedBookings]);

  const daysCount = useMemo(
    () => calculateDaysCount(startDate, endDate),
    [startDate, endDate]
  );
  const pricing = useMemo(
    () => calculateBookingPricing(dailyPricePkr, depositPkr, daysCount),
    [dailyPricePkr, depositPkr, daysCount]
  );

  const isDigitalWallet = paymentMethod !== "Cash on Campus Handover";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!isLoggedIn) {
      router.push(`/login?redirect=/items/${itemId}`);
      return;
    }

    if (dateError) {
      setError(dateError);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId,
          startDate,
          endDate,
          pickupPoint,
          paymentMethod,
          paymentReference: isDigitalWallet ? paymentReference : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to submit rental request.");
        return;
      }
      setSuccessId(data.booking?.id ?? "created");
      router.refresh();
    } catch {
      setError("Network error submitting your booking request.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-baseline justify-between border-b border-slate-100 pb-4">
        <div>
          <span className="text-2xl font-extrabold text-slate-900">
            {formatPkr(dailyPricePkr)}
          </span>
          <span className="text-sm text-slate-500"> / day</span>
        </div>
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
          Deposit: {formatPkr(depositPkr)}
        </span>
      </div>

      {/* Visual Availability Strip */}
      <div className="mt-4">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="flex items-center gap-1.5 font-semibold text-slate-700">
            <Calendar className="h-3.5 w-3.5 text-emerald-600" />
            Next 21 Days Availability
          </span>
          <div className="flex items-center gap-2 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-100 border border-emerald-300" />
              Free
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-rose-100 border border-rose-300" />
              Booked
            </span>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {upcomingDays.map((d) => {
            const isSelected =
              !d.isBlocked && d.date >= startDate && d.date <= endDate;
            return (
              <button
                key={d.date}
                type="button"
                disabled={d.isBlocked}
                onClick={() => {
                  setStartDate(d.date);
                  if (endDate < d.date) setEndDate(d.date);
                }}
                title={
                  d.isBlocked
                    ? `${d.date} — Already booked`
                    : `${d.date} — Click to set pickup date`
                }
                className={`rounded-lg border py-1.5 text-[11px] font-medium transition ${
                  d.isBlocked
                    ? "cursor-not-allowed border-rose-200 bg-rose-50 text-rose-400 line-through"
                    : isSelected
                    ? "border-emerald-700 bg-emerald-700 font-bold text-white"
                    : "border-emerald-200 bg-emerald-50/60 text-emerald-800 hover:bg-emerald-100"
                }`}
              >
                {d.label}
              </button>
            );
          })}
        </div>
        {blockedBookings.length > 0 && (
          <div className="mt-2.5 rounded-xl bg-slate-50 p-2.5 text-xs text-slate-600">
            <span className="font-semibold text-slate-700">Booked dates: </span>
            {blockedBookings
              .map((b) => `${b.startDate} → ${b.endDate}`)
              .join(", ")}
          </div>
        )}
      </div>

      {successId ? (
        <div className="mt-5 space-y-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            <div>
              <p className="font-bold">Rental Request Submitted!</p>
              <p className="mt-1 text-xs text-emerald-800">
                The owner will review your request and confirm campus handoff at{" "}
                <strong>{pickupPoint}</strong>.
              </p>
            </div>
          </div>
          <Link
            href="/dashboard"
            className="inline-flex w-full items-center justify-center rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            Track in My Dashboard
          </Link>
        </div>
      ) : isOwner ? (
        <div className="mt-5 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
          <p className="font-semibold text-slate-900">
            This is your campus listing.
          </p>
          <p className="text-xs text-slate-600">
            Owners cannot book their own equipment. You can edit details or
            manage incoming requests from your dashboard.
          </p>
          <div className="flex gap-2">
            <Link
              href={`/items/${itemId}/edit`}
              className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-center text-xs font-semibold text-slate-800 hover:bg-slate-100"
            >
              Edit Listing
            </Link>
            <Link
              href="/dashboard"
              className="flex-1 rounded-xl bg-emerald-700 px-3 py-2 text-center text-xs font-semibold text-white hover:bg-emerald-800"
            >
              Dashboard
            </Link>
          </div>
        </div>
      ) : !isAvailable ? (
        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          This listing is currently paused by its owner and cannot be booked.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="booking-start-date"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Pickup Date
              </label>
              <input
                id="booking-start-date"
                name="startDate"
                type="date"
                autoComplete="off"
                min={today}
                value={startDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setStartDate(val);
                  if (endDate < val) setEndDate(val);
                }}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>
            <div>
              <label
                htmlFor="booking-end-date"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Return Date
              </label>
              <input
                id="booking-end-date"
                name="endDate"
                type="date"
                autoComplete="off"
                min={startDate || today}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>
          </div>

          {dateError && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{dateError}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="booking-pickup-point"
              className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700"
            >
              <MapPin className="h-3.5 w-3.5 text-emerald-600" />
              UVAS Campus Pickup Point
            </label>
            <select
              id="booking-pickup-point"
              name="pickupPoint"
              autoComplete="off"
              value={pickupPoint}
              onChange={(e) => setPickupPoint(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            >
              {CAMPUS_PICKUP_POINTS.map((point) => (
                <option key={point} value={point}>
                  {point}
                </option>
              ))}
            </select>
          </div>

          {/* Payment Method Radio Cards */}
          <div>
            <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Wallet className="h-3.5 w-3.5 text-emerald-600" />
              Campus Payment Method (Simulated)
            </span>
            <div className="grid grid-cols-1 gap-2">
              {PAYMENT_METHODS.map((method) => {
                const active = paymentMethod === method;
                const radioId = `pay-${method.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
                return (
                  <label
                    key={method}
                    htmlFor={radioId}
                    className={`flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-xs transition ${
                      active
                        ? "border-emerald-600 bg-emerald-50/70 font-semibold text-emerald-900"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <input
                        id={radioId}
                        name="paymentMethod"
                        type="radio"
                        autoComplete="off"
                        value={method}
                        checked={active}
                        onChange={() => setPaymentMethod(method)}
                        className="h-3.5 w-3.5 text-emerald-700 focus:ring-emerald-600"
                      />
                      {method}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {method === "Cash on Campus Handover"
                        ? "Pay at pickup"
                        : "Instant sim"}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {isDigitalWallet && (
            <div>
              <label
                htmlFor="booking-payment-ref"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                {paymentMethod} Txn Reference ID (Optional)
              </label>
              <input
                id="booking-payment-ref"
                name="paymentReference"
                type="text"
                autoComplete="off"
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder="e.g. TXN-9843120"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>
          )}

          {/* Live Checkout Breakdown */}
          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
            <div className="flex justify-between text-slate-700">
              <span>
                {formatPkr(dailyPricePkr)} × {pricing.daysCount}{" "}
                {pricing.daysCount === 1 ? "day" : "days"}
              </span>
              <span className="font-semibold">
                {formatPkr(pricing.subtotalPkr)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Platform Fee (12%)</span>
              <span>{formatPkr(pricing.commissionPkr)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Net Owner Payout</span>
              <span className="font-medium text-emerald-700">
                {formatPkr(pricing.ownerPayoutPkr)}
              </span>
            </div>
            <div className="flex justify-between text-slate-700">
              <span>Security Deposit</span>
              <span className="font-semibold">
                {formatPkr(pricing.depositPkr)}
              </span>
            </div>
            <p className="flex items-center gap-1 rounded-lg bg-emerald-100/70 px-2.5 py-1.5 text-[11px] font-medium text-emerald-800">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
              Security deposit is 100% refundable upon safe return
            </p>
            <div className="flex justify-between border-t border-slate-200 pt-2.5 text-sm font-bold text-slate-900">
              <span>Total Due</span>
              <span>{formatPkr(pricing.totalDuePkr)}</span>
            </div>
          </div>

          {error && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </p>
          )}

          {isLoggedIn ? (
            <button
              type="submit"
              disabled={submitting || Boolean(dateError)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Sending Request...</span>
                </>
              ) : (
                <span>Request to Borrow</span>
              )}
            </button>
          ) : (
            <Link
              href={`/login?redirect=/items/${itemId}`}
              className="inline-flex w-full items-center justify-center rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800"
            >
              Sign in with @uvas.edu.pk to Borrow
            </Link>
          )}
        </form>
      )}
    </div>
  );
}
