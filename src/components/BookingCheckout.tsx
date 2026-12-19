"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  MapPin,
  Wallet,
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
} from "@/lib/pricing";

import { getKarachiToday, getNextKarachiDays } from "@/lib/date";

interface BlockedRange {
  startDate: string;
  endDate: string;
}

interface BookingCheckoutProps {
  itemId: string;
  dailyPricePkr: number;
  depositPkr: number;
  defaultPickupPoint: string;
  isAvailable: boolean;
  isOwner: boolean;
  isAdmin: boolean;
  isLoggedIn: boolean;
  needsVerification: boolean;
  blockedBookings: BlockedRange[];
}

export function BookingCheckout({
  itemId,
  dailyPricePkr,
  depositPkr,
  defaultPickupPoint,
  isAvailable,
  isOwner,
  isAdmin,
  isLoggedIn,
  needsVerification,
  blockedBookings,
}: BookingCheckoutProps) {
  const router = useRouter();
  const today = getKarachiToday();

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
  const [receipt, setReceipt] = useState<File | null>(null);
  const [paymentReference, setPaymentReference] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successId, setSuccessId] = useState<string | null>(null);

  const upcomingDays = getNextKarachiDays(21).map(day => ({
    date: day.iso,
    label: day.dayShort + " " + day.dayNum,
    month: day.monthShort,
    isBlocked: blockedBookings.some(b => datesOverlap(b.startDate, b.endDate, day.iso, day.iso)),
  }));
  const months = [...new Set(upcomingDays.map(day => day.month))].join(" – ");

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

    const rulesAccepted = new FormData(e.currentTarget as HTMLFormElement).has("rulesAccepted");
    setSubmitting(true);
    try {
      let paymentReceiptUrl: string | null = null;
      if (receipt && isDigitalWallet) {
        if (receipt.size > 4 * 1024 * 1024) {
          setError("Choose a receipt under 4 MB.");
          return;
        }
        const form = new FormData();
        form.set("file", receipt);
        form.set("purpose", "receipt");
        const upload = await fetch("/api/upload", { method: "POST", body: form });
        const result = await upload.json();
        if (!upload.ok) {
          setError(result.error || "Receipt upload failed.");
          return;
        }
        paymentReceiptUrl = result.url;
      }
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId,
          startDate,
          endDate,
          pickupPoint,
          paymentMethod,
          paymentReceiptUrl,
          rulesAccepted,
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
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-1 border-b border-slate-100 pb-4">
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
            {months} · 21 days (PKT)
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
        <div className="grid grid-cols-7 gap-1">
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
                  setEndDate(d.date);
                }}
                title={
                  d.isBlocked
                    ? `${d.date} — Already booked`
                    : `${d.date} — Click to set pickup date`
                }
                aria-label={d.label + " " + d.month + (d.isBlocked ? ", booked" : ", available")}
                className={`min-h-[44px] rounded-lg border py-1.5 text-[11px] font-medium transition ${
                  d.isBlocked
                    ? "cursor-not-allowed border-rose-200 bg-rose-50 text-rose-800 line-through bg-[repeating-linear-gradient(135deg,transparent_0px,transparent_4px,#ffe4e6_4px,#ffe4e6_7px)]"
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

      <details className="mt-4 rounded-xl border border-slate-200 px-3 text-xs text-slate-700">
        <summary className="min-h-[44px] cursor-pointer py-3.5 font-bold text-emerald-900">
          Deposit &amp; Safe Return Rules
        </summary>
        <div className="space-y-2 pb-4 leading-relaxed">
          <p>Light marks from normal use are fine. Broken parts, liquid damage and missing accessories may lead to deductions.</p>
          <p>The owner has 24 hours to inspect the return. A safe return releases the deposit. In a dispute, the deposit stays on hold until an admin reviews it.</p>
          <Link href="/policy" target="_blank" className="font-semibold text-emerald-800 underline">
            Rental &amp; Deposit Policy
          </Link>
        </div>
      </details>

      {isAvailable && !isOwner && !isAdmin && !successId && (
        <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-2 border-t border-slate-200 bg-white/95 px-4 pt-3 pb-[calc(.75rem+env(safe-area-inset-bottom))] shadow-[0_-6px_24px_rgba(15,23,42,0.07)] backdrop-blur lg:hidden">
          <span className="text-sm font-extrabold text-emerald-900">
            {formatPkr(dailyPricePkr)}<span className="text-xs font-medium">/day</span>
          </span>
          <a href="#booking-card" className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-emerald-700 px-4 text-center text-sm font-semibold text-white"
            onClick={event => {
              const card = document.getElementById("booking-card");
              if (!card) return;
              event.preventDefault();
              card.focus({ preventScroll: true });
              card.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
            }}>
            Request to Borrow
          </a>
        </div>
      )}

      {isAdmin ? (
        <Link href="/admin" className="mt-4 block rounded-xl bg-slate-900 py-3 text-center text-sm font-bold text-white">
          Return to Admin Console
        </Link>
      ) : successId ? (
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
        <form onSubmit={handleSubmit} className="mt-5 space-y-4 pb-16 lg:pb-0">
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
                min={startDate > today ? startDate : today}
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
              Preferred UVAS pickup point (owner confirms)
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
              Campus Payment Method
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
                        onChange={() => { setPaymentMethod(method); setReceipt(null); setPaymentReference(""); }}
                        className="h-3.5 w-3.5 text-emerald-700 focus:ring-emerald-600"
                      />
                      {method}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-1 text-[11px] text-slate-700">
                      {method === "Cash on Campus Handover"
                        ? "Pay at pickup"
                        : "Demo"}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {isDigitalWallet && (
            <div key={paymentMethod} className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-950">
              <div>
                <h3 className="font-bold">BorrowBox UVAS Escrow Account</h3>
                <p className="mt-1">{paymentMethod} · UVAS-DEMO · {formatPkr(pricing.totalDuePkr)}</p>
                <p className="mt-1">Simulation only. Do not send money or upload real financial details.</p>
              </div>
              <label className="block font-semibold">Transaction Reference ID
                <input name="paymentReference" required maxLength={80} value={paymentReference}
                  onChange={e => setPaymentReference(e.target.value)} placeholder="e.g. TXN-9843120"
                  className="mt-1 w-full rounded-lg border px-3 py-2 font-normal" />
              </label>
              <label className="block font-semibold">Payment receipt screenshot (optional)
                <input type="file" accept="image/jpeg,image/png,image/webp"
                  onChange={e => setReceipt(e.target.files?.[0] ?? null)}
                  className="mt-1 block w-full text-xs font-normal file:mr-2 file:rounded-lg file:border file:bg-white file:p-2" />
                <span className="mt-1 block font-normal">JPEG, PNG or WebP up to 4 MB</span>
              </label>
            </div>
          )}

          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
            <div className="flex justify-between gap-2">
              <span>Rental ({pricing.daysCount} {pricing.daysCount === 1 ? "day" : "days"} × {formatPkr(dailyPricePkr)})</span>
              <span>{formatPkr(pricing.subtotalPkr)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Refundable security deposit</span><span>{formatPkr(depositPkr)}</span>
            </div>
            <div className="flex justify-between gap-2 border-t pt-2 text-sm font-bold text-slate-900">
              <span>Total due</span><span>{formatPkr(pricing.totalDuePkr)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Returned after safe return</span><span>− {formatPkr(depositPkr)}</span>
            </div>
            <div className="flex justify-between gap-2 font-bold text-emerald-800">
              <span>Your net rental cost</span><span>{formatPkr(pricing.subtotalPkr)}</span>
            </div>
            <p className="pt-1 italic leading-relaxed">No extra buyer fees — BorrowBox&apos;s 12% service fee is covered by the owner.</p>
          </div>

          <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950">
            <h3 className="font-bold">Booking &amp; Cancellation Rules</h3>
            <p>Free cancellation while pending / up to 24h before pickup. Late returns incur an extra daily rental charge deducted from the refundable deposit.</p>
            <label className="flex items-start gap-2 font-semibold">
              <input type="checkbox" name="rulesAccepted" required className="mt-1 accent-emerald-700" />
              <span>I agree to the <Link href="/policy" target="_blank" className="underline">rental, cancellation &amp; deposit rules</Link></span>
            </label>
          </div>

          {error && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </p>
          )}

          {needsVerification ? (
            <Link className="block rounded-xl bg-emerald-700 py-3 text-center text-sm font-semibold text-white" href="/verify-email">
              Verify email to borrow
            </Link>
          ) : isLoggedIn ? (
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
