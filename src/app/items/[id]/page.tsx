import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  MapPin,
  Shield,
  Star,
  Tag,
  CheckCircle2,
} from "lucide-react";
import { getItemDetail } from "@/lib/queries";
import { getCurrentUser } from "@/lib/auth-server";
import { formatPkr } from "@/lib/pricing";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { ItemGallery } from "@/components/ItemGallery";
import { BookingCheckout } from "@/components/BookingCheckout";

export const dynamic = "force-dynamic";

export default async function ItemDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [detail, currentUser] = await Promise.all([
    getItemDetail(id),
    getCurrentUser(),
  ]);

  if (!detail) {
    notFound();
  }

  const { item, blockedBookings, ownerRating, reviews } = detail;
  const isOwner = currentUser?.id === item.ownerId;

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <Link
          href="/explore"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-emerald-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Explore Catalog
        </Link>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left Column: Gallery, Details, Owner, Reviews */}
        <div className="space-y-8 lg:col-span-7">
          <ItemGallery title={item.title} imageUrls={item.imageUrls ?? []} />

          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                <Tag className="h-3 w-3" />
                {item.category}
              </span>
              <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">
                Condition: {item.condition}
              </span>
            </div>

            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              {item.title}
            </h1>

            <div className="flex flex-wrap items-center gap-4 text-sm text-slate-600">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                <MapPin className="h-4 w-4 text-emerald-600" />
                Handoff: {item.campusPickupPoint}
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                <Shield className="h-4 w-4 text-emerald-600" />
                Refundable Deposit: {formatPkr(item.depositPkr)}
              </span>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <h2 className="text-sm font-bold text-slate-900">
                Description &amp; Included Gear
              </h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                {item.description}
              </p>
            </div>

            <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-4 text-xs text-emerald-900">
              <p className="flex items-center gap-1.5 font-semibold">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                On-Campus Safety Policy
              </p>
              <p className="mt-1 text-emerald-800">
                All BorrowBox handoffs happen exclusively on UVAS campus premises.
                Inspect the item together at pickup and return.
              </p>
            </div>
          </div>

          {/* Owner Trust Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
              Listed By
            </h2>
            <div className="mt-3 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-lg font-bold text-slate-900">
                    {item.ownerName}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                    {item.ownerRollNumber}
                  </span>
                </div>
                <VerifiedBadge department={item.ownerDepartment} />
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5">
                <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
                <div>
                  <p className="text-sm font-extrabold text-slate-900">
                    {ownerRating.average !== null
                      ? `${ownerRating.average.toFixed(1)} / 5.0`
                      : "New Lender"}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {ownerRating.count}{" "}
                    {ownerRating.count === 1 ? "peer review" : "peer reviews"}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Reviews */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">
              Student Peer Reviews ({reviews.length})
            </h2>
            {reviews.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">
                No completed rental reviews yet for this lender.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-xl border border-slate-100 bg-slate-50/70 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          {rev.reviewerName}
                        </span>
                        <span className="text-xs text-slate-500">
                          {rev.reviewerRollNumber} • {rev.reviewerDepartment}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {rev.rating}.0
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-slate-700">{rev.comment}</p>
                    <p className="mt-1.5 text-[11px] text-slate-400">
                      Item: {rev.itemTitle}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Sticky Simulated Checkout */}
        <div className="lg:col-span-5">
          <div className="sticky top-24">
            <BookingCheckout
              itemId={item.id}
              dailyPricePkr={item.dailyPricePkr}
              depositPkr={item.depositPkr}
              defaultPickupPoint={item.campusPickupPoint}
              isAvailable={item.isAvailable}
              isOwner={isOwner}
              isLoggedIn={Boolean(currentUser)}
              blockedBookings={blockedBookings}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
