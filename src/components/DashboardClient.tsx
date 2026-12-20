"use client";

import { OverlayPresence } from "./OverlayPresence";
import { Avatar } from "./Avatar";
import { ProfileEditor } from "./ProfileEditor";
import { ConfirmAction } from "./ConfirmAction";
import { BookingChatDrawer } from "./BookingChatDrawer";
import { Contact, BookingProgress, RentalActions } from "./BookingProgress";
import { blocksRemoval, bookingRef, depositLabel, formatDay } from "@/lib/booking";
import Image from "next/image";
import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Package,
  Clock,
  Wallet,
  TrendingUp,
  Star,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Edit3,
  Trash2,
  Eye,
  EyeOff,
  MapPin,
  Calendar,
  Loader2,
} from "lucide-react";
import { formatPkr } from "@/lib/pricing";
import { VerifiedBadge } from "./VerifiedBadge";
import type { ItemRecord } from "@/db/schema";

import { REVIEW_TAGS } from "@/lib/constants";
import type { getDashboardData } from "@/lib/queries";

type DashboardData = Awaited<ReturnType<typeof getDashboardData>>;
type IncomingBookingItem = DashboardData["incomingBookings"][number];

interface DashboardClientProps extends DashboardData {
  userName: string;
  userImage: string | null;
  userProgram: string | null;
  userDepartment: string;
  userRollNumber: string;
  isVerified: boolean;
}

function ReceiptLink({ url }: { url: string | null }) {
  return url && (
    <a className="inline-block text-xs font-semibold text-emerald-800 underline"
      href={url} target="_blank" rel="noopener noreferrer">View Payment Receipt</a>
  );
}

const statusBadgeMap: Record<string, string> = {
  cancelled: "bg-slate-100 text-slate-700 border-slate-200",
  requested: "bg-amber-50 text-amber-800 border-amber-200",
  approved: "bg-sky-50 text-sky-800 border-sky-200",
  active: "bg-emerald-50 text-emerald-800 border-emerald-200",
  returned: "bg-slate-100 text-slate-800 border-slate-300",
  declined: "bg-rose-50 text-rose-700 border-rose-200",
  disputed: "bg-rose-100 text-rose-800 border-rose-300",
};

const depositBadgeMap: Record<string, string> = {
  unpaid: "bg-slate-100 text-slate-600 border-slate-200",
  held: "bg-amber-50 text-amber-800 border-amber-200",
  released: "bg-emerald-50 text-emerald-800 border-emerald-200",
  deducted: "bg-rose-50 text-rose-800 border-rose-200",
};

export function DashboardClient({
  isVerified,
  userName,
  userImage,
  userProgram,
  userDepartment,
  userRollNumber,
  stats,
  incomingBookings,
  myRentals,
  myListings,
}: DashboardClientProps) {
  const router = useRouter();
  const [skipProfile, setSkipProfile] = useState(false);
  const [activeTab, setActiveTab] = useState<"incoming" | "rentals" | "listings">(
    incomingBookings.some((b) => ["requested", "approved", "active"].includes(b.status))
      ? "incoming"
      : myRentals.length > 0
      ? "rentals"
      : "incoming"
  );
  const [deleteTarget, setDeleteTarget] = useState<ItemRecord | null>(null);
  const lockedItems = new Set(incomingBookings.filter(blocksRemoval).map(row => row.itemId));
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);
  const tabVersion = useRef(0);
  function switchTab(tab: typeof activeTab) {
    tabVersion.current++;
    setPinError(null);
    setBannerError(null);
    setActiveTab(tab);
  }
  const [bannerError, setBannerError] = useState<string | null>(null);

  // Return modal state
  const [returnTarget, setReturnTarget] = useState<IncomingBookingItem | null>(
    null
  );
  const [conditionConfirmed, setConditionConfirmed] = useState(false);

  // Dispute modal state
  const [disputeTarget, setDisputeTarget] =
    useState<IncomingBookingItem | null>(null);
  const [disputeNote, setDisputeNote] = useState("");

  // Review modal state
  const [reviewTarget, setReviewTarget] = useState<{
    bookingId: string;
    peerName: string;
    roleLabel: string;
  } | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTags, setReviewTags] = useState<string[]>([]);
  const [reviewComment, setReviewComment] = useState("");

  async function handleBookingAction(
    bookingId: string,
    payload: Record<string, unknown>
  ) {
    setBannerError(null);
    setPinError(null);
    const version = tabVersion.current;
    setBusyId(bookingId);
    try {
      const res = await fetch(`/api/bookings/${bookingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        if (version !== tabVersion.current) return false;
        if (payload.action === "handover" && data.error === "Incorrect Meetup PIN.") {
          setPinError(bookingId);
        } else setBannerError(data.error ?? "Action failed.");
        return false;
      }
      router.refresh();
      return true;
    } catch {
      if (version === tabVersion.current) setBannerError("Network error updating booking.");
      return false;
    } finally {
      setBusyId(null);
    }
  }

  async function submitReturn(e: React.FormEvent) {
    e.preventDefault();
    if (!returnTarget) return;
    if (!conditionConfirmed) {
      setBannerError(
        "Please confirm both Before & After item condition before releasing the deposit."
      );
      return;
    }
    const ok = await handleBookingAction(returnTarget.id, {
      action: "return",
      conditionConfirmed: true,
    });
    if (ok) {
      setReturnTarget(null);
      setConditionConfirmed(false);
    }
  }

  async function submitDispute(e: React.FormEvent) {
    e.preventDefault();
    if (!disputeTarget) return;
    const ok = await handleBookingAction(disputeTarget.id, {
      action: "dispute",
      disputeNote,
    });
    if (ok) {
      setDisputeTarget(null);
      setDisputeNote("");
    }
  }

  async function submitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewTarget) return;
    setBannerError(null);
    setBusyId(reviewTarget.bookingId);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: reviewTarget.bookingId,
          rating: reviewRating,
          comment: reviewComment,
          tags: reviewTags,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBannerError(data.error ?? "Could not submit review.");
        return;
      }
      setReviewTarget(null);
      setReviewTags([]);
      setReviewComment("");
      setReviewRating(5);
      router.refresh();
    } catch {
      setBannerError("Network error submitting review.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleAvailability(item: ItemRecord) {
    setBannerError(null);
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isAvailable: !item.isAvailable }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBannerError(data.error ?? "Failed to update availability.");
        return;
      }
      router.refresh();
    } catch {
      setBannerError("Network error updating availability.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteItem(item: ItemRecord) {
    setDeleteTarget(null);
    setBannerError(null);
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/items/${item.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        setBannerError(data.error ?? "Could not delete listing.");
        return;
      }
      router.refresh();
    } catch {
      setBannerError("Network error deleting listing.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-8">
      <OverlayPresence>
        {deleteTarget && (
          <ConfirmAction title="Delete listing?" action="Delete listing"
            message={`Permanently delete "${deleteTarget.title}" and its booking and review history? This cannot be undone.`}
            busy={busyId === deleteTarget.id} onCancel={() => setDeleteTarget(null)}
            onConfirm={() => handleDeleteItem(deleteTarget)} />
        )}
      </OverlayPresence>
      {!isVerified && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <p>Verify your UVAS email to list or borrow gear.</p>
          <Link href="/verify-email" className="rounded-lg bg-amber-900 px-4 py-2 font-semibold text-white">Verify email</Link>
        </div>
      )}
      {isVerified && !skipProfile && (!userDepartment || !userProgram || !userRollNumber) && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <div>
            <h2 className="font-bold text-emerald-950">Complete Your Student Profile (Optional)</h2>
            <p className="mt-1 text-sm text-emerald-900">Add your department, program and roll number.</p>
          </div>
          <div className="flex items-center gap-4 text-sm font-semibold">
            <button type="button" className="text-slate-600" onClick={() => setSkipProfile(true)}>Skip for now</button>
            <Link href="/dashboard?editProfile=1" className="rounded-xl bg-emerald-700 px-4 py-3 text-white">Complete profile</Link>
          </div>
        </section>
      )}
      <div className="flex flex-wrap items-center justify-between gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar name={userName} image={userImage} size={60} />
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="break-words text-2xl font-extrabold tracking-tight text-slate-900">{userName}</h1>
              {userRollNumber && <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                {userRollNumber}
              </span>}
            </div>
            {isVerified ? <VerifiedBadge department={userDepartment} /> : userDepartment}
            {userProgram && <p className="text-sm text-slate-600">{userProgram}</p>}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ProfileEditor profile={{ name: userName, department: userDepartment, degreeProgram: userProgram,
            rollNumber: userRollNumber, image: userImage }} />
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>My Active Listings</span>
            <Package className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {stats.activeListingsCount}
            <span className="ml-1 text-xs font-normal text-slate-400">
              / {stats.totalListingsCount} total
            </span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Pending Requests</span>
            <Clock className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {stats.pendingRequestsCount}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-emerald-800">
            <span>Net Owner Earnings</span>
            <Wallet className="h-4 w-4 text-emerald-700" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-emerald-900">
            {formatPkr(stats.netEarningsPkr)}
          </p>
          <p className="mt-0.5 text-[11px] text-emerald-700">
            After 12% owner commission
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Gross Rental Revenue</span>
            <TrendingUp className="h-4 w-4 text-slate-600" />
          </div>
          <p className="mt-2 text-lg font-extrabold text-slate-900">
            {formatPkr(stats.grossVolumePkr)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            12% owner commission: {formatPkr(stats.platformFeePkr)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>My Peer Rating</span>
            <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {stats.peerRating.average !== null
              ? `${stats.peerRating.average.toFixed(1)} ★`
              : "No ratings"}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {stats.peerRating.count}{" "}
            {stats.peerRating.count === 1 ? "review" : "reviews"}
          </p>
        </div>
      </div>

      {bannerError && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
            {bannerError}
          </span>
          <button
            type="button"
            onClick={() => setBannerError(null)}
            className="text-xs font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-slate-200">
        <nav className="-mb-px flex flex-wrap gap-2 sm:gap-6">
          <button
            type="button"
            aria-pressed={activeTab === "incoming"}
            onClick={() => switchTab("incoming")}
            className={`border-b-2 px-1 py-3 text-sm font-semibold transition ${
              activeTab === "incoming"
                ? "border-emerald-700 text-emerald-800"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            Incoming Bookings ({incomingBookings.length})
          </button>
          <button
            type="button"
            aria-pressed={activeTab === "rentals"}
            onClick={() => switchTab("rentals")}
            className={`border-b-2 px-1 py-3 text-sm font-semibold transition ${
              activeTab === "rentals"
                ? "border-emerald-700 text-emerald-800"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            My Rentals ({myRentals.length})
          </button>
          <button
            type="button"
            aria-pressed={activeTab === "listings"}
            onClick={() => switchTab("listings")}
            className={`border-b-2 px-1 py-3 text-sm font-semibold transition ${
              activeTab === "listings"
                ? "border-emerald-700 text-emerald-800"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            My Listings ({myListings.length})
          </button>
        </nav>
      </div>

      {/* Tab 1: Incoming Bookings (As Owner) */}
      {activeTab === "incoming" && (
        <div className="booking-panel space-y-4">
          {incomingBookings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="text-sm font-semibold text-slate-700">
                No booking requests yet.
              </p>
            </div>
          ) : (
            incomingBookings.map((b) => (
              <div
                key={b.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center"
              >
                <div className="min-w-0 space-y-2.5 [overflow-wrap:anywhere]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${
                        statusBadgeMap[b.status] ??
                        "bg-slate-100 text-slate-700 border-slate-200"
                      }`}
                    >
                      {b.status}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${
                        depositBadgeMap[b.depositStatus] ??
                        "bg-slate-100 text-slate-700 border-slate-200"
                      }`}
                    >
                      Deposit: {depositLabel(b)}
                    </span>
                    <span className="text-xs text-slate-500">
                      <strong className="mr-2 whitespace-nowrap">{bookingRef(b.id)}</strong>
                      {b.paymentMethod}
                      {b.paymentReference ? ` • Ref: ${b.paymentReference}` : ""}
                    </span>
                  </div>

                  <div>
                    <Link
                      href={`/items/${b.itemId}`}
                      className="text-base font-bold text-slate-900 hover:text-emerald-700"
                    >
                      {b.itemTitle}
                    </Link>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                      <span className="font-semibold text-slate-800">
                        Renter: {b.peerName}
                      </span>
                      {b.peerRollNumber && <span className="rounded bg-slate-100 px-1.5 py-0.5">{b.peerRollNumber}</span>}
                      <VerifiedBadge department={b.renterDepartment} compact />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-emerald-600" />
                      {formatDay(b.startDate)} → {formatDay(b.endDate)} ({b.daysCount}{" "}
                      {b.daysCount === 1 ? "day" : "days"})
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                      {b.pickupPoint}
                    </span>
                  </div>

                  <BookingChatDrawer booking={b} role="Renter" />
                  <Contact email={b.peerEmail} />
                  {b.paymentStatus === "paid_simulated" && <p className="text-xs text-emerald-800">Rental payment recorded · Demo</p>}
                  {b.returnReportedAt && <p className="text-xs font-semibold text-amber-800">Renter reported a handback. Inspect within 24 hours.</p>}
                  <ReceiptLink url={b.paymentReceiptUrl} />
                  {b.disputeNote && (
                    <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-800">
                      <strong>Dispute Note:</strong> {b.disputeNote}
                    </p>
                  )}
                </div>

                <div className="flex flex-col items-start gap-3 border-t border-slate-100 pt-4 lg:items-end lg:border-t-0 lg:pt-0">
                  <div className="text-left lg:text-right">
                    <p className="text-xs text-slate-500">
                      Gross {formatPkr(b.subtotalPkr)} − 12% owner commission{" "}
                      {formatPkr(b.commissionPkr)}
                    </p>
                    <p className="text-base font-extrabold text-emerald-800">
                      Your Payout: {formatPkr(b.ownerPayoutPkr)}
                    </p>
                    <p className="text-xs text-slate-500">
                      Security Deposit: {formatPkr(b.depositPkr)}
                    </p>
                  </div>

                  <div className="flex min-w-0 max-w-full flex-wrap gap-2">
                    {b.status === "requested" && (
                      <>
                        <button
                          type="button"
                          disabled={busyId === b.id}
                          onClick={() =>
                            handleBookingAction(b.id, { action: "approve" })
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                        >
                          {busyId === b.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          Approve request
                        </button>
                        <button
                          type="button"
                          disabled={busyId === b.id}
                          onClick={() =>
                            handleBookingAction(b.id, { action: "decline" })
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Decline
                        </button>
                      </>
                    )}

                    {b.status === "approved" && (
                      <form className="flex w-full min-w-0 flex-wrap items-start gap-2" onSubmit={event => {
                        event.preventDefault();
                        const pickupPin = new FormData(event.currentTarget).get("pickupPin");
                        handleBookingAction(b.id, { action: "handover", pickupPin });
                      }}>
                        <p className="w-full text-xs text-slate-600">A valid PIN records the simulated rental payment and holds the deposit.</p>
                        <label className="text-xs font-semibold text-slate-700">Meetup PIN
                          <input name="pickupPin" aria-invalid={pinError === b.id} onChange={() => setPinError(null)} required pattern="[0-9]{4}" inputMode="numeric"
                            autoComplete="off" maxLength={4} placeholder="••••"
                            className="mt-1 block w-24 rounded-lg border px-2 py-2 text-center font-mono tracking-widest" />
                          {pinError === b.id && <span role="alert" className="mt-1 block text-rose-700">Incorrect Meetup PIN.</span>}
                        </label>
                        <button type="submit" disabled={busyId === b.id}
                          className="min-h-11 w-full rounded-xl bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800 sm:mt-4 sm:w-auto">
                          Confirm Handover &amp; Hold Deposit
                        </button>
                      </form>
                    )}

                    {b.status === "active" && (
                      <>
                        <button
                          type="button"
                          disabled={busyId === b.id}
                          onClick={() => {
                            setReturnTarget(b);
                            setConditionConfirmed(false);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Mark Returned
                        </button>
                        <button
                          type="button"
                          disabled={busyId === b.id}
                          onClick={() => {
                            setDisputeTarget(b);
                            setDisputeNote("");
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                        >
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Report Damage / Dispute
                        </button>
                      </>
                    )}

                    {b.status === "returned" && !b.hasReviewed && (
                      <button
                        type="button"
                        onClick={() => {
                          setReviewTarget({
                            bookingId: b.id,
                            peerName: b.peerName,
                            roleLabel: "Renter",
                          });
                          setReviewRating(5);
                          setReviewTags([]);
                          setReviewComment("");
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                      >
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                        Rate Renter (1–5 ★)
                      </button>
                    )}

                    {b.status === "returned" && b.hasReviewed && (
                      <span className="text-xs text-slate-500">You rated {b.peerName} ★{b.ratingGiven}</span>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 2: My Rentals (As Renter) */}
      {activeTab === "rentals" && (
        <div className="booking-panel space-y-4">
          {myRentals.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="text-sm font-semibold text-slate-700">
                No rentals yet.
              </p>
              <Link
                href="/explore"
                className="mt-3 inline-flex rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                Explore UVAS Gear
              </Link>
            </div>
          ) : (
            myRentals.map((r) => (
              <div
                key={r.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center"
              >
                <div className="min-w-0 space-y-2.5 [overflow-wrap:anywhere]">
                  {/* Status Timeline Badges */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${
                        statusBadgeMap[r.status] ??
                        "bg-slate-100 text-slate-700 border-slate-200"
                      }`}
                    >
                      Status: {r.status}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${
                        depositBadgeMap[r.depositStatus] ??
                        "bg-slate-100 text-slate-700 border-slate-200"
                      }`}
                    >
                      Deposit: {depositLabel(r)}
                    </span>
                    <span className="whitespace-nowrap text-xs font-semibold text-slate-600">{bookingRef(r.id)}</span>
                  </div>

                  <div>
                    <Link
                      href={`/items/${r.itemId}`}
                      className="text-base font-bold text-slate-900 hover:text-emerald-700"
                    >
                      {r.itemTitle}
                    </Link>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                      <span className="font-semibold text-slate-800">
                        Owner: {r.peerName}
                      </span>
                      {r.peerRollNumber && <span className="rounded bg-slate-100 px-1.5 py-0.5">{r.peerRollNumber}</span>}
                      <VerifiedBadge department={r.ownerDepartment} compact />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-emerald-600" />
                      {formatDay(r.startDate)} → {formatDay(r.endDate)} ({r.daysCount}{" "}
                      {r.daysCount === 1 ? "day" : "days"})
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                      {r.pickupPoint}
                    </span>
                    <span>
                      {r.paymentMethod}
                      {r.paymentReference ? ` (${r.paymentReference})` : ""}
                    </span>
                  </div>

                  <BookingChatDrawer booking={r} role="Owner" />
                  <Contact email={r.peerEmail} />
                  <BookingProgress status={r.status} />
                  {r.paymentStatus === "paid_simulated" && <p className="text-xs text-emerald-800">Rental payment recorded · Demo</p>}
                  <ReceiptLink url={r.paymentReceiptUrl} />
                  {r.status === "approved" && r.pickupPin && (
                    <div className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-950">
                      <p className="font-semibold">Meetup PIN</p>
                      <p className="my-1 font-mono text-3xl font-bold tracking-[0.25em]">{r.pickupPin}</p>
                      Share this PIN with the owner at {r.pickupPoint} after inspecting the gear.
                    </div>
                  )}
                  <RentalActions status={r.status} startDate={r.startDate} reported={r.returnReportedAt}
                    busy={busyId === r.id} onAction={action => handleBookingAction(r.id, { action })} />
                  {r.disputeNote && (
                    <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-800">
                      <strong>Dispute Note:</strong> {r.disputeNote}
                    </p>
                  )}
                </div>

                <div className="flex flex-col items-start gap-3 border-t border-slate-100 pt-4 lg:items-end lg:border-t-0 lg:pt-0">
                  <div className="text-left lg:text-right">
                    <p className="text-sm font-bold text-slate-900">
                      Rental: {formatPkr(r.subtotalPkr)}
                    </p>
                    <p className="text-xs text-slate-600">
                      Refundable Deposit: {formatPkr(r.depositPkr)}
                    </p>
                    <p className="text-xs font-medium text-emerald-700">
                      Total Due: {formatPkr(r.subtotalPkr + r.depositPkr)}
                    </p>
                  </div>

                  {r.status === "returned" && !r.hasReviewed && (
                    <button
                      type="button"
                      onClick={() => {
                        setReviewTarget({
                          bookingId: r.id,
                          peerName: r.peerName,
                          roleLabel: "Owner",
                        });
                        setReviewRating(5);
                        setReviewTags([]);
                        setReviewComment("");
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                    >
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                      Rate Owner (1–5 ★)
                    </button>
                  )}

                  {r.status === "returned" && r.hasReviewed && (
                    <span className="text-xs text-slate-500">You rated {r.peerName} ★{r.ratingGiven}</span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 3: My Listings */}
      {activeTab === "listings" && (
        <div className="booking-panel space-y-4">
          {myListings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="text-sm font-semibold text-slate-700">
                No listings yet.
              </p>
              <Link
                href="/list-item"
                className="mt-3 inline-flex rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                List Your First Item
              </Link>
            </div>
          ) : (
            <div className="w-full space-y-4">
              {myListings.map((item) => (
                <div
                  key={item.id}
                  className="flex w-full flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center"
                >
                  <div className="flex min-w-0 gap-4">
                    <Image
                      width={112}
                      height={96}
                      src={
                        item.imageUrls?.[0] ||
                        "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=400&q=80"
                      }
                      alt={item.title}
                      className="h-24 w-28 shrink-0 rounded-xl object-cover bg-slate-100"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            item.isAvailable
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {item.isAvailable ? "Active" : "Paused"}
                        </span>
                        <span className="text-xs text-slate-500">
                          {item.category}
                        </span>
                      </div>
                      <Link
                        href={`/items/${item.id}`}
                        className="block break-words text-sm font-bold text-slate-900 hover:text-emerald-700"
                      >
                        {item.title}
                      </Link>
                      <p className="text-xs font-semibold text-emerald-800">
                        {formatPkr(item.dailyPricePkr)} / day • Deposit{" "}
                        {formatPkr(item.depositPkr)}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {item.campusPickupPoint}
                      </p>
                      {lockedItems.has(item.id) && (
                        <p className="text-xs text-amber-800">Deletion is blocked until the approved or active booking or open dispute is resolved.</p>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2 lg:flex-nowrap">
                    <Link
                      href={`/items/${item.id}/edit`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </Link>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => handleToggleAvailability(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      {item.isAvailable ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          Pause
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          Activate
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.id || lockedItems.has(item.id)}
                      title={lockedItems.has(item.id) ? "Finish the protected booking first." : "Delete listing"}
                      onClick={() => setDeleteTarget(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Return & Condition Confirmation Modal */}
      <OverlayPresence>
        {returnTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
            <form
              onSubmit={submitReturn}
              className="max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
            >
              <h3 className="text-lg font-bold text-slate-900">
                Confirm Equipment Return
              </h3>
              <p className="text-sm text-slate-600">
                Item: <strong>{returnTarget.itemTitle}</strong>
                <br />
                Renter: <strong>{returnTarget.peerName}</strong> (
                {returnTarget.peerRollNumber})
              </p>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                Confirming the return releases the <strong>{formatPkr(returnTarget.depositPkr)}</strong> deposit.
              </div>

              <label
                htmlFor="confirm-condition-checkbox"
                className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 p-3 text-xs font-medium text-slate-800"
              >
                <input
                  id="confirm-condition-checkbox"
                  name="conditionConfirmed"
                  type="checkbox"
                  autoComplete="off"
                  checked={conditionConfirmed}
                  onChange={(e) => setConditionConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                />
                <span>
                  I inspected the returned gear and confirmed it is complete and in good working order.
                </span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReturnTarget(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!conditionConfirmed || busyId === returnTarget.id}
                  className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  Confirm Return &amp; Release Deposit
                </button>
              </div>
            </form>
          </div>
        )}
      </OverlayPresence>

      {/* Report Damage / Dispute Modal */}
      <OverlayPresence>
        {disputeTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
            <form
              onSubmit={submitDispute}
              className="max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
            >
              <h3 className="text-lg font-bold text-rose-800">
                Report Damage / Dispute
              </h3>
              <p className="text-xs text-slate-600">
                Reporting <strong>{disputeTarget.itemTitle}</strong> holds the {formatPkr(disputeTarget.depositPkr)} deposit for admin review.
              </p>
              <div>
                <label
                  htmlFor="dispute-note-input"
                  className="mb-1.5 block text-xs font-semibold text-slate-800"
                >
                  Damage / Dispute Details
                </label>
                <textarea
                  id="dispute-note-input"
                  name="disputeNote"
                  rows={4}
                  required
                  minLength={10}
                  autoComplete="off"
                  value={disputeNote}
                  onChange={(e) => setDisputeNote(e.target.value)}
                  placeholder="What was damaged or missing at return?"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-rose-500 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDisputeTarget(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    disputeNote.trim().length < 10 || busyId === disputeTarget.id
                  }
                  className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  Submit Dispute &amp; Hold Deposit
                </button>
              </div>
            </form>
          </div>
        )}
      </OverlayPresence>

      {/* Peer Review Modal */}
      <OverlayPresence>
        {reviewTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
            <form
              onSubmit={submitReview}
              className="max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
            >
              <h3 className="text-lg font-bold text-slate-900">
                Rate {reviewTarget.roleLabel}: {reviewTarget.peerName}
              </h3>
              <div>
                <label
                  htmlFor="review-rating-select"
                  className="mb-1.5 block text-xs font-semibold text-slate-800"
                >
                  Star Rating (1–5 ★)
                </label>
                <select
                  id="review-rating-select"
                  name="rating"
                  autoComplete="off"
                  value={reviewRating}
                  onChange={(e) => setReviewRating(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900"
                >
                  <option value={5}>5 ★ — Excellent &amp; Punctual</option>
                  <option value={4}>4 ★ — Very Good</option>
                  <option value={3}>3 ★ — Good / Acceptable</option>
                  <option value={2}>2 ★ — Minor Issues</option>
                  <option value={1}>1 ★ — Poor Experience</option>
                </select>
              </div>
              <fieldset>
                <legend className="mb-2 text-xs font-semibold text-slate-800">Quick tags (optional)</legend>
                <div className="flex flex-wrap gap-2">
                  {REVIEW_TAGS.map(tag => (
                    <button key={tag} type="button" aria-pressed={reviewTags.includes(tag)}
                      onClick={() => setReviewTags(tags => tags.includes(tag)
                        ? tags.filter(t => t !== tag) : [...tags, tag])}
                      className="rounded-full border px-3 py-1.5 text-xs text-slate-700 aria-pressed:border-emerald-700 aria-pressed:bg-emerald-700 aria-pressed:text-white">
                      {tag}
                    </button>
                  ))}
                </div>
              </fieldset>
              <div>
                <label
                  htmlFor="review-comment-input"
                  className="mb-1.5 block text-xs font-semibold text-slate-800"
                >
                  Review Comment
                </label>
                <textarea
                  id="review-comment-input"
                  name="comment"
                  rows={3}
                  required
                  minLength={3}
                  autoComplete="off"
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="How did the handover go?"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReviewTarget(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    reviewComment.trim().length < 3 ||
                    busyId === reviewTarget.bookingId
                  }
                  className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  Submit Review
                </button>
              </div>
            </form>
          </div>
        )}
      </OverlayPresence>
    </div>
  );
}
