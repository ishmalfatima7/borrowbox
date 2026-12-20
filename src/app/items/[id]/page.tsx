import type { Metadata } from "next";
import { cache } from "react";
import { CONDITION_HELP } from "@/lib/constants";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  MapPin,
  Star,
  Tag,
  CheckCircle2,
} from "lucide-react";
import { getItemDetail } from "@/lib/queries";
import { getCurrentUser } from "@/lib/auth-server";
import { formatPkr } from "@/lib/pricing";
import { Avatar } from "@/components/Avatar";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { ItemGallery } from "@/components/ItemGallery";
import { BookingCheckout } from "@/components/BookingCheckout";

export const dynamic = "force-dynamic";

type ItemPageProps = { params: Promise<{ id: string }> };
const loadDetail = cache(getItemDetail);

export async function generateMetadata({ params }: ItemPageProps): Promise<Metadata> {
  const detail = await loadDetail((await params).id);
  if (!detail) notFound();
  const { item } = detail;
  const title = `${item.title} · ${formatPkr(item.dailyPricePkr)}/day | BorrowBox @ UVAS`;
  const description = item.description.replace(/\s+/g, " ").trim().slice(0, 160);
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  const origin = host ? "https://" + host
    : process.env.BETTER_AUTH_URL || "http://localhost:" + (process.env.PORT || "3000");
  return {
    title,
    description,
    metadataBase: new URL(new URL(origin).origin),
    openGraph: {
      title, description,
      images: item.imageUrls.map(url => ({ url, alt: item.title })),
    },
  };
}

export default async function ItemDetailPage({ params }: ItemPageProps) {
  const { id } = await params;
  const [detail, currentUser] = await Promise.all([
    loadDetail(id),
    getCurrentUser(),
  ]);

  if (!detail) {
    notFound();
  }

  const { item, blockedBookings, ownerRating, reviews } = detail;
  const isOwner = currentUser?.id === item.ownerId;

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 pb-8 pt-3 sm:px-6 lg:px-8 lg:pt-5">
      <div>
        <Link
          href="/explore"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-emerald-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Explore
        </Link>
        <h1 className="max-w-5xl break-words text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
          {item.title}
        </h1>
        <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <p className="text-xl font-extrabold text-emerald-800 sm:text-2xl">
            {formatPkr(item.dailyPricePkr)} <span className="text-base font-semibold">/ day</span>
          </p>
          <span className="text-slate-400">·</span>
          <p className="text-sm font-semibold text-slate-700 sm:text-base">Deposit {formatPkr(item.depositPkr)}</p>
        </div>
        <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-slate-600">
          <MapPin size={16} className="text-emerald-700" /> {item.campusPickupPoint}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
        {/* Left Column: Gallery, Details, Owner, Reviews */}
        <div className="min-w-0 space-y-6 lg:col-span-7">
          <ItemGallery title={item.title} imageUrls={item.imageUrls ?? []} />

          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                <Tag className="h-3 w-3" />
                {item.category}
              </span>
              <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">
                {item.condition}
              </span>
              <span className="text-xs text-slate-600">{CONDITION_HELP[item.condition]}</span>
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
                  <Avatar name={item.ownerName} image={item.ownerImage} size={40} />
                  <span className="text-lg font-bold text-slate-900">
                    {item.ownerName}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                    UVAS member since {item.ownerSince.toLocaleDateString("en-US", {
                      timeZone: "Asia/Karachi", month: "short", year: "numeric",
                    })}
                  </span>
                </div>
                {item.ownerVerified ? <VerifiedBadge department={item.ownerDepartment} /> : item.ownerDepartment}
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5">
                <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
                <div>
                  <p className="text-sm font-extrabold text-slate-900">
                    {ownerRating.count && ownerRating.average !== null
                      ? `${ownerRating.average.toFixed(1)} (${ownerRating.count})`
                      : "New"}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Reviews */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">
              Peer Reviews for {item.ownerName} (Owner &amp; Renter)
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
                        <Avatar name={rev.reviewerName} image={rev.reviewerImage} size={30} />
                        <span className="text-sm font-bold text-slate-900">
                          {rev.reviewerName}
                        </span>
                        {rev.reviewerDepartment && <span className="text-xs text-slate-500">· {rev.reviewerDepartment}</span>}
                      </div>
                      <span className="rounded-full bg-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700">
                        {rev.revieweeRole === "owner" ? "As Owner" : "As Renter"}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {rev.rating}.0
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-slate-700">{rev.comment}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {rev.tags.map(tag => (
                        <span key={tag} className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs text-emerald-900">{tag}</span>
                      ))}
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <Link href={`/items/${rev.itemId}`} className="rounded-full border bg-white px-3 py-1 font-medium text-emerald-800 hover:underline">
                        {rev.itemTitle}
                      </Link>
                      <time className="text-slate-500" dateTime={rev.createdAt.toISOString()}>
                        {rev.createdAt.toLocaleDateString("en-GB", {
                          timeZone: "Asia/Karachi", day: "numeric", month: "short", year: "numeric",
                        })}
                      </time>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Sticky Simulated Checkout */}
        <aside id="booking-card" tabIndex={-1}
          className="min-w-0 scroll-mt-20 self-start rounded-2xl focus:outline-none lg:col-span-5 lg:sticky lg:top-24">
            <BookingCheckout
              itemId={item.id}
              dailyPricePkr={item.dailyPricePkr}
              depositPkr={item.depositPkr}
              defaultPickupPoint={item.campusPickupPoint}
              isAvailable={item.isAvailable}
              isOwner={isOwner}
              isAdmin={currentUser?.role === "admin"}
              isLoggedIn={Boolean(currentUser)}
              needsVerification={currentUser?.role === "student" && !currentUser.isVerifiedStudent}
              blockedBookings={blockedBookings}
            />
        </aside>
      </div>
    </div>
  );
}
