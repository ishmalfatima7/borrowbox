import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  Clock,
  Info,
  MapPin,
  Percent,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Rental Policies | BorrowBox @ UVAS",
  description:
    "BorrowBox @ UVAS campus rental rules: @uvas.edu.pk verification, 12% owner commission, refundable deposits, cancellations, and approved UVAS handoff points.",
};

export default function PolicyPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/explore"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Explore
        </Link>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
          UVAS Campus Marketplace Rules
        </span>
      </div>

      <div className="rounded-3xl border border-emerald-100 bg-gradient-to-br from-emerald-50 via-white to-slate-50 p-6 sm:p-8">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
          BorrowBox @ UVAS Rental Policies
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          Clear, student-first rules designed to keep every peer-to-peer gear
          rental on the UVAS campus safe, transparent, and fair for both
          renters and owners.
        </p>
      </div>

      <div className="space-y-5">
        {/* Section 1 */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-bold text-slate-900">
                1. Who Can Use BorrowBox?
              </h2>
              <p className="text-sm leading-relaxed text-slate-600">
                BorrowBox @ UVAS is built exclusively for UVAS students using an
                official <strong>@uvas.edu.pk</strong> university email address
                paired with a <strong>6-digit email verification code</strong>.
                Only verified UVAS students can rent or list equipment on the
                platform.
              </p>
            </div>
          </div>
        </section>

        {/* Section 2 */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Percent className="h-5 w-5" />
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-bold text-slate-900">
                2. Transparent Pricing &amp; 12% owner commission
              </h2>
              <p className="text-sm leading-relaxed text-slate-600">
                Renters pay the listed daily rate in Pakistani rupees with no extra buyer fees.
                The <strong>12% owner commission</strong> comes out of the rental subtotal, so owners keep 88%.
                The separate security deposit is fully refundable when returned on time, complete, and undamaged
                (deductions apply only for verified damage or extra late days).
              </p>
            </div>
          </div>
        </section>

        {/* Section 3 */}
        <section id="deposit" className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <RotateCcw className="h-5 w-5" />
            </div>
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">
                3. Refundable Security Deposit &amp; Safe Returns
              </h2>
              <p className="text-sm leading-relaxed text-slate-600">
                The deposit is held from PIN handover until the owner confirms a safe return.
                Record the handback in My Rentals to start the 24-hour inspection window.
                If the owner does not confirm return within 24 hours, the renter can escalate the booking to Admin review so the deposit is never held indefinitely.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 text-xs text-emerald-950">
                  <p className="font-bold text-emerald-800">Normal Wear</p>
                  <p className="mt-1 leading-relaxed text-emerald-900">
                    Minor dust, light surface marks, and ordinary everyday use
                    are expected and never charged against the deposit.
                  </p>
                </div>
                <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-3.5 text-xs text-rose-950">
                  <p className="font-bold text-rose-800">Damage</p>
                  <p className="mt-1 leading-relaxed text-rose-900">
                    Broken parts, cracks, missing accessories, or liquid damage
                    are not normal wear. Damage claims require clear evidence,
                    and unresolved issues escalate to Admin for review.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 4 */}
        <section id="cancellations" className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Clock className="h-5 w-5" />
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-bold text-slate-900">
                4. Cancellations &amp; Late Returns
              </h2>
              <p className="text-sm leading-relaxed text-slate-600">
                Pending requests can be cancelled free at any time. For approved bookings, free cancellation
                ends 24 hours before pickup. We use noon (PKT) on the pickup date to calculate this cutoff.
                Within 24 hours, cancellation requires the owner’s agreement. Contact the owner through the
                dashboard and escalate unresolved disagreements to Admin.
              </p>
              <p className="text-sm leading-relaxed text-slate-600">
                Late returns incur 1× the daily rental rate per extra day, deducted from the security deposit; any balance exceeding the deposit escalates to an Admin dispute.
              </p>
            </div>
          </div>
        </section>

        {/* Section 5 */}
        <section id="meetup" className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <MapPin className="h-5 w-5" />
            </div>
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">
                5. Campus Meetup Safety &amp; Disputes
              </h2>
              <p className="text-sm leading-relaxed text-slate-600">
                All pickups and returns occur strictly at the{" "}
                <strong>5 approved UVAS campus locations</strong>:
              </p>
              <ul className="grid gap-2 text-xs font-semibold text-slate-700 sm:grid-cols-2">
                <li className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                  UVAS Business School Block
                </li>
                <li className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                  Central Library
                </li>
                <li className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                  Main Cafeteria
                </li>
                <li className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                  Main Auditorium
                </li>
                <li className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 sm:col-span-2">
                  Main Gate (Outfall Road)
                </li>
              </ul>
              <p className="text-sm leading-relaxed text-slate-600">
                After a booking is approved, the renter receives a{" "}
                <strong>4-digit Meetup PIN</strong> and shares it with the
                owner at the campus handover to verify identity and start the
                rental.
              </p>
              <p className="text-sm leading-relaxed text-slate-600">
                <strong>Disputes.</strong> Claims for damage or missing accessories require clear notes and evidence.
                The deposit remains held during review. Admin decides whether to release it or make a deduction.
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Closing Notices */}
      <div className="space-y-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 text-xs text-emerald-950">
        <p className="flex items-start gap-2 font-semibold">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
          <span>
            BorrowBox is a campus-only marketplace. Home delivery is not
            available.
          </span>
        </p>
        <p className="flex items-start gap-2 text-emerald-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
          <span>
            Payments are simulated. Only upload demo receipts without personal or financial details.
          </span>
        </p>
      </div>

      <div className="flex justify-center pt-2">
        <Link
          href="/explore"
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Explore
        </Link>
      </div>
    </div>
  );
}
